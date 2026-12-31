"use client";

import { useMemo, useState, useTransition } from "react";
import { Plus, Send, Trash2, PackageOpen } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { createPurchaseOrder, receiveGoods } from "./actions";
import { cn } from "@/lib/cn";

type Supplier = { id: string; name: string };
type InventoryItem = { id: string; name: string; unit: string; unit_cost_minor: number };
type Po = {
  id: string;
  po_number: string;
  status: string;
  suppliers: { name: string } | null;
  purchase_order_items: Array<{
    id: string;
    inventory_item_id: string;
    quantity: number;
    received_qty: number;
    unit: string;
    inventory_items: { name: string } | null;
  }>;
};

type PoDraftLine = { inventory_item_id: string; quantity: string; unit: string; unit_price: string };
type GrnDraftLine = { po_item_id: string | null; inventory_item_id: string; quantity: string; unit_cost: string; batch_number: string; expires_on: string };

export function ProcurementClient({
  suppliers,
  inventory,
  pos,
}: {
  suppliers: Supplier[];
  inventory: InventoryItem[];
  pos: Po[];
}) {
  const [tab, setTab] = useState<"po" | "grn">("po");
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">Procurement</h2>
        <div className="inline-flex p-1 bg-subtle rounded-lg">
          <button
            onClick={() => setTab("po")}
            className={cn("h-8 px-3 rounded-md text-sm", tab === "po" ? "bg-surface shadow-sm font-medium" : "text-muted")}
          >
            New PO
          </button>
          <button
            onClick={() => setTab("grn")}
            className={cn("h-8 px-3 rounded-md text-sm", tab === "grn" ? "bg-surface shadow-sm font-medium" : "text-muted")}
          >
            Receive goods
          </button>
        </div>
      </div>
      {tab === "po" ? (
        <NewPo suppliers={suppliers} inventory={inventory} />
      ) : (
        <NewGrn suppliers={suppliers} inventory={inventory} pos={pos} />
      )}
    </section>
  );
}

function NewPo({ suppliers, inventory }: { suppliers: Supplier[]; inventory: InventoryItem[] }) {
  const [supplier, setSupplier] = useState<string>(suppliers[0]?.id ?? "");
  const [expected, setExpected] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<PoDraftLine[]>([]);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function addLine() {
    const first = inventory[0];
    if (!first) return;
    setLines((ls) => [...ls, { inventory_item_id: first.id, quantity: "1", unit: first.unit, unit_price: "0" }]);
  }

  const total = useMemo(() => {
    return lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unit_price || 0), 0);
  }, [lines]);

  function submit() {
    setErr(null);
    setDone(null);
    start(async () => {
      const r = await createPurchaseOrder({
        supplier_id: supplier,
        expected_on: expected || null,
        notes: notes || null,
        lines: lines.map((l) => ({
          inventory_item_id: l.inventory_item_id,
          quantity: Number(l.quantity),
          unit: l.unit,
          unit_price: Number(l.unit_price),
        })),
      });
      if (!r.ok) setErr(r.error);
      else {
        setDone("Purchase order created.");
        setLines([]);
      }
    });
  }

  return (
    <div className="card p-5 space-y-4">
      <div className="grid md:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="label">Supplier</label>
          <select value={supplier} onChange={(e) => setSupplier(e.target.value)} className="input">
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="label">Expected on</label>
          <input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} className="input" />
        </div>
        <div className="space-y-1 md:col-span-1">
          <label className="label">Notes</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" />
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-subtle/50 border-b border-border text-muted text-left">
              <th className="px-3 h-9 font-medium">Item</th>
              <th className="px-3 h-9 font-medium">Qty</th>
              <th className="px-3 h-9 font-medium">Unit</th>
              <th className="px-3 h-9 font-medium">Unit price ₹</th>
              <th className="px-3 h-9 font-medium text-right">Line total</th>
              <th className="px-3 h-9"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const lt = Number(l.quantity || 0) * Number(l.unit_price || 0);
              return (
                <tr key={i} className="border-b border-border last:border-b-0">
                  <td className="px-3 py-2">
                    <select
                      value={l.inventory_item_id}
                      onChange={(e) => {
                        const inv = inventory.find((x) => x.id === e.target.value)!;
                        setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, inventory_item_id: inv.id, unit: inv.unit } : ll));
                      }}
                      className="input h-9"
                    >
                      {inventory.map((inv) => <option key={inv.id} value={inv.id}>{inv.name}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number" step="0.001" value={l.quantity}
                      onChange={(e) => setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, quantity: e.target.value } : ll))}
                      className="input h-9 w-24 text-right"
                    />
                  </td>
                  <td className="px-3 py-2 text-muted">{l.unit}</td>
                  <td className="px-3 py-2">
                    <input
                      type="number" step="0.01" value={l.unit_price}
                      onChange={(e) => setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, unit_price: e.target.value } : ll))}
                      className="input h-9 w-28 text-right"
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-medium">{formatMoney(Math.round(lt * 100))}</td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="btn h-8 w-8 px-0" aria-label="Remove">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td colSpan={6} className="px-3 py-2">
                <button type="button" onClick={addLine} className="btn h-8 px-3 text-xs">
                  <Plus className="h-3 w-3" /> Add line
                </button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t border-border">
              <td colSpan={4} className="px-3 py-3 text-right text-muted">Total</td>
              <td className="px-3 py-3 text-right font-semibold">{formatMoney(Math.round(total * 100))}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {err && <div className="text-sm text-danger">{err}</div>}
      {done && <div className="text-sm text-success">{done}</div>}

      <div className="flex justify-end">
        <button disabled={pending || !supplier || lines.length === 0} onClick={submit} className="btn btn-primary">
          <Send className="h-4 w-4" /> Create purchase order
        </button>
      </div>
    </div>
  );
}

