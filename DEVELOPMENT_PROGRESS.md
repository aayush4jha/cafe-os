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

- ⏳ Menu: categories, items, variants, add-ons, availability, images
- ⏳ Tables: visual floor, status, assignment
- ⏳ POS: order creation, item customisation, discounts, holds, split bills
- ⏳ Payments: cash / UPI / card / partial payments, cash sessions
- ⏳ Kitchen Display System with station routing (beverage / hot / bakery)
- ⏳ Supabase Realtime for KDS and order status
- ⏳ Receipts (digital first, print later)

## Phase 3 — Inventory

- ⏳ Inventory items, batches, units, thresholds
- ⏳ Recipes / BOM — per menu item and per variant
- ⏳ Automatic stock deduction on order completion (transaction-safe, idempotent)
- ⏳ Stock movements: receive, consume, waste, damage, adjust, transfer
- ⏳ Suppliers, purchase orders, GRN, partial deliveries
- ⏳ Low-stock and expiry alerts

## Phase 4 — Administration

- ⏳ Expenses with categories, approvals, recurring expenses
- ⏳ Attendance, shifts, breaks
- ⏳ Cash reconciliation, opening / closing balance, shift reports
- ⏳ Full audit log viewer

## Phase 5 — Financial analytics

- ⏳ Daily / weekly / monthly / yearly revenue
- ⏳ Gross sales → net sales → COGS → gross profit → net profit
- ⏳ Product-level profitability
- ⏳ Historical snapshots (never recompute past profit with today's prices or recipes)
- ⏳ Graphs, exports (CSV / Excel)

## Phase 6 — Quality & production readiness

- ⏳ End-to-end tests of the four canonical scenarios in the spec
- ⏳ Permission tests (direct API call must fail for the wrong role)
- ⏳ Responsive / tablet layout pass for POS and KDS
- ⏳ Error boundaries + empty / loading / error states everywhere
- ⏳ Deployment docs (Vercel + Supabase)
