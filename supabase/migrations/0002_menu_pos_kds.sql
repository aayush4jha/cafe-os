-- Phase 2: menu, tables, kitchen stations, orders, payments, cash sessions.
-- Prices are stored as integers in the smallest currency unit (paise for INR).
-- Historical snapshots live on order_items so past reports never change when
-- menu prices or recipes are edited later.

-- ------------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------------
do $$ begin
  create type order_type as enum ('dine_in','takeaway','pickup','delivery');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum (
    'draft','confirmed','sent_to_kitchen','preparing','ready','served','completed','cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_method as enum ('cash','upi','card','wallet','other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('pending','partial','paid','refunded','void');
exception when duplicate_object then null; end $$;

do $$ begin
  create type table_status as enum ('available','occupied','reserved','cleaning','blocked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type ticket_status as enum ('queued','preparing','ready','served','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type station_kind as enum ('beverage','hot_kitchen','bakery','general');
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Menu
-- ------------------------------------------------------------------
create table if not exists menu_categories (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  sort_order      int not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists menu_cat_org on menu_categories(organization_id);

create table if not exists kitchen_stations (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id       uuid references branches(id) on delete cascade,
  name            text not null,
  kind            station_kind not null default 'general',
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists ks_org on kitchen_stations(organization_id);

create table if not exists menu_items (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references organizations(id) on delete cascade,
  category_id        uuid references menu_categories(id) on delete set null,
  station_id         uuid references kitchen_stations(id) on delete set null,
  name               text not null,
  description        text,
  image_url          text,
  sku                text,
  price_minor        bigint not null default 0,   -- selling price in paise
  tax_percent        numeric(5,2) not null default 5.0,
  is_available       boolean not null default true,
  is_featured        boolean not null default false,
  packaging_cost_minor bigint not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists mi_org on menu_items(organization_id);
create index if not exists mi_cat on menu_items(category_id);

create table if not exists menu_variants (
  id             uuid primary key default gen_random_uuid(),
  menu_item_id   uuid not null references menu_items(id) on delete cascade,
  name           text not null,                     -- e.g., "Small", "Medium"
  price_delta_minor bigint not null default 0,
  is_default     boolean not null default false,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now()
);
create index if not exists mv_item on menu_variants(menu_item_id);

create table if not exists menu_addons (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,                   -- e.g., "Extra shot", "Oat milk"
  price_minor     bigint not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists ma_org on menu_addons(organization_id);

-- which addons are offered for which item (many-to-many)
create table if not exists menu_item_addons (
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  addon_id     uuid not null references menu_addons(id) on delete cascade,
  primary key (menu_item_id, addon_id)
);

-- ------------------------------------------------------------------
-- Tables
-- ------------------------------------------------------------------
create table if not exists tables (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id       uuid not null references branches(id) on delete cascade,
  name            text not null,                   -- e.g., "T1"
  seats           int not null default 2,
  area            text,                            -- e.g., "Patio"
  status          table_status not null default 'available',
  position_x      int,
  position_y      int,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists tables_org on tables(organization_id);
create index if not exists tables_branch on tables(branch_id);
create unique index if not exists tables_branch_name on tables(branch_id, name);

-- ------------------------------------------------------------------
-- Customers (phone-first CRM)
-- ------------------------------------------------------------------
create table if not exists customers (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text,
  phone           text,
  email           text,
  birthday        date,
  loyalty_points  int not null default 0,
  total_visits    int not null default 0,
  total_spent_minor bigint not null default 0,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists customers_org_phone
  on customers(organization_id, phone) where phone is not null;

-- ------------------------------------------------------------------
-- Cash sessions (open-the-drawer -> close-the-drawer)
-- ------------------------------------------------------------------
create table if not exists cash_sessions (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  branch_id        uuid not null references branches(id) on delete cascade,
  opened_by        uuid references auth.users(id) on delete set null,
  closed_by        uuid references auth.users(id) on delete set null,
  opened_at        timestamptz not null default now(),
  closed_at        timestamptz,
  opening_float_minor bigint not null default 0,
  expected_cash_minor bigint,
  counted_cash_minor  bigint,
  variance_minor      bigint,
  notes            text
);
create index if not exists cash_sessions_open on cash_sessions(organization_id, branch_id, closed_at);

-- ------------------------------------------------------------------
-- Orders
-- ------------------------------------------------------------------
create table if not exists orders (
  id                   uuid primary key default gen_random_uuid(),
  organization_id      uuid not null references organizations(id) on delete cascade,
  branch_id            uuid not null references branches(id) on delete cascade,
  order_number         text not null,              -- e.g., ORD-20261231-0007
  order_type           order_type not null default 'dine_in',
  status               order_status not null default 'draft',
  table_id             uuid references tables(id) on delete set null,
  customer_id          uuid references customers(id) on delete set null,
  customer_name        text,
  customer_phone       text,
  subtotal_minor       bigint not null default 0,
  discount_minor       bigint not null default 0,
  tax_minor            bigint not null default 0,
  total_minor          bigint not null default 0,
  paid_minor           bigint not null default 0,
  payment_status       payment_status not null default 'pending',
  notes                text,
  cash_session_id      uuid references cash_sessions(id) on delete set null,
  created_by           uuid references auth.users(id) on delete set null,
  completed_at         timestamptz,
  cancelled_at         timestamptz,
  cancel_reason        text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index if not exists orders_org_number on orders(organization_id, order_number);
create index if not exists orders_branch_created on orders(branch_id, created_at desc);
create index if not exists orders_status on orders(organization_id, status);
create index if not exists orders_table on orders(table_id);

create table if not exists order_items (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references orders(id) on delete cascade,
  menu_item_id         uuid references menu_items(id) on delete set null,
  variant_id           uuid references menu_variants(id) on delete set null,
  station_id           uuid references kitchen_stations(id) on delete set null,
  -- snapshots, so later menu edits don't rewrite history
  item_name_snapshot   text not null,
  variant_name_snapshot text,
  unit_price_minor     bigint not null,    -- includes variant delta, excludes addons/tax
  tax_percent_snapshot numeric(5,2) not null default 0,
  quantity             int not null check (quantity > 0),
  addon_total_minor    bigint not null default 0,
  line_subtotal_minor  bigint not null,    -- (unit + addon) * qty
  discount_minor       bigint not null default 0,
  tax_minor            bigint not null default 0,
  line_total_minor     bigint not null,
  cogs_minor           bigint not null default 0,  -- filled in Phase 3 from recipe
  packaging_cost_minor bigint not null default 0,
  note                 text,
  created_at           timestamptz not null default now()
);
create index if not exists oi_order on order_items(order_id);

create table if not exists order_item_addons (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items(id) on delete cascade,
  addon_id      uuid references menu_addons(id) on delete set null,
  name_snapshot text not null,
  price_minor   bigint not null,
  quantity      int not null default 1
);
create index if not exists oia_item on order_item_addons(order_item_id);

create table if not exists payments (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  order_id        uuid not null references orders(id) on delete cascade,
  method          payment_method not null,
  amount_minor    bigint not null check (amount_minor > 0),
  reference       text,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists pay_order on payments(order_id);
create index if not exists pay_org_created on payments(organization_id, created_at desc);

create table if not exists refunds (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  order_id        uuid not null references orders(id) on delete cascade,
  amount_minor    bigint not null check (amount_minor > 0),
  reason          text,
  method          payment_method not null default 'cash',
  authorised_by   uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists refunds_order on refunds(order_id);

-- ------------------------------------------------------------------
-- Kitchen tickets — one per order per station
-- ------------------------------------------------------------------
create table if not exists kitchen_tickets (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id       uuid not null references branches(id) on delete cascade,
  order_id        uuid not null references orders(id) on delete cascade,
  station_id      uuid references kitchen_stations(id) on delete set null,
  status          ticket_status not null default 'queued',
  sent_at         timestamptz not null default now(),
  started_at      timestamptz,
  ready_at        timestamptz,
  served_at       timestamptz
);
create index if not exists kt_station_status
  on kitchen_tickets(station_id, status, sent_at);
create index if not exists kt_order on kitchen_tickets(order_id);

-- ------------------------------------------------------------------
-- updated_at triggers
-- ------------------------------------------------------------------
do $$ begin
  create trigger trg_menu_cat_upd before update on menu_categories
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_mi_upd before update on menu_items
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_tables_upd before update on tables
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_customers_upd before update on customers
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_orders_upd before update on orders
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Order number generator  (ORD-YYYYMMDD-NNNN, per org, timezone-aware)
-- ------------------------------------------------------------------
create or replace function next_order_number(p_org uuid)
returns text language plpgsql as $$
declare
  v_tz   text;
  v_day  text;
  v_seq  int;
begin
  select coalesce(timezone, 'Asia/Kolkata') into v_tz
    from organizations where id = p_org;
  v_day := to_char((now() at time zone v_tz)::date, 'YYYYMMDD');

  select coalesce(max((regexp_match(order_number, '-(\d+)$'))[1]::int), 0) + 1
    into v_seq
    from orders
   where organization_id = p_org
     and order_number like ('ORD-' || v_day || '-%');

  return 'ORD-' || v_day || '-' || lpad(v_seq::text, 4, '0');
end;
$$;

-- ------------------------------------------------------------------
-- Payment -> order status side-effects
-- ------------------------------------------------------------------
create or replace function recalc_order_payment(p_order uuid)
returns void language plpgsql as $$
declare
  v_paid   bigint;
  v_total  bigint;
  v_status payment_status;
begin
  select coalesce(sum(amount_minor), 0) into v_paid
    from payments where order_id = p_order;
  select total_minor into v_total from orders where id = p_order;

  if v_paid <= 0 then
    v_status := 'pending';
  elsif v_paid < v_total then
    v_status := 'partial';
  else
    v_status := 'paid';
  end if;

  update orders
     set paid_minor = v_paid,
         payment_status = v_status
   where id = p_order;
end;
$$;

create or replace function payments_after_change()
returns trigger language plpgsql as $$
begin
  perform recalc_order_payment(coalesce(new.order_id, old.order_id));
  return new;
end;
$$;

do $$ begin
  create trigger trg_payments_sync
    after insert or update or delete on payments
    for each row execute procedure payments_after_change();
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------------
alter table menu_categories enable row level security;
alter table kitchen_stations enable row level security;
alter table menu_items enable row level security;
alter table menu_variants enable row level security;
alter table menu_addons enable row level security;
alter table menu_item_addons enable row level security;
alter table tables enable row level security;
alter table customers enable row level security;
alter table cash_sessions enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_item_addons enable row level security;
alter table payments enable row level security;
alter table refunds enable row level security;
alter table kitchen_tickets enable row level security;

-- Staff-readable, admin-writable catalogue tables.
do $$ declare t text; begin
  for t in select unnest(array[
    'menu_categories','kitchen_stations','menu_items','menu_addons'
  ]) loop
    execute format('drop policy if exists %I_sel on %I', t||'_sel', t);
    execute format('create policy %I_sel on %I for select using (organization_id = current_org())', t||'_sel', t);
    execute format('drop policy if exists %I_mut on %I', t||'_mut', t);
    execute format('create policy %I_mut on %I for all using (organization_id = current_org() and is_admin()) with check (organization_id = current_org() and is_admin())', t||'_mut', t);
  end loop;
end $$;

-- menu_variants: scope via parent item
drop policy if exists mv_sel on menu_variants;
create policy mv_sel on menu_variants for select using (
  exists (select 1 from menu_items mi where mi.id = menu_variants.menu_item_id and mi.organization_id = current_org())
);
drop policy if exists mv_mut on menu_variants;
create policy mv_mut on menu_variants for all using (
  is_admin() and exists (select 1 from menu_items mi where mi.id = menu_variants.menu_item_id and mi.organization_id = current_org())
) with check (
  is_admin() and exists (select 1 from menu_items mi where mi.id = menu_variants.menu_item_id and mi.organization_id = current_org())
);

drop policy if exists mia_sel on menu_item_addons;
create policy mia_sel on menu_item_addons for select using (
  exists (select 1 from menu_items mi where mi.id = menu_item_addons.menu_item_id and mi.organization_id = current_org())
);
drop policy if exists mia_mut on menu_item_addons;
create policy mia_mut on menu_item_addons for all using (
  is_admin() and exists (select 1 from menu_items mi where mi.id = menu_item_addons.menu_item_id and mi.organization_id = current_org())
) with check (
  is_admin() and exists (select 1 from menu_items mi where mi.id = menu_item_addons.menu_item_id and mi.organization_id = current_org())
);

-- Tables: staff may read + change status; admin may configure.
drop policy if exists tables_sel on tables;
create policy tables_sel on tables for select using (organization_id = current_org());
drop policy if exists tables_upd on tables;
create policy tables_upd on tables for update using (organization_id = current_org());
drop policy if exists tables_ins_del on tables;
create policy tables_ins_del on tables for insert with check (organization_id = current_org() and is_admin());
drop policy if exists tables_del on tables;
create policy tables_del on tables for delete using (organization_id = current_org() and is_admin());

-- Customers: staff read + write (basic CRM).
drop policy if exists cust_sel on customers;
create policy cust_sel on customers for select using (organization_id = current_org());
drop policy if exists cust_mut on customers;
create policy cust_mut on customers for all using (organization_id = current_org()) with check (organization_id = current_org());

-- Cash sessions: staff may open/close; admin may read all.
drop policy if exists cs_sel on cash_sessions;
create policy cs_sel on cash_sessions for select using (organization_id = current_org());
drop policy if exists cs_mut on cash_sessions;
create policy cs_mut on cash_sessions for all using (organization_id = current_org()) with check (organization_id = current_org());

-- Orders and children: staff read + write; admin can also read.
drop policy if exists orders_sel on orders;
create policy orders_sel on orders for select using (organization_id = current_org());
drop policy if exists orders_mut on orders;
create policy orders_mut on orders for all using (organization_id = current_org()) with check (organization_id = current_org());

drop policy if exists oi_sel on order_items;
create policy oi_sel on order_items for select using (
  exists (select 1 from orders o where o.id = order_items.order_id and o.organization_id = current_org())
);
drop policy if exists oi_mut on order_items;
create policy oi_mut on order_items for all using (
  exists (select 1 from orders o where o.id = order_items.order_id and o.organization_id = current_org())
) with check (
  exists (select 1 from orders o where o.id = order_items.order_id and o.organization_id = current_org())
);

drop policy if exists oia_sel on order_item_addons;
create policy oia_sel on order_item_addons for select using (
  exists (select 1 from order_items oi join orders o on o.id = oi.order_id
          where oi.id = order_item_addons.order_item_id and o.organization_id = current_org())
);
drop policy if exists oia_mut on order_item_addons;
create policy oia_mut on order_item_addons for all using (
  exists (select 1 from order_items oi join orders o on o.id = oi.order_id
          where oi.id = order_item_addons.order_item_id and o.organization_id = current_org())
) with check (
  exists (select 1 from order_items oi join orders o on o.id = oi.order_id
          where oi.id = order_item_addons.order_item_id and o.organization_id = current_org())
);

drop policy if exists pay_sel on payments;
create policy pay_sel on payments for select using (organization_id = current_org());
drop policy if exists pay_mut on payments;
create policy pay_mut on payments for all using (organization_id = current_org()) with check (organization_id = current_org());

drop policy if exists rf_sel on refunds;
create policy rf_sel on refunds for select using (organization_id = current_org());
drop policy if exists rf_mut on refunds;
create policy rf_mut on refunds for all using (organization_id = current_org() and is_admin()) with check (organization_id = current_org() and is_admin());

drop policy if exists kt_sel on kitchen_tickets;
create policy kt_sel on kitchen_tickets for select using (organization_id = current_org());
drop policy if exists kt_mut on kitchen_tickets;
create policy kt_mut on kitchen_tickets for all using (organization_id = current_org()) with check (organization_id = current_org());

-- Realtime publication: enable live updates for orders + tickets + tables.
alter publication supabase_realtime add table orders;
alter publication supabase_realtime add table order_items;
alter publication supabase_realtime add table kitchen_tickets;
alter publication supabase_realtime add table tables;
