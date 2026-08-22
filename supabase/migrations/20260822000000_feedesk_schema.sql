-- FeeDesk financial core. Apply with: supabase db push
create extension if not exists pgcrypto;

create type public.user_role as enum ('ADMIN','STAFF');
create type public.study_year as enum ('FIRST_YEAR','SECOND_YEAR');
create type public.student_status as enum ('ACTIVE','INACTIVE','PASSED','TRANSFERRED','DROPPED');
create type public.concession_type as enum ('FIXED','PERCENTAGE');
create type public.payment_mode as enum ('CASH','UPI','BANK_TRANSFER','CHEQUE','OTHER');
create type public.payment_status as enum ('POSTED','VOIDED');

create table public.users (id uuid primary key references auth.users(id), email text not null unique, name text not null, role public.user_role not null default 'STAFF', is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.academic_years (id uuid primary key default gen_random_uuid(), name text not null unique, start_date date not null, end_date date not null, is_active boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check (end_date > start_date));
create unique index one_active_academic_year on public.academic_years (is_active) where is_active;
create table public.student_groups (id uuid primary key default gen_random_uuid(), name text not null, code text not null unique, description text, is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.fee_types (id uuid primary key default gen_random_uuid(), name text not null, code text not null unique, description text, is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.students (id uuid primary key default gen_random_uuid(), student_number text not null unique, name text not null, date_of_birth date, gender text, phone text, email text, parent_name text, parent_phone text, address text, year_of_study public.study_year not null, student_group_id uuid not null references public.student_groups(id), admission_date date not null default current_date, status public.student_status not null default 'ACTIVE', created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index students_search_idx on public.students (student_number, name, phone, parent_phone);
create table public.fee_structures (id uuid primary key default gen_random_uuid(), academic_year_id uuid not null references public.academic_years(id), year_of_study public.study_year not null, student_group_id uuid not null references public.student_groups(id), name text not null, description text, is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index active_fee_structure_per_group on public.fee_structures(academic_year_id,year_of_study,student_group_id) where is_active;
create table public.fee_structure_items (id uuid primary key default gen_random_uuid(), fee_structure_id uuid not null references public.fee_structures(id), fee_type_id uuid not null references public.fee_types(id), amount numeric(12,2) not null check (amount >= 0), due_date date, is_mandatory boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(fee_structure_id,fee_type_id));
create table public.student_fee_assignments (id uuid primary key default gen_random_uuid(), student_id uuid not null references public.students(id), academic_year_id uuid not null references public.academic_years(id), fee_structure_id uuid not null references public.fee_structures(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(student_id,academic_year_id));
create table public.student_fee_items (id uuid primary key default gen_random_uuid(), student_fee_assignment_id uuid not null references public.student_fee_assignments(id), fee_type_id uuid not null references public.fee_types(id), original_amount numeric(12,2) not null check(original_amount >= 0), concession_amount numeric(12,2) not null default 0 check(concession_amount >= 0 and concession_amount <= original_amount), adjusted_amount numeric(12,2) generated always as (original_amount - concession_amount) stored, due_date date, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(student_fee_assignment_id, fee_type_id));
create table public.concessions (id uuid primary key default gen_random_uuid(), student_id uuid not null references public.students(id), student_fee_item_id uuid not null references public.student_fee_items(id), type public.concession_type not null, amount numeric(12,2), percentage numeric(5,2), reason text not null, approved_by uuid references public.users(id), created_at timestamptz not null default now(), check ((type='FIXED' and amount is not null and percentage is null) or (type='PERCENTAGE' and percentage between 0 and 100 and amount is null)));
create table public.payments (id uuid primary key default gen_random_uuid(), student_id uuid not null references public.students(id), academic_year_id uuid not null references public.academic_years(id), receipt_number text not null unique, amount numeric(12,2) not null check(amount > 0), payment_date date not null default current_date, payment_mode public.payment_mode not null, reference_number text, notes text, status public.payment_status not null default 'POSTED', recorded_by uuid not null references public.users(id), voided_at timestamptz, voided_by uuid references public.users(id), void_reason text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.payment_allocations (id uuid primary key default gen_random_uuid(), payment_id uuid not null references public.payments(id), student_fee_item_id uuid not null references public.student_fee_items(id), amount numeric(12,2) not null check(amount > 0), created_at timestamptz not null default now());
create index payment_allocations_item_idx on public.payment_allocations(student_fee_item_id);
create table public.audit_logs (id uuid primary key default gen_random_uuid(), user_id uuid references public.users(id), entity_type text not null, entity_id uuid not null, action text not null check(action in ('CREATE','UPDATE','VOID')), old_value jsonb, new_value jsonb, created_at timestamptz not null default now());

-- Trusted transactional entrypoint: allocation must equal payment and cannot exceed each fee item balance.
create or replace function public.record_payment(p_student_id uuid,p_academic_year_id uuid,p_receipt_number text,p_amount numeric,p_mode public.payment_mode,p_reference text,p_notes text,p_allocations jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_payment uuid; v_total numeric; v_item record;
begin
  if p_amount <= 0 then raise exception 'Payment amount must be greater than zero'; end if;
  select coalesce(sum((x->>'amount')::numeric),0) into v_total from jsonb_array_elements(p_allocations) x;
  if v_total <> p_amount then raise exception 'Allocation total must equal payment amount'; end if;
  for v_item in select (x->>'student_fee_item_id')::uuid item_id,(x->>'amount')::numeric amount from jsonb_array_elements(p_allocations) x loop
    if v_item.amount <= 0 then raise exception 'Allocation must be positive'; end if;
    if v_item.amount > (select i.adjusted_amount - coalesce(sum(a.amount) filter (where p.status='POSTED'),0) from student_fee_items i left join payment_allocations a on a.student_fee_item_id=i.id left join payments p on p.id=a.payment_id where i.id=v_item.item_id group by i.id) then raise exception 'Allocation exceeds outstanding fee amount'; end if;
  end loop;
  insert into payments(student_id,academic_year_id,receipt_number,amount,payment_mode,reference_number,notes,recorded_by) values(p_student_id,p_academic_year_id,p_receipt_number,p_amount,p_mode,p_reference,p_notes,auth.uid()) returning id into v_payment;
  insert into payment_allocations(payment_id,student_fee_item_id,amount) select v_payment,(x->>'student_fee_item_id')::uuid,(x->>'amount')::numeric from jsonb_array_elements(p_allocations) x;
  insert into audit_logs(user_id,entity_type,entity_id,action,new_value) values(auth.uid(),'payment',v_payment,'CREATE',jsonb_build_object('amount',p_amount,'receipt_number',p_receipt_number));
  return v_payment;
end $$;

alter table public.users enable row level security; alter table public.academic_years enable row level security; alter table public.student_groups enable row level security; alter table public.fee_types enable row level security; alter table public.students enable row level security; alter table public.fee_structures enable row level security; alter table public.fee_structure_items enable row level security; alter table public.student_fee_assignments enable row level security; alter table public.student_fee_items enable row level security; alter table public.concessions enable row level security; alter table public.payments enable row level security; alter table public.payment_allocations enable row level security; alter table public.audit_logs enable row level security;
create or replace function public.is_admin() returns boolean language sql security definer stable set search_path=public as $$ select exists(select 1 from users where id=auth.uid() and role='ADMIN' and is_active) $$;
create policy "authenticated read" on public.students for select to authenticated using (true);
create policy "staff manage students" on public.students for all to authenticated using (true) with check (true);
create policy "authenticated read config" on public.academic_years for select to authenticated using (true);
create policy "authenticated read groups" on public.student_groups for select to authenticated using (true);
create policy "authenticated read fees" on public.fee_types for select to authenticated using (true);
create policy "authenticated read structures" on public.fee_structures for select to authenticated using (true);
create policy "authenticated read structure items" on public.fee_structure_items for select to authenticated using (true);
create policy "authenticated read assignments" on public.student_fee_assignments for select to authenticated using (true);
create policy "authenticated read fee items" on public.student_fee_items for select to authenticated using (true);
create policy "authenticated read payments" on public.payments for select to authenticated using (true);
create policy "authenticated read allocations" on public.payment_allocations for select to authenticated using (true);
create policy "admin config" on public.academic_years for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin groups" on public.student_groups for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin fee types" on public.fee_types for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin structures" on public.fee_structures for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin structure items" on public.fee_structure_items for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin assignments" on public.student_fee_assignments for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin fee items" on public.student_fee_items for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin concessions" on public.concessions for all to authenticated using (is_admin()) with check (is_admin());
create policy "audit read admin" on public.audit_logs for select to authenticated using (is_admin());
