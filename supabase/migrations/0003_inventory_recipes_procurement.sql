-- Phase 3: inventory, recipes/BOM, suppliers, purchase orders, GRN.
-- Atomic stock deduction fires on order completion so historical COGS is
-- computed from the recipe at that moment.

-- ------------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------------
do $$ begin
  create type inventory_unit as enum (
    'g','kg','ml','l','unit','piece','pack','bottle','slice','box'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type stock_movement_kind as enum (
    'receipt','consumption','waste','damage','expiry','adjustment','transfer','return_to_supplier','reversal'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type po_status as enum ('draft','sent','partial','received','cancelled');
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Inventory
-- ------------------------------------------------------------------
create table if not exists inventory_categories (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  created_at      timestamptz not null default now()
);
create index if not exists ic_org on inventory_categories(organization_id);

create table if not exists suppliers (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  contact_person  text,
  phone           text,
  email           text,
  address         text,
  gstin           text,
  notes           text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists sup_org on suppliers(organization_id);

create table if not exists inventory_items (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  category_id      uuid references inventory_categories(id) on delete set null,
  supplier_id      uuid references suppliers(id) on delete set null,
  name             text not null,
  sku              text,
  unit             inventory_unit not null default 'unit',
  storage_location text,
  current_stock    numeric(14,3) not null default 0,
  min_stock        numeric(14,3) not null default 0,
  max_stock        numeric(14,3),
  reorder_level    numeric(14,3) not null default 0,
  unit_cost_minor  bigint not null default 0,          -- weighted cost per unit
  last_purchase_price_minor bigint,
  last_purchase_date date,
  is_active        boolean not null default true,
  allow_negative   boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists ii_org on inventory_items(organization_id);
create index if not exists ii_cat on inventory_items(category_id);
create index if not exists ii_supplier on inventory_items(supplier_id);
create unique index if not exists ii_org_sku on inventory_items(organization_id, sku) where sku is not null;

create table if not exists inventory_batches (
  id              uuid primary key default gen_random_uuid(),
  inventory_item_id uuid not null references inventory_items(id) on delete cascade,
  batch_number    text,
  quantity        numeric(14,3) not null default 0,
  unit_cost_minor bigint not null default 0,
  received_at     timestamptz not null default now(),
  expires_on      date,
  supplier_id     uuid references suppliers(id) on delete set null
);
create index if not exists ib_item on inventory_batches(inventory_item_id);
create index if not exists ib_expiry on inventory_batches(expires_on);

create table if not exists stock_movements (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete cascade,
  kind            stock_movement_kind not null,
  quantity        numeric(14,3) not null,           -- signed: positive in, negative out
  unit_cost_minor bigint,
  reason          text,
  order_id        uuid references orders(id) on delete set null,
  reference       text,                             -- e.g. GRN id, adjustment note
  actor_user_id   uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists sm_item on stock_movements(inventory_item_id, created_at desc);
create index if not exists sm_org on stock_movements(organization_id, created_at desc);
create index if not exists sm_order on stock_movements(order_id);

-- ------------------------------------------------------------------
-- Recipes (BOM) — what ingredients each menu item / variant uses
-- ------------------------------------------------------------------
create table if not exists recipes (
  id              uuid primary key default gen_random_uuid(),
  menu_item_id    uuid not null references menu_items(id) on delete cascade,
  variant_id      uuid references menu_variants(id) on delete cascade,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists recipes_item_variant
  on recipes(menu_item_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'));

create table if not exists recipe_ingredients (
  id                uuid primary key default gen_random_uuid(),
  recipe_id         uuid not null references recipes(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  quantity          numeric(14,3) not null check (quantity >= 0),
  unit              inventory_unit not null,
  is_optional       boolean not null default false
);
create index if not exists ri_recipe on recipe_ingredients(recipe_id);
create index if not exists ri_item on recipe_ingredients(inventory_item_id);

-- Also recipes for individual addons (optional)
create table if not exists addon_recipe_ingredients (
  id                uuid primary key default gen_random_uuid(),
  addon_id          uuid not null references menu_addons(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  quantity          numeric(14,3) not null check (quantity >= 0),
  unit              inventory_unit not null
);
create index if not exists ari_addon on addon_recipe_ingredients(addon_id);

-- ------------------------------------------------------------------
-- Purchase orders + GRN
-- ------------------------------------------------------------------
create table if not exists purchase_orders (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id       uuid references branches(id) on delete set null,
  supplier_id     uuid not null references suppliers(id) on delete restrict,
  po_number       text not null,
  status          po_status not null default 'draft',
  expected_on     date,
  notes           text,
  total_minor     bigint not null default 0,
  created_by      uuid references auth.users(id) on delete set null,
  approved_by     uuid references auth.users(id) on delete set null,
  approved_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists po_org_number on purchase_orders(organization_id, po_number);
create index if not exists po_supplier on purchase_orders(supplier_id);

create table if not exists purchase_order_items (
  id                uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  quantity          numeric(14,3) not null check (quantity > 0),
  unit              inventory_unit not null,
  unit_price_minor  bigint not null default 0,
  received_qty      numeric(14,3) not null default 0,
  total_minor       bigint not null default 0
);
create index if not exists poi_po on purchase_order_items(purchase_order_id);

create table if not exists goods_received_notes (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations(id) on delete cascade,
  purchase_order_id uuid references purchase_orders(id) on delete set null,
  supplier_id       uuid references suppliers(id) on delete set null,
  grn_number        text not null,
  received_by       uuid references auth.users(id) on delete set null,
  received_at       timestamptz not null default now(),
  notes             text,
  total_minor       bigint not null default 0
);
create unique index if not exists grn_org_number on goods_received_notes(organization_id, grn_number);

create table if not exists goods_received_items (
  id               uuid primary key default gen_random_uuid(),
  grn_id           uuid not null references goods_received_notes(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  purchase_order_item_id uuid references purchase_order_items(id) on delete set null,
  quantity          numeric(14,3) not null check (quantity > 0),
  unit_cost_minor   bigint not null default 0,
  batch_number      text,
  expires_on        date
);
create index if not exists gri_grn on goods_received_items(grn_id);

-- ------------------------------------------------------------------
-- updated_at triggers
-- ------------------------------------------------------------------
do $$ begin
  create trigger trg_sup_upd before update on suppliers
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_ii_upd before update on inventory_items
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_rec_upd before update on recipes
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_po_upd before update on purchase_orders
    for each row execute procedure set_updated_at();
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Stock movement side-effect: keep inventory_items.current_stock
-- in sync and update unit_cost on positive receipts (weighted avg).
-- ------------------------------------------------------------------
create or replace function apply_stock_movement()
returns trigger language plpgsql as $$
declare
  v_old_qty numeric;
  v_old_cost bigint;
  v_new_qty numeric;
  v_new_cost bigint;
begin
  select current_stock, unit_cost_minor into v_old_qty, v_old_cost
    from inventory_items where id = new.inventory_item_id for update;

  v_new_qty := v_old_qty + new.quantity;

  if new.quantity > 0 and new.unit_cost_minor is not null and new.unit_cost_minor > 0 then
    if v_old_qty <= 0 then
      v_new_cost := new.unit_cost_minor;
    else
      v_new_cost := round(
        (v_old_qty * v_old_cost + new.quantity * new.unit_cost_minor) / v_new_qty
      );
    end if;
    update inventory_items
       set current_stock = v_new_qty,
           unit_cost_minor = v_new_cost,
           last_purchase_price_minor = new.unit_cost_minor,
           last_purchase_date = (new.created_at)::date
     where id = new.inventory_item_id;
  else
    update inventory_items
       set current_stock = v_new_qty
     where id = new.inventory_item_id;
  end if;

  return new;
end;
$$;

do $$ begin
  create trigger trg_sm_apply
    after insert on stock_movements
    for each row execute procedure apply_stock_movement();
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Receive goods — single atomic RPC called from the GRN screen.
-- Inserts GRN + items, inserts batches, inserts stock movements,
-- bumps PO received_qty, flips PO to partial / received.
-- ------------------------------------------------------------------
create or replace function receive_goods(
  p_org uuid,
  p_po  uuid,
  p_supplier uuid,
  p_grn_number text,
  p_notes text,
  p_items jsonb                     -- [{inventory_item_id, quantity, unit_cost_minor, po_item_id?, batch_number?, expires_on?}]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grn_id uuid;
  v_total  bigint := 0;
  v_row    jsonb;
  v_ii     uuid;
  v_qty    numeric;
  v_cost   bigint;
  v_poi    uuid;
begin
  insert into goods_received_notes (organization_id, purchase_order_id, supplier_id, grn_number, received_by, notes)
    values (p_org, p_po, p_supplier, p_grn_number, auth.uid(), p_notes)
    returning id into v_grn_id;

  for v_row in select * from jsonb_array_elements(p_items) loop
    v_ii   := (v_row->>'inventory_item_id')::uuid;
    v_qty  := (v_row->>'quantity')::numeric;
    v_cost := coalesce((v_row->>'unit_cost_minor')::bigint, 0);
    v_poi  := nullif(v_row->>'po_item_id','')::uuid;

    insert into goods_received_items (grn_id, inventory_item_id, purchase_order_item_id, quantity, unit_cost_minor, batch_number, expires_on)
      values (v_grn_id, v_ii, v_poi, v_qty, v_cost, v_row->>'batch_number', nullif(v_row->>'expires_on','')::date);

    insert into inventory_batches (inventory_item_id, batch_number, quantity, unit_cost_minor, supplier_id, expires_on)
      values (v_ii, v_row->>'batch_number', v_qty, v_cost, p_supplier, nullif(v_row->>'expires_on','')::date);

    insert into stock_movements (organization_id, inventory_item_id, kind, quantity, unit_cost_minor, reference, actor_user_id)
      values (p_org, v_ii, 'receipt', v_qty, v_cost, v_grn_id::text, auth.uid());

    if v_poi is not null then
      update purchase_order_items set received_qty = received_qty + v_qty where id = v_poi;
    end if;

    v_total := v_total + round(v_qty * v_cost);
  end loop;

  update goods_received_notes set total_minor = v_total where id = v_grn_id;

  if p_po is not null then
    update purchase_orders po
       set status = case when (
             select bool_and(poi.received_qty >= poi.quantity)
             from purchase_order_items poi
             where poi.purchase_order_id = po.id
           ) then 'received'::po_status else 'partial'::po_status end
     where id = p_po;
  end if;

  return v_grn_id;
end;
$$;
revoke all on function receive_goods(uuid, uuid, uuid, text, text, jsonb) from public;
grant execute on function receive_goods(uuid, uuid, uuid, text, text, jsonb) to authenticated;

-- ------------------------------------------------------------------
-- Consume recipes on order completion.
-- For each order_item, find the matching recipe (or variant-specific),
-- subtract each ingredient from stock, record a movement, and sum COGS
-- into order_items.cogs_minor.
-- ------------------------------------------------------------------
create or replace function consume_order_stock(p_order uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_oi  record;
  v_recipe uuid;
  v_cost bigint;
  v_line_cogs bigint;
  v_ri  record;
  v_qty numeric;
  v_unit_cost bigint;
begin
  select organization_id into v_org from orders where id = p_order;
  if v_org is null then return; end if;

  for v_oi in
    select id, menu_item_id, variant_id, quantity
      from order_items
     where order_id = p_order
  loop
    v_line_cogs := 0;

    -- resolve recipe (variant-specific preferred)
    select id into v_recipe
      from recipes
     where menu_item_id = v_oi.menu_item_id
       and variant_id is not distinct from v_oi.variant_id
     limit 1;
    if v_recipe is null then
      select id into v_recipe
        from recipes
       where menu_item_id = v_oi.menu_item_id and variant_id is null
       limit 1;
    end if;

    if v_recipe is not null then
      for v_ri in select * from recipe_ingredients where recipe_id = v_recipe loop
        v_qty := v_ri.quantity * v_oi.quantity;
        select unit_cost_minor into v_unit_cost from inventory_items where id = v_ri.inventory_item_id;
        v_cost := round(coalesce(v_unit_cost, 0) * v_qty);
        v_line_cogs := v_line_cogs + v_cost;

        insert into stock_movements (organization_id, inventory_item_id, kind, quantity, unit_cost_minor, order_id, actor_user_id)
          values (v_org, v_ri.inventory_item_id, 'consumption', -v_qty, v_unit_cost, p_order, auth.uid());
      end loop;
    end if;

    -- addons recipes
    for v_ri in
      select ari.*, oia.quantity as addon_qty
        from order_item_addons oia
        join addon_recipe_ingredients ari on ari.addon_id = oia.addon_id
       where oia.order_item_id = v_oi.id
    loop
      v_qty := v_ri.quantity * v_ri.addon_qty;
      select unit_cost_minor into v_unit_cost from inventory_items where id = v_ri.inventory_item_id;
      v_cost := round(coalesce(v_unit_cost, 0) * v_qty);
      v_line_cogs := v_line_cogs + v_cost;
      insert into stock_movements (organization_id, inventory_item_id, kind, quantity, unit_cost_minor, order_id, actor_user_id)
        values (v_org, v_ri.inventory_item_id, 'consumption', -v_qty, v_unit_cost, p_order, auth.uid());
    end loop;

    update order_items set cogs_minor = v_line_cogs where id = v_oi.id;
  end loop;
end;
$$;
revoke all on function consume_order_stock(uuid) from public;
grant execute on function consume_order_stock(uuid) to authenticated;

-- Trigger: when an order moves to completed, consume stock exactly once.
-- Idempotent: we also set a flag by checking existing consumption rows.
create or replace function trg_order_consume()
returns trigger language plpgsql as $$
declare v_existing int;
begin
  if (old.status is distinct from 'completed') and new.status = 'completed' then
    select count(*) into v_existing from stock_movements
      where order_id = new.id and kind = 'consumption';
    if v_existing = 0 then
      perform consume_order_stock(new.id);
    end if;
  end if;

  if (old.status is distinct from 'cancelled') and new.status = 'cancelled' then
    -- reverse any consumption that may have been recorded
    insert into stock_movements (organization_id, inventory_item_id, kind, quantity, unit_cost_minor, order_id, reason, actor_user_id)
    select organization_id, inventory_item_id, 'reversal', -quantity, unit_cost_minor, order_id, 'order cancelled', auth.uid()
      from stock_movements
     where order_id = new.id and kind = 'consumption';
  end if;

  return new;
end;
$$;

do $$ begin
  create trigger trg_orders_consume_stock
    after update on orders
    for each row execute procedure trg_order_consume();
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------
-- Next GRN / PO number helpers
-- ------------------------------------------------------------------
create or replace function next_po_number(p_org uuid) returns text language plpgsql as $$
declare v_day text; v_seq int;
begin
  v_day := to_char(current_date, 'YYYYMMDD');
  select coalesce(max((regexp_match(po_number, '-(\d+)$'))[1]::int), 0) + 1 into v_seq
    from purchase_orders
   where organization_id = p_org and po_number like 'PO-' || v_day || '-%';
  return 'PO-' || v_day || '-' || lpad(v_seq::text, 4, '0');
end $$;

create or replace function next_grn_number(p_org uuid) returns text language plpgsql as $$
declare v_day text; v_seq int;
begin
  v_day := to_char(current_date, 'YYYYMMDD');
  select coalesce(max((regexp_match(grn_number, '-(\d+)$'))[1]::int), 0) + 1 into v_seq
    from goods_received_notes
   where organization_id = p_org and grn_number like 'GRN-' || v_day || '-%';
  return 'GRN-' || v_day || '-' || lpad(v_seq::text, 4, '0');
end $$;

-- ------------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------------
alter table inventory_categories enable row level security;
alter table suppliers enable row level security;
alter table inventory_items enable row level security;
alter table inventory_batches enable row level security;
alter table stock_movements enable row level security;
alter table recipes enable row level security;
alter table recipe_ingredients enable row level security;
alter table addon_recipe_ingredients enable row level security;
alter table purchase_orders enable row level security;
alter table purchase_order_items enable row level security;
alter table goods_received_notes enable row level security;
alter table goods_received_items enable row level security;

do $$ declare t text; begin
  for t in select unnest(array[
    'inventory_categories','suppliers','inventory_items','purchase_orders','goods_received_notes'
  ]) loop
    execute format('drop policy if exists %I_sel on %I', t||'_sel', t);
    execute format('create policy %I_sel on %I for select using (organization_id = current_org())', t||'_sel', t);
    execute format('drop policy if exists %I_mut on %I', t||'_mut', t);
    execute format('create policy %I_mut on %I for all using (organization_id = current_org()) with check (organization_id = current_org())', t||'_mut', t);
  end loop;
end $$;

-- stock_movements: staff read + write
drop policy if exists sm_sel on stock_movements;
create policy sm_sel on stock_movements for select using (organization_id = current_org());
drop policy if exists sm_mut on stock_movements;
create policy sm_mut on stock_movements for all using (organization_id = current_org()) with check (organization_id = current_org());

-- batches scope through item
drop policy if exists ib_sel on inventory_batches;
create policy ib_sel on inventory_batches for select using (
  exists (select 1 from inventory_items ii where ii.id = inventory_batches.inventory_item_id and ii.organization_id = current_org())
);
drop policy if exists ib_mut on inventory_batches;
create policy ib_mut on inventory_batches for all using (
  exists (select 1 from inventory_items ii where ii.id = inventory_batches.inventory_item_id and ii.organization_id = current_org())
) with check (
  exists (select 1 from inventory_items ii where ii.id = inventory_batches.inventory_item_id and ii.organization_id = current_org())
);

-- recipes scope through menu item
drop policy if exists r_sel on recipes;
create policy r_sel on recipes for select using (
  exists (select 1 from menu_items mi where mi.id = recipes.menu_item_id and mi.organization_id = current_org())
);
drop policy if exists r_mut on recipes;
create policy r_mut on recipes for all using (
  is_admin() and exists (select 1 from menu_items mi where mi.id = recipes.menu_item_id and mi.organization_id = current_org())
) with check (
  is_admin() and exists (select 1 from menu_items mi where mi.id = recipes.menu_item_id and mi.organization_id = current_org())
);

drop policy if exists ri_sel on recipe_ingredients;
create policy ri_sel on recipe_ingredients for select using (
  exists (
    select 1 from recipes r
    join menu_items mi on mi.id = r.menu_item_id
    where r.id = recipe_ingredients.recipe_id and mi.organization_id = current_org()
  )
);
drop policy if exists ri_mut on recipe_ingredients;
create policy ri_mut on recipe_ingredients for all using (
  is_admin() and exists (
    select 1 from recipes r
    join menu_items mi on mi.id = r.menu_item_id
    where r.id = recipe_ingredients.recipe_id and mi.organization_id = current_org()
  )
) with check (
  is_admin() and exists (
    select 1 from recipes r
    join menu_items mi on mi.id = r.menu_item_id
    where r.id = recipe_ingredients.recipe_id and mi.organization_id = current_org()
  )
);

drop policy if exists ari_sel on addon_recipe_ingredients;
create policy ari_sel on addon_recipe_ingredients for select using (
  exists (select 1 from menu_addons ma where ma.id = addon_recipe_ingredients.addon_id and ma.organization_id = current_org())
);
drop policy if exists ari_mut on addon_recipe_ingredients;
create policy ari_mut on addon_recipe_ingredients for all using (
  is_admin() and exists (select 1 from menu_addons ma where ma.id = addon_recipe_ingredients.addon_id and ma.organization_id = current_org())
) with check (
  is_admin() and exists (select 1 from menu_addons ma where ma.id = addon_recipe_ingredients.addon_id and ma.organization_id = current_org())
);

-- PO items + GRN items scope through parent
drop policy if exists poi_sel on purchase_order_items;
create policy poi_sel on purchase_order_items for select using (
  exists (select 1 from purchase_orders po where po.id = purchase_order_items.purchase_order_id and po.organization_id = current_org())
);
drop policy if exists poi_mut on purchase_order_items;
create policy poi_mut on purchase_order_items for all using (
  exists (select 1 from purchase_orders po where po.id = purchase_order_items.purchase_order_id and po.organization_id = current_org())
) with check (
  exists (select 1 from purchase_orders po where po.id = purchase_order_items.purchase_order_id and po.organization_id = current_org())
);

drop policy if exists gri_sel on goods_received_items;
create policy gri_sel on goods_received_items for select using (
  exists (select 1 from goods_received_notes g where g.id = goods_received_items.grn_id and g.organization_id = current_org())
);
drop policy if exists gri_mut on goods_received_items;
create policy gri_mut on goods_received_items for all using (
  exists (select 1 from goods_received_notes g where g.id = goods_received_items.grn_id and g.organization_id = current_org())
) with check (
  exists (select 1 from goods_received_notes g where g.id = goods_received_items.grn_id and g.organization_id = current_org())
);
