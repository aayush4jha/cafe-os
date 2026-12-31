# Development progress

Legend: ✅ done · 🔄 in progress · ⏳ pending

## Phase 1 — Foundation

- ✅ Next.js 15 + TypeScript + Tailwind project scaffold
- ✅ Design tokens, base components (`card`, `btn`, `input`, sidebar, topbar)
- ✅ Supabase browser / server / service clients
- ✅ Middleware-level auth protection for `/admin` and `/staff`
- ✅ RBAC helpers (`isAdmin`, `requireAdmin`, `requireStaff`, role → landing route)
- ✅ Postgres schema: organizations, branches, employees, business_settings, audit_logs
- ✅ Row Level Security policies (admin-only writes, org-scoped reads)
- ✅ `bootstrap_cafe` RPC — one call creates org + default branch + settings + owner employee + audit row
- ✅ Login + signup flows (server actions)
- ✅ Role-aware sidebar (staff sidebar changes per role: cashier / waiter / kitchen / barista / inventory)
- ✅ Landing page

## Phase 2 — Core cafe operations

- ✅ Menu: categories, items, variants, add-ons, availability, images
- ✅ Tables: visual floor, live status, in-session order linked
- ✅ POS: order creation with variants, add-ons, notes, discounts; draft or send-to-kitchen
- ✅ Payments: cash / UPI / card / wallet / other; partial payments supported; `payments` trigger recomputes order status
- ✅ Kitchen Display System: station routing + live tickets; lane filters; ageing warning at 8 min
- ✅ Supabase Realtime wired for `orders`, `kitchen_tickets`, `tables`
- ✅ Admin: orders list (filterable), employees CRUD + role change, settings (GST / currency / timezone / invoice prefix)
- ⏳ Receipts (digital first, print later) — follow-up polish

## Phase 3 — Inventory

- ✅ Inventory items with units (g/kg/ml/l/unit/piece/pack/bottle/slice/box), thresholds, reorder levels, per-item unit cost (weighted average on receipt)
- ✅ Batches with batch number, expiry, supplier
- ✅ Stock movements for every change (receipt / consumption / waste / damage / expiry / adjustment / transfer / return / reversal); trigger keeps `current_stock` + weighted `unit_cost_minor` in sync
- ✅ Recipes / BOM per menu item (and per variant) + add-on recipes
- ✅ Atomic stock deduction on order completion (`consume_order_stock` RPC + trigger). Idempotent: skips if a consumption movement already exists for the order. On cancel, reverses consumption.
- ✅ Suppliers CRUD
- ✅ Purchase orders (auto-numbered `PO-YYYYMMDD-NNNN`) with line items, total, status (draft → sent → partial → received)
- ✅ Goods Received Notes (auto-numbered) with partial deliveries — a single `receive_goods` RPC writes GRN, items, batches, stock movements, PO status bump, all atomically
- ✅ Staff waste entry page; admin per-item stock movements screen
- ✅ Low-stock count on admin overview

## Phase 4 — Administration

- ✅ Expense categories + expenses (date, category, vendor, payment method, invoice, filterable by period, with totals + avg/day)
- ✅ Attendance: clock in / out / break start / break end, per-user log
- ✅ Cash sessions: open with opening float, close with counted cash, variance computed server-side (`close_cash_session` RPC), session list with expected / counted / variance
- ✅ Checklists: admin builds templates (opening / closing / cleaning / hygiene / equipment / custom), staff runs them with per-item check-off, completion log
- ⏳ Shifts schedule UI (table exists)
- ⏳ Full audit-log viewer (table exists)

## Phase 5 — Financial analytics

- ✅ Database views: `daily_sales`, `item_profitability`, `payment_method_daily`
- ✅ Revenue & profit page: period filter, stat tiles (net sales, gross profit, expenses, net profit with margins), daily line chart (Recharts) of net sales / COGS / gross profit, daily P&L table, payment mix, and a plain-English breakdown of how the numbers add up
- ✅ Reports hub: top 20 items by revenue with contribution and margin, period staff leaderboard, hour-of-day peak chart
- ✅ Historical snapshots on order_items ensure past profit never changes when today's recipes or prices are edited
- ⏳ CSV / Excel export (follow-up; the tables are already copy-pastable)

## Phase 6 — Quality & production readiness

- ⏳ End-to-end tests of the four canonical scenarios in the spec
- ⏳ Permission tests (direct API call must fail for the wrong role)
- ⏳ Responsive / tablet layout pass for POS and KDS
- ⏳ Error boundaries + empty / loading / error states everywhere
- ⏳ Deployment docs (Vercel + Supabase)
