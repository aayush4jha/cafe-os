-- Phase 5: materialised helpers for analytics.
-- Views keep the queries simple and consistent across pages.

-- Daily sales summary per org (only non-cancelled orders).
create or replace view daily_sales as
select
  o.organization_id,
  (o.created_at at time zone coalesce(org.timezone, 'Asia/Kolkata'))::date as day,
  count(*) as orders,
  sum(o.subtotal_minor) as gross_sales_minor,
  sum(o.discount_minor) as discounts_minor,
  sum(o.tax_minor) as tax_minor,
  sum(o.subtotal_minor - o.discount_minor) as net_sales_minor,
  sum(o.total_minor) as collected_minor,
  coalesce(sum((select sum(cogs_minor) from order_items oi where oi.order_id = o.id)), 0) as cogs_minor
from orders o
join organizations org on org.id = o.organization_id
where o.status <> 'cancelled'
group by 1,2;

-- Per-item sales.
create or replace view item_profitability as
select
  mi.organization_id,
  mi.id as menu_item_id,
  mi.name,
  sum(oi.quantity) as qty_sold,
  sum(oi.line_subtotal_minor) as revenue_minor,
  sum(oi.cogs_minor) as cogs_minor,
  sum(oi.line_subtotal_minor - oi.cogs_minor) as contribution_minor,
  case when sum(oi.line_subtotal_minor) > 0
       then round(100.0 * (sum(oi.line_subtotal_minor - oi.cogs_minor)::numeric / sum(oi.line_subtotal_minor)), 1)
       else 0 end as margin_percent
from order_items oi
join orders o on o.id = oi.order_id and o.status <> 'cancelled'
join menu_items mi on mi.id = oi.menu_item_id
group by 1,2,3;

-- Payment method split per day.
create or replace view payment_method_daily as
select
  p.organization_id,
  (p.created_at at time zone coalesce(org.timezone, 'Asia/Kolkata'))::date as day,
  p.method,
  sum(p.amount_minor) as amount_minor,
  count(*) as count
from payments p
join organizations org on org.id = p.organization_id
group by 1,2,3;

grant select on daily_sales to authenticated;
grant select on item_profitability to authenticated;
grant select on payment_method_daily to authenticated;
