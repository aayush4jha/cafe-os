# Cafe OS

The complete operating system for a cafe — POS, kitchen display, tables, inventory, recipes, suppliers, expenses, and owner analytics — in one product.

> Status: **Phase 1 — foundation**. Auth, multi-tenant schema, RBAC, and app shells are live. Core cafe operations (POS, KDS, inventory) land in Phase 2+.

## Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **UI:** Tailwind CSS, Lucide icons, Recharts
- **Backend:** Supabase (Postgres + Auth + RLS + Realtime)
- **Hosting:** Vercel-ready

## Getting started

```bash
# 1. Install deps
npm install

# 2. Copy env and fill in your Supabase project keys
cp .env.example .env.local

# 3. Run the migration in Supabase SQL editor
#    (or: supabase db reset  if you use the Supabase CLI locally)
cat supabase/migrations/0001_init.sql

# 4. Dev server
npm run dev
```

Visit <http://localhost:3000>.

## Project structure

```
src/
  app/
    (auth)/login            # email+password sign-in
    (auth)/signup           # creates org + first branch + owner employee
    admin/                  # owner / admin panel
    staff/                  # cashier / waiter / kitchen / barista / inventory
  components/shell/         # sidebar + topbar
  lib/
    auth.ts                 # requireAdmin / requireStaff / getSessionUser
    rbac.ts                 # roles + landing routes
    supabase/               # browser + server + service clients
supabase/
  migrations/0001_init.sql  # organizations, branches, employees, settings, audit, RLS
```

## Roles

| Role            | Purpose                                      |
| --------------- | -------------------------------------------- |
| `owner`         | Full access, owner analytics, settings       |
| `admin`         | Operations + authorised finance              |
| `manager`       | Floor + partial admin                        |
| `cashier`       | POS, payments, receipts                      |
| `waiter`        | Tables, orders, service                      |
| `kitchen`       | Kitchen display, prep                        |
| `barista`       | Beverage station                             |
| `inventory`     | Stock, GRN, wastage                          |

Access is enforced **in Postgres** via Row Level Security (`current_org()` + `is_admin()`), not only in the UI.

## Roadmap

See [`DEVELOPMENT_PROGRESS.md`](./DEVELOPMENT_PROGRESS.md).
