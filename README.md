# FeeDesk

Fee management application for an Intermediate College, backed by Supabase.

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

The application has no demo data. Dashboard totals, student details, reports, fee plans, and payments load from your Supabase project.

## Before connecting Supabase

1. Create a Supabase project and copy `.env.example` to `.env.local`.
2. Apply both SQL files in `supabase/migrations/` using the Supabase CLI or SQL editor, in filename order.
3. In Supabase Authentication, create the first email/password user.
4. Promote that user to administrator in the SQL editor:

   ```sql
   update public.users set role = 'ADMIN' where email = 'admin@yourcollege.edu';
   ```

5. Add an active academic year and student groups (MPC, BiPC, etc.). You can then create fee plans directly in FeeDesk.

Never place a Supabase secret or service-role key in `.env.local`; the browser uses only the publishable key.
