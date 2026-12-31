-- Hotfix: current_org() and is_admin() must run with elevated privileges,
-- otherwise they're blocked by the very RLS policies they feed.
--
-- Run this once in the Supabase SQL editor — it's safe to run repeatedly.

create or replace function current_org()
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select organization_id from public.employees where user_id = auth.uid() limit 1;
$$;

create or replace function current_role_name()
returns employee_role
language sql
stable
security definer
set search_path = public, auth
as $$
  select role from public.employees where user_id = auth.uid() limit 1;
$$;

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(
    (select role in ('owner','admin') from public.employees where user_id = auth.uid() limit 1),
    false
  );
$$;

revoke all on function current_org() from public;
revoke all on function current_role_name() from public;
revoke all on function is_admin() from public;

grant execute on function current_org() to authenticated, anon, service_role;
grant execute on function current_role_name() to authenticated, anon, service_role;
grant execute on function is_admin() to authenticated, anon, service_role;
