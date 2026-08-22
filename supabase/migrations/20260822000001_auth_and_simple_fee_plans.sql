-- Create a staff profile whenever a Supabase Auth user is created.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.users (id, email, name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), 'STAFF');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Use this once after creating the first user in Supabase Auth:
-- update public.users set role = 'ADMIN' where email = 'admin@yourcollege.edu';

create or replace function public.can_collect_fees()
returns boolean language sql security definer stable set search_path=public as $$
  select exists(select 1 from public.users where id = auth.uid() and is_active and role in ('ADMIN','STAFF'));
$$;

create or replace function public.create_fee_plan(
  p_name text,
  p_year_of_study public.study_year,
  p_group_code text,
  p_items jsonb
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_year uuid; v_group uuid; v_structure uuid; v_item jsonb; v_fee_type uuid;
begin
  if not public.is_admin() then raise exception 'Only administrators can create fee plans'; end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'Add at least one charge'; end if;
  select id into v_year from public.academic_years where is_active limit 1;
  if v_year is null then raise exception 'Create and activate an academic year first'; end if;
  select id into v_group from public.student_groups where upper(code) = upper(trim(p_group_code)) and is_active limit 1;
  if v_group is null then raise exception 'Student group % does not exist', p_group_code; end if;
  insert into public.fee_structures(academic_year_id, year_of_study, student_group_id, name)
  values(v_year,p_year_of_study,v_group,p_name) returning id into v_structure;
  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.fee_types(name,code,is_active)
    values(trim(v_item->>'name'), upper(regexp_replace(trim(v_item->>'name'),'[^A-Za-z0-9]+','_','g')), true)
    on conflict(code) do update set name=excluded.name, is_active=true returning id into v_fee_type;
    insert into public.fee_structure_items(fee_structure_id,fee_type_id,amount)
    values(v_structure,v_fee_type,(v_item->>'amount')::numeric);
  end loop;
  insert into public.audit_logs(user_id,entity_type,entity_id,action,new_value)
  values(auth.uid(),'fee_structure',v_structure,'CREATE',jsonb_build_object('name',p_name));
  return v_structure;
end;
$$;

create or replace function public.record_payment(
  p_student_id uuid,p_academic_year_id uuid,p_receipt_number text,p_amount numeric,p_mode public.payment_mode,p_reference text,p_notes text,p_allocations jsonb
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_payment uuid; v_total numeric; v_item record;
begin
  if not public.can_collect_fees() then raise exception 'You are not allowed to record payments'; end if;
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
end;
$$;

revoke all on function public.create_fee_plan(text,public.study_year,text,jsonb) from public;
grant execute on function public.create_fee_plan(text,public.study_year,text,jsonb) to authenticated;
revoke all on function public.record_payment(uuid,uuid,text,numeric,public.payment_mode,text,text,jsonb) from public;
grant execute on function public.record_payment(uuid,uuid,text,numeric,public.payment_mode,text,text,jsonb) to authenticated;
