import Link from "next/link";
import { ArrowRight, Coffee, LineChart, LayoutGrid, Boxes, ShieldCheck, Flame } from "lucide-react";

const features = [
  {
    icon: Coffee,
    title: "POS built for cafes",
    body: "Dine-in, takeaway, pickup, delivery. Tables, split bills, custom options, and holds — all keyboard-fast.",
  },
  {
    icon: LayoutGrid,
    title: "Live kitchen display",
    body: "Orders route to barista, hot kitchen, and bakery stations in real time. No refresh. No shouting.",
  },
  {
    icon: Boxes,
    title: "Recipes deduct inventory",
    body: "Every sale subtracts exact ingredient amounts. Catch wastage, pilferage, and portion drift automatically.",
  },
  {
    icon: LineChart,
    title: "Owner-grade analytics",
    body: "Daily revenue, COGS, gross and net profit, product profitability. Numbers your accountant trusts.",
  },
  {
    icon: ShieldCheck,
    title: "Role-based access",
    body: "Cashiers, waiters, baristas, inventory managers. Each sees exactly what they need — enforced at the database.",
  },
  {
    icon: Flame,
    title: "Built for India",
    body: "GST rates per item, UPI reconciliation, INR, Asia/Kolkata timezone, invoice formats that pass audits.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="border-b border-border">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-brand text-brand-fg grid place-items-center font-bold">C</div>
            <span className="font-semibold">Cafe OS</span>
          </div>
          <nav className="flex items-center gap-3">
            <Link href="/login" className="btn h-9 px-4">Sign in</Link>
            <Link href="/signup" className="btn btn-primary h-9 px-4">
              Start free <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      </header>

      <section className="container py-24">
        <div className="max-w-3xl">
          <div className="label mb-4">The complete cafe operating system</div>
          <h1 className="text-5xl sm:text-6xl font-semibold leading-[1.05] tracking-tight">
            Run your entire cafe <br />
            from one screen.
          </h1>
          <p className="mt-6 text-lg text-muted max-w-2xl">
            POS, kitchen display, tables, inventory, recipes, suppliers, expenses, and owner analytics — in one
            product. Stop stitching three tools and a spreadsheet.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-primary h-11 px-5">
              Open my cafe
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/login" className="btn h-11 px-5">Sign in</Link>
          </div>
        </div>
      </section>

      <section className="container pb-24">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map(({ icon: Icon, title, body }) => (
            <div key={title} className="card p-6">
              <Icon className="h-6 w-6 text-brand" />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="container h-16 flex items-center justify-between text-sm text-muted">
          <span>© {new Date().getFullYear()} Cafe OS</span>
          <span>Phase 1 — foundation</span>
        </div>
      </footer>
    </main>
  );
}
