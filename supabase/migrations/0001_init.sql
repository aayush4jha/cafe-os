-- Cafe OS — Phase 1 foundation schema.
-- Multi-tenant: every row belongs to an organization and (usually) a branch.
-- Auth is Supabase Auth; employees ties auth.users -> an organization + role.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------------
do $$ begin
  create type employee_role as enum (
    'owner','admin','manager','cashier','waiter','kitchen','barista','inventory'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type employee_status as enum ('active','suspended','terminated');
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Core tenancy
-- ------------------------------------------------------------------
create table if not exists organizations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text unique,
  currency      text not null default 'INR',
  timezone      text not null default 'Asia/Kolkata',
  gstin         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists branches (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  address         text,
  phone           text,
  is_default      boolean not null default false,
  opens_at        time,
  closes_at       time,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists branches_org_idx on branches(organization_id);

create table if not exists business_settings (
  organization_id       uuid primary key references organizations(id) on delete cascade,
  logo_url              text,
  invoice_prefix        text not null default 'INV',
  next_invoice_number   bigint not null default 1,
  tax_inclusive         boolean not null default false,
  default_tax_percent   numeric(5,2) not null default 5.0,
  low_stock_threshold   numeric(12,3) not null default 0,
  updated_at            timestamptz not null default now()
);

-- ------------------------------------------------------------------
-- People
-- ------------------------------------------------------------------
create table if not exists employees (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid unique references auth.users(id) on delete cascade,
  organization_id   uuid not null references organizations(id) on delete cascade,
  branch_id         uuid references branches(id) on delete set null,
  full_name         text not null,
  email             text,
  phone             text,
  role              employee_role not null default 'cashier',
  status            employee_status not null default 'active',
  hourly_rate       numeric(12,2),
  monthly_salary    numeric(12,2),
  joined_at         date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists employees_org_idx on employees(organization_id);
create index if not exists employees_user_idx on employees(user_id);

-- ------------------------------------------------------------------
-- Audit log — every important action goes here.
-- ------------------------------------------------------------------
create table if not exists audit_logs (
  id                bigserial primary key,
  organization_id   uuid references organizations(id) on delete cascade,
  actor_user_id     uuid references auth.users(id) on delete set null,
  entity            text not null,
  entity_id         text,
  action            text not null,
  details           jsonb,
  created_at        timestamptz not null default now()
);
create index if not exists audit_org_idx on audit_logs(organization_id, created_at desc);

-- ------------------------------------------------------------------
-- Helpers used by RLS
-- ------------------------------------------------------------------
-- These helpers must run as `security definer` so they can read employees
-- without being blocked by the very RLS policies that depend on them.
create or replace function current_org()
returns uuid
language sql stable security definer
set search_path = public, auth
as $$
  select organization_id from public.employees where user_id = auth.uid() limit 1;
$$;

create or replace function current_role_name()
returns employee_role
language sql stable security definer
set search_path = public, auth
as $$
  select role from public.employees where user_id = auth.uid() limit 1;
$$;

create or replace function is_admin()
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select coalesce(
    (select role in ('owner','admin') from public.employees where user_id = auth.uid() limit 1),
    false
  );
$$;

-- ------------------------------------------------------------------
-- updated_at trigger
-- ------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$ begin
  create trigger trg_orgs_updated before update on organizations
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;

do $$ begin
  create trigger trg_branches_updated before update on branches
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;

do $$ begin
  create trigger trg_employees_updated before update on employees
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;

do $$ begin
  create trigger trg_settings_updated before update on business_settings
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------------
alter table organizations enable row level security;
alter table branches enable row level security;
alter table business_settings enable row level security;
alter table employees enable row level security;
alter table audit_logs enable row level security;

-- Organizations: a member of the org may read it; only admins may update it.
drop policy if exists org_select on organizations;
create policy org_select on organizations
  for select using (id = current_org());

drop policy if exists org_update on organizations;
create policy org_update on organizations
  for update using (id = current_org() and is_admin());

-- Branches
drop policy if exists br_select on branches;
create policy br_select on branches
  for select using (organization_id = current_org());

drop policy if exists br_mutate on branches;
create policy br_mutate on branches
  for all using (organization_id = current_org() and is_admin())
  with check (organization_id = current_org() and is_admin());

-- Settings (admin only)
drop policy if exists set_select on business_settings;
create policy set_select on business_settings
  for select using (organization_id = current_org());

drop policy if exists set_mutate on business_settings;
create policy set_mutate on business_settings
  for all using (organization_id = current_org() and is_admin())
  with check (organization_id = current_org() and is_admin());

-- Employees
drop policy if exists emp_select_self_or_admin on employees;
create policy emp_select_self_or_admin on employees
  for select using (
    organization_id = current_org()
    and (is_admin() or user_id = auth.uid())
  );

drop policy if exists emp_mutate_admin on employees;
create policy emp_mutate_admin on employees
  for all using (organization_id = current_org() and is_admin())
  with check (organization_id = current_org() and is_admin());

-- Audit (admin-only reads)
drop policy if exists audit_select_admin on audit_logs;
create policy audit_select_admin on audit_logs
  for select using (organization_id = current_org() and is_admin());

-- ------------------------------------------------------------------
-- Bootstrap: called from signup. Runs as the service role (no RLS).
-- Creates organization, default branch, settings, and owner employee row.
-- ------------------------------------------------------------------
create or replace function bootstrap_cafe(
  p_user_id   uuid,
  p_cafe_name text,
  p_full_name text,
  p_phone     text,
  p_email     text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id    uuid;
  v_branch_id uuid;
begin
  insert into organizations (name)
  values (p_cafe_name)
  returning id into v_org_id;

  insert into branches (organization_id, name, is_default)
  values (v_org_id, 'Main branch', true)
  returning id into v_branch_id;

  insert into business_settings (organization_id)
  values (v_org_id);

  insert into employees (user_id, organization_id, branch_id, full_name, email, phone, role, status, joined_at)
  values (p_user_id, v_org_id, v_branch_id, p_full_name, p_email, p_phone, 'owner', 'active', current_date);

  insert into audit_logs (organization_id, actor_user_id, entity, entity_id, action, details)
  values (v_org_id, p_user_id, 'organization', v_org_id::text, 'created',
          jsonb_build_object('cafe_name', p_cafe_name));

  return v_org_id;
end;
$$;

revoke all on function bootstrap_cafe(uuid, text, text, text, text) from public;
grant execute on function bootstrap_cafe(uuid, text, text, text, text) to service_role;
