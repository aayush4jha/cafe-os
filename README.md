# Cafe OS

The complete operating system for a cafe. One product for the POS, the kitchen, the floor, inventory, suppliers, expenses, and owner analytics — not three tools and a spreadsheet.

> Live at `aayush4jha/cafe-os`. All five build phases are live on `main`.

## What's in the box

### Staff panel (`/staff`)
- **POS** — searchable catalogue, category tabs, variants, add-ons, per-line notes, discounts, order type (dine-in / takeaway / pickup / delivery), table selection, customer capture. Save as draft or send to kitchen.
- **Order detail** — itemised with add-ons, running paid / outstanding, record payment (cash / UPI / card / wallet / other) with split-pay support, complete or cancel (table auto-released, consumption auto-reversed).
- **Tables** — colour-coded floor view with live order + ageing. Any staff can change status (available / occupied / reserved / cleaning / blocked). Realtime.
- **KDS** — station-filtered live tickets with items, add-ons and notes; 8-minute ageing warning; start → ready → served. Realtime via Supabase.
- **Cash drawer** — open with a float, close with a counted amount; expected cash and variance computed server-side from the session's cash payments.
- **Attendance** — one-tap clock in / out / break.
- **Checklists** — opening / closing / cleaning / hygiene / equipment / custom. Admin builds templates, staff run them.
- **Inventory** — read-only list with low-stock badges and inline waste-logging.
- **Customers** — phone-first CRM with quick-add and search.

### Admin / owner panel (`/admin`)
- **Overview** — today's revenue, orders, AOV, low-stock count, recent orders, onboarding hints.
- **Revenue & profit** — period filter, net sales / gross profit / expenses / net profit tiles with margin %, daily Recharts line of net sales vs COGS vs gross profit, daily P&L table, payment-mix table, and a plain-English breakdown of how the numbers add up.
- **Expenses** — categories, record expenses with method / invoice / vendor, totals and avg/day for any period.
- **Reports** — top items by revenue with contribution & margin, staff leaderboard for any period, hour-of-day peak chart.
- **Menu** — categories, items (price, GST %, packaging cost, station, SKU, image), per-item variants, per-item add-on attachment, and a recipe editor (base + per-variant) with live recipe-cost total.
- **Inventory** — items with units (g/kg/ml/l/unit/piece/pack/bottle/slice/box), on-hand + value, low-stock badge, per-item page with 50-row movement log and adjust form.
- **Suppliers & procurement** — supplier CRUD, create purchase orders (auto-numbered), and receive goods against them (partial deliveries supported) — all inventory writes atomic via a single `receive_goods` RPC.
- **Orders** — status-filtered list.
- **Employees** — CRUD with role change.
- **Branches & tables** — branch CRUD, tables with status, kitchen stations.
- **Checklists** — build templates; staff execute them.
- **Settings** — cafe name, currency, timezone, GSTIN, invoice prefix, default GST %, tax-inclusive toggle.

### Business logic that actually works
- **Historical snapshots on orders.** Item name, variant, unit price, tax %, recipe COGS are stored on each order line. Editing today's menu price or recipe never rewrites past reports.
- **Atomic stock deduction.** When an order flips to `completed`, a trigger runs `consume_order_stock` which subtracts exact recipe quantities and records COGS per line. Idempotent (skipped if a consumption movement already exists for the order). Cancelling the order reverses it.
- **Weighted-average unit cost.** Every positive stock movement with a unit cost blends into `inventory_items.unit_cost_minor` so COGS stays honest.
- **Server-side totals.** The `payments` trigger recomputes `paid_minor` and `payment_status` on the order whenever a payment row changes. The POS never sends a trusted total — the server rebuilds the line math from snapshots.
- **Row-Level Security** on every table. A direct API call from the wrong role fails at the database, not just the UI. Admin-only tables (e.g. `expenses`) are hidden from staff by Postgres.

## Stack

- **Next.js 15** (App Router) · **React 19** · **TypeScript**
- **Tailwind CSS** with a custom token-based design system (light + dark)
- **Supabase** — Postgres + Auth + RLS + Realtime
- **Recharts** for the revenue chart
- **Lucide** icons

