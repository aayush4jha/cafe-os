import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { EmptyState } from "@/components/ui/empty";
import { Users } from "lucide-react";
import { upsertCustomer } from "./actions";

export default async function StaffCustomers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const user = await requireStaff();
  const supabase = await createClient();
  let query = supabase
    .from("customers")
    .select("*")
    .eq("organization_id", user.organization_id!)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (sp.q) query = query.or(`name.ilike.%${sp.q}%,phone.ilike.%${sp.q}%`);
  const { data: customers } = await query;

  return (
    <>
      <Topbar title="Customers" subtitle="Your regulars" />
      <main className="p-6 space-y-4 max-w-5xl">
        <form className="flex gap-2">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Search name or phone…" className="input max-w-sm" />
          <button className="btn">Search</button>
        </form>

        <div className="grid lg:grid-cols-[1fr_340px] gap-4">
          <div className="card overflow-hidden">
            {(customers ?? []).length === 0 ? (
              <EmptyState icon={Users} title="No customers yet" body="They're added automatically from phone numbers on orders." />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/50 border-b border-border text-muted">
                    <th className="text-left px-4 h-10 font-medium">Name</th>
                    <th className="text-left px-4 h-10 font-medium">Phone</th>
                    <th className="text-right px-4 h-10 font-medium">Visits</th>
                    <th className="text-right px-4 h-10 font-medium">Spent</th>
                    <th className="text-right px-4 h-10 font-medium">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {(customers ?? []).map((c: any) => (
                    <tr key={c.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 font-medium">{c.name ?? "—"}</td>
                      <td className="px-4 py-3 text-muted">{c.phone ?? "—"}</td>
                      <td className="px-4 py-3 text-right">{c.total_visits}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(c.total_spent_minor)}</td>
                      <td className="px-4 py-3 text-right">{c.loyalty_points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <form action={upsertCustomer} className="card p-4 space-y-3 h-fit">
            <h3 className="font-semibold text-sm">Quick-add customer</h3>
            <div className="space-y-1">
              <label className="label" htmlFor="name">Name</label>
              <input id="name" name="name" className="input" required />
            </div>
            <div className="space-y-1">
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" name="phone" className="input" />
            </div>
            <div className="space-y-1">
              <label className="label" htmlFor="email">Email</label>
              <input id="email" name="email" type="email" className="input" />
            </div>
            <button className="btn btn-primary w-full">Save</button>
          </form>
        </div>
      </main>
    </>
  );
}