function NewGrn({ suppliers, inventory, pos }: { suppliers: Supplier[]; inventory: InventoryItem[]; pos: Po[] }) {
  const [poId, setPoId] = useState<string>("");
  const selectedPo = pos.find((p) => p.id === poId);
  const [supplier, setSupplier] = useState<string>(suppliers[0]?.id ?? "");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<GrnDraftLine[]>([]);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function loadFromPo(id: string) {
    setPoId(id);
    const p = pos.find((x) => x.id === id);
    if (!p) {
      setLines([]);
      return;
    }
    // supplier not carried on this projection; keep current
    setLines(
      p.purchase_order_items
        .filter((l) => Number(l.quantity) - Number(l.received_qty) > 0)
        .map((l) => ({
          po_item_id: l.id,
          inventory_item_id: l.inventory_item_id,
          quantity: String(Number(l.quantity) - Number(l.received_qty)),
          unit_cost: "0",
          batch_number: "",
          expires_on: "",
        }))
    );
  }

  function addLine() {
    const first = inventory[0];
    if (!first) return;
    setLines((ls) => [...ls, { po_item_id: null, inventory_item_id: first.id, quantity: "1", unit_cost: "0", batch_number: "", expires_on: "" }]);
  }

  function submit() {
    setErr(null);
    setDone(null);
    start(async () => {
      const r = await receiveGoods({
        purchase_order_id: poId || null,
        supplier_id: supplier,
        notes: notes || null,
        lines: lines.map((l) => ({
          po_item_id: l.po_item_id,
          inventory_item_id: l.inventory_item_id,
          quantity: Number(l.quantity),
          unit_cost: Number(l.unit_cost),
          batch_number: l.batch_number || null,
          expires_on: l.expires_on || null,
        })),
      });
      if (!r.ok) setErr(r.error);
      else {
        setDone("Goods received. Stock updated.");
        setLines([]);
      }
    });
  }

  const total = lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unit_cost || 0), 0);

  return (
    <div className="card p-5 space-y-4">
      <div className="grid md:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="label">From PO (optional)</label>
          <select value={poId} onChange={(e) => loadFromPo(e.target.value)} className="input">
            <option value="">Direct receipt (no PO)</option>
            {pos.filter((p) => p.status !== "received" && p.status !== "cancelled").map((p) => (
              <option key={p.id} value={p.id}>{p.po_number} — {p.suppliers?.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="label">Supplier</label>
          <select value={supplier} onChange={(e) => setSupplier(e.target.value)} className="input">
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="label">Notes</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" />
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-subtle/50 border-b border-border text-muted text-left">
              <th className="px-3 h-9 font-medium">Item</th>
              <th className="px-3 h-9 font-medium">Qty</th>
              <th className="px-3 h-9 font-medium">Unit cost ₹</th>
              <th className="px-3 h-9 font-medium">Batch #</th>
              <th className="px-3 h-9 font-medium">Expiry</th>
              <th className="px-3 h-9 font-medium text-right">Line total</th>
              <th className="px-3 h-9"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const lt = Number(l.quantity || 0) * Number(l.unit_cost || 0);
              return (
                <tr key={i} className="border-b border-border last:border-b-0">
                  <td className="px-3 py-2">
                    <select
                      value={l.inventory_item_id}
                      disabled={!!l.po_item_id}
                      onChange={(e) => setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, inventory_item_id: e.target.value } : ll))}
                      className="input h-9"
                    >
                      {inventory.map((inv) => <option key={inv.id} value={inv.id}>{inv.name}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number" step="0.001" value={l.quantity}
                      onChange={(e) => setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, quantity: e.target.value } : ll))}
                      className="input h-9 w-24 text-right"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number" step="0.01" value={l.unit_cost}
                      onChange={(e) => setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, unit_cost: e.target.value } : ll))}
                      className="input h-9 w-28 text-right"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      value={l.batch_number}
                      onChange={(e) => setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, batch_number: e.target.value } : ll))}
                      className="input h-9 w-32"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="date" value={l.expires_on}
                      onChange={(e) => setLines((ls) => ls.map((ll, j) => j === i ? { ...ll, expires_on: e.target.value } : ll))}
                      className="input h-9 w-36"
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-medium">{formatMoney(Math.round(lt * 100))}</td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="btn h-8 w-8 px-0" aria-label="Remove">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {!selectedPo && (
              <tr>
                <td colSpan={7} className="px-3 py-2">
                  <button type="button" onClick={addLine} className="btn h-8 px-3 text-xs">
                    <Plus className="h-3 w-3" /> Add line
                  </button>
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t border-border">
              <td colSpan={5} className="px-3 py-3 text-right text-muted">Total</td>
              <td className="px-3 py-3 text-right font-semibold">{formatMoney(Math.round(total * 100))}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {err && <div className="text-sm text-danger">{err}</div>}
      {done && <div className="text-sm text-success">{done}</div>}

      <div className="flex justify-end">
        <button disabled={pending || !supplier || lines.length === 0} onClick={submit} className="btn btn-primary">
          <PackageOpen className="h-4 w-4" /> Receive goods
        </button>
      </div>
    </div>
  );
}