## Deploy on Vercel

The repo is Vercel-ready — build, images, middleware, server actions, Realtime all work on Vercel's default Next.js preset.

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the migrations** in the SQL editor, in order:
   `supabase/migrations/0001_init.sql` → `0002` → `0003` → `0004` → `0005`.
3. **Push to GitHub** (already done for this repo).
4. **Import to Vercel** → pick this repo → framework auto-detects as Next.js.
5. **Add environment variables** (Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL` — your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — the anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — the service role key (used server-side only, for `bootstrap_cafe`, `receive_goods`, `close_cash_session`)
   - `NEXT_PUBLIC_APP_URL` — your production URL, e.g. `https://cafe-os.vercel.app`
6. **Deploy.** First request may be slow (cold start) — subsequent are fast.
7. In Supabase Auth → URL Configuration, add your Vercel URL to **Redirect URLs** and **Site URL**.

## Getting started

```bash
# 1. Install
npm install

# 2. Supabase project
#    Create one at supabase.com, grab:
#    - project URL
#    - anon key
#    - service role key
cp .env.example .env.local   # then fill in the three values

# 3. Run the migrations in order
#    In the Supabase SQL editor, paste and run each file:
#      supabase/migrations/0001_init.sql
#      supabase/migrations/0002_menu_pos_kds.sql
#      supabase/migrations/0003_inventory_recipes_procurement.sql
#      supabase/migrations/0004_expenses_cash_attendance.sql
#      supabase/migrations/0005_analytics_views.sql

# 4. Dev server
npm run dev

# 5. Sign up at http://localhost:3000/signup
#    This creates your org + first branch + owner employee row atomically
#    via the bootstrap_cafe RPC.

# 6. (Optional) seed demo data
#    Edit supabase/seed/demo.sql, replace __ORG_ID__, run in Supabase SQL editor.
```

## Project structure

```
src/
  app/
    (auth)/{login,signup,logout}
    admin/
      page.tsx                 # owner overview
      revenue/                 # P&L + charts
      reports/                 # best sellers, staff, peak hours
      expenses/
      menu/[id]/{page,recipe}
      inventory/[id]
      suppliers/               # + procurement (PO + GRN)
      employees/
      branches/                # tables + stations too
      orders/
      checklists/
      settings/
    staff/
      pos/                     # the POS, cart + configure dialog
      orders/[id]              # order detail + payments
      tables/                  # floor view, realtime
      kds/                     # kitchen display, realtime
      inventory/
      customers/
      cash/
      attendance/
      checklists/
  components/ui/               # badge, data-table, modal, stat, chart, empty, page-header
  components/shell/            # sidebar + topbar
  lib/
    auth.ts                    # requireAdmin, requireStaff
    rbac.ts
    money.ts                   # paise ↔ rupees, Intl formatter
    dates.ts
    cn.ts
    supabase/{client,server,types}.ts
  middleware.ts                # session refresh + redirects
supabase/
  migrations/0001..0005*.sql
  seed/demo.sql
```

## Roles

| Role        | Lands on       | Can do                                                           |
| ----------- | -------------- | ---------------------------------------------------------------- |
| `owner`     | `/admin`       | everything, including finance                                    |
| `admin`     | `/admin`       | everything                                                       |
| `manager`   | `/staff`       | operations + partial admin (granted explicitly)                  |
| `cashier`   | `/staff/pos`   | POS, orders, payments, cash drawer                               |
| `waiter`    | `/staff/tables`| tables, orders, customers                                        |
| `kitchen`   | `/staff/kds`   | kitchen display                                                  |
| `barista`   | `/staff/kds?station=beverage` | beverage station tickets                          |
| `inventory` | `/staff/inventory` | stock, waste, GRN receiving                                  |

Finance pages (`/admin/revenue`, `/admin/expenses`, `/admin/reports`, etc.) are gated both by UI and by RLS — `expenses` for example is literally invisible to staff at the database level.

## Progress

See [`DEVELOPMENT_PROGRESS.md`](./DEVELOPMENT_PROGRESS.md) — all five phases have shipped on `main`.
