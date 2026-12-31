import { Topbar } from "@/components/shell/topbar";

const Tiles = [
  { label: "Today's revenue", value: "—", hint: "No orders yet" },
  { label: "Orders today", value: "0" },
  { label: "Avg order value", value: "—" },
  { label: "Net profit (MTD)", value: "—" },
];

export default function AdminOverview() {
  return (
    <>
      <Topbar title="Overview" subtitle="A live picture of your cafe" />
      <main className="p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Tiles.map((t) => (
            <div key={t.label} className="card p-5">
              <div className="label">{t.label}</div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">{t.value}</div>
              {t.hint && <div className="text-xs text-muted mt-1">{t.hint}</div>}
            </div>
          ))}
        </div>

        <div className="card p-10 text-center">
          <h2 className="text-lg font-semibold">Phase 1 — foundation</h2>
          <p className="mt-2 text-sm text-muted max-w-xl mx-auto">
            Authentication, RBAC, organization/branch bootstrap and dashboard shells are live. Phase 2 wires the
            POS, orders, tables and kitchen display onto real data.
          </p>
        </div>
      </main>
    </>
  );
}
