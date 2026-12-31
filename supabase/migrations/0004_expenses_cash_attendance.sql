-- Phase 4: expenses, cash sessions reconciliation, shifts, attendance, checklists.

-- ------------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------------
do $$ begin
  create type expense_status as enum ('pending','approved','rejected','paid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type attendance_event as enum ('clock_in','clock_out','break_start','break_end');
exception when duplicate_object then null; end $$;

do $$ begin
  create type checklist_kind as enum ('opening','closing','cleaning','hygiene','equipment','custom');
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Expenses
-- ------------------------------------------------------------------
create table if not exists expense_categories (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  created_at      timestamptz not null default now()
);
create index if not exists ec_org on expense_categories(organization_id);

create table if not exists expenses (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id       uuid references branches(id) on delete set null,
  category_id     uuid references expense_categories(id) on delete set null,
  category_name   text,            -- freeform if no FK category
  description     text,
  vendor          text,
  amount_minor    bigint not null check (amount_minor > 0),
  tax_minor       bigint not null default 0,
  payment_method  payment_method not null default 'cash',
  invoice_number  text,
  attachment_url  text,
  occurred_on     date not null default current_date,
  is_recurring    boolean not null default false,
  recurrence      text,            -- e.g., 'monthly'
  status          expense_status not null default 'approved',
  created_by      uuid references auth.users(id) on delete set null,
  approved_by     uuid references auth.users(id) on delete set null,
  approved_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists exp_org_date on expenses(organization_id, occurred_on desc);
create index if not exists exp_category on expenses(category_id);

-- ------------------------------------------------------------------
-- Shifts + attendance
-- ------------------------------------------------------------------
create table if not exists shifts (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  employee_id     uuid not null references employees(id) on delete cascade,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  notes           text,
  created_at      timestamptz not null default now()
);
create index if not exists sh_org on shifts(organization_id, starts_at desc);
create index if not exists sh_emp on shifts(employee_id, starts_at desc);

create table if not exists attendance (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  employee_id     uuid references employees(id) on delete set null,
  user_id         uuid references auth.users(id) on delete set null,
  event           attendance_event not null,
  at              timestamptz not null default now(),
  note            text
);
create index if not exists att_org on attendance(organization_id, at desc);
create index if not exists att_user on attendance(user_id, at desc);

-- ------------------------------------------------------------------
-- Checklists
-- ------------------------------------------------------------------
create table if not exists checklist_templates (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  kind            checklist_kind not null default 'custom',
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists ct_org on checklist_templates(organization_id);

create table if not exists checklist_template_items (
  id             uuid primary key default gen_random_uuid(),
  template_id    uuid not null references checklist_templates(id) on delete cascade,
  label          text not null,
  sort_order     int not null default 0
);
create index if not exists cti_tpl on checklist_template_items(template_id);

create table if not exists checklist_runs (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  template_id      uuid not null references checklist_templates(id) on delete cascade,
  branch_id        uuid references branches(id) on delete set null,
  run_on           date not null default current_date,
  completed_at     timestamptz,
  completed_by     uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now()
);
create index if not exists cr_org on checklist_runs(organization_id, run_on desc);

create table if not exists checklist_run_items (
  id           uuid primary key default gen_random_uuid(),
  run_id       uuid not null references checklist_runs(id) on delete cascade,
  item_id      uuid references checklist_template_items(id) on delete set null,
  label        text not null,          -- snapshot
  done         boolean not null default false,
  done_at      timestamptz,
  done_by      uuid references auth.users(id) on delete set null,
  note         text
);
create index if not exists cri_run on checklist_run_items(run_id);

-- ------------------------------------------------------------------
-- Cash session close helper: expected cash from cash payments in the session
-- ------------------------------------------------------------------
create or replace function cash_session_expected(p_session uuid)
returns bigint language sql stable as $$
  select
    coalesce(
      (select opening_float_minor from cash_sessions where id = p_session),
      0
    )
    +
    coalesce(
      (select sum(p.amount_minor)
         from payments p
         join orders o on o.id = p.order_id
        where o.cash_session_id = p_session and p.method = 'cash'),
      0
    );
$$;

create or replace function close_cash_session(
  p_session uuid,
  p_counted bigint,
  p_notes text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expected bigint;
begin
  v_expected := cash_session_expected(p_session);
  update cash_sessions
     set closed_at = now(),
         closed_by = auth.uid(),
         counted_cash_minor = p_counted,
         expected_cash_minor = v_expected,
         variance_minor = p_counted - v_expected,
         notes = coalesce(p_notes, notes)
   where id = p_session;
end;
$$;
revoke all on function close_cash_session(uuid, bigint, text) from public;
grant execute on function close_cash_session(uuid, bigint, text) to authenticated;

-- ------------------------------------------------------------------
-- Updated_at
-- ------------------------------------------------------------------
do $$ begin
  create trigger trg_exp_upd before update on expenses
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------------
alter table expense_categories enable row level security;
alter table expenses enable row level security;
alter table shifts enable row level security;
alter table attendance enable row level security;
alter table checklist_templates enable row level security;
alter table checklist_template_items enable row level security;
alter table checklist_runs enable row level security;
alter table checklist_run_items enable row level security;

-- Categories: admin-only writes
drop policy if exists ec_sel on expense_categories;
create policy ec_sel on expense_categories for select using (organization_id = current_org());
drop policy if exists ec_mut on expense_categories;
create policy ec_mut on expense_categories for all using (organization_id = current_org() and is_admin()) with check (organization_id = current_org() and is_admin());

-- Expenses: admin-only (business finance)
drop policy if exists exp_sel on expenses;
create policy exp_sel on expenses for select using (organization_id = current_org() and is_admin());
drop policy if exists exp_mut on expenses;
create policy exp_mut on expenses for all using (organization_id = current_org() and is_admin()) with check (organization_id = current_org() and is_admin());

-- Shifts: admin writes; employees read their own
drop policy if exists sh_sel on shifts;
create policy sh_sel on shifts for select using (
  organization_id = current_org()
  and (is_admin() or exists (select 1 from employees e where e.id = shifts.employee_id and e.user_id = auth.uid()))
);
drop policy if exists sh_mut on shifts;
create policy sh_mut on shifts for all using (organization_id = current_org() and is_admin()) with check (organization_id = current_org() and is_admin());

-- Attendance: anyone in org can insert their own; admin reads all
drop policy if exists att_sel on attendance;
create policy att_sel on attendance for select using (
  organization_id = current_org() and (is_admin() or user_id = auth.uid())
);
drop policy if exists att_ins on attendance;
create policy att_ins on attendance for insert with check (
  organization_id = current_org() and (user_id = auth.uid() or is_admin())
);

-- Checklists: everyone reads templates, runs are per branch
drop policy if exists ct_sel on checklist_templates;
create policy ct_sel on checklist_templates for select using (organization_id = current_org());
drop policy if exists ct_mut on checklist_templates;
create policy ct_mut on checklist_templates for all using (organization_id = current_org() and is_admin()) with check (organization_id = current_org() and is_admin());

drop policy if exists cti_sel on checklist_template_items;
create policy cti_sel on checklist_template_items for select using (
  exists (select 1 from checklist_templates t where t.id = checklist_template_items.template_id and t.organization_id = current_org())
);
drop policy if exists cti_mut on checklist_template_items;
create policy cti_mut on checklist_template_items for all using (
  is_admin() and exists (select 1 from checklist_templates t where t.id = checklist_template_items.template_id and t.organization_id = current_org())
) with check (
  is_admin() and exists (select 1 from checklist_templates t where t.id = checklist_template_items.template_id and t.organization_id = current_org())
);

drop policy if exists cr_sel on checklist_runs;
create policy cr_sel on checklist_runs for select using (organization_id = current_org());
drop policy if exists cr_mut on checklist_runs;
create policy cr_mut on checklist_runs for all using (organization_id = current_org()) with check (organization_id = current_org());

drop policy if exists cri_sel on checklist_run_items;
create policy cri_sel on checklist_run_items for select using (
  exists (select 1 from checklist_runs r where r.id = checklist_run_items.run_id and r.organization_id = current_org())
);
drop policy if exists cri_mut on checklist_run_items;
create policy cri_mut on checklist_run_items for all using (
  exists (select 1 from checklist_runs r where r.id = checklist_run_items.run_id and r.organization_id = current_org())
) with check (
  exists (select 1 from checklist_runs r where r.id = checklist_run_items.run_id and r.organization_id = current_org())
);
