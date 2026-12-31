"use client";

import { useMemo, useState, useTransition } from "react";
import { Minus, Plus, Search, Send, Trash2, X } from "lucide-react";
import { formatMoney, toMinor } from "@/lib/money";
import { cn } from "@/lib/cn";
import { createPosOrder } from "./actions";
import { useRouter } from "next/navigation";

// ---------- data types ----------
type Category = { id: string; name: string };
type Item = {
  id: string;
  organization_id: string;
  category_id: string | null;
  station_id: string | null;
  name: string;
  description: string | null;
  price_minor: number;
  tax_percent: number;
  packaging_cost_minor: number;
  is_available: boolean;
  image_url: string | null;
};
type Variant = { id: string; menu_item_id: string; name: string; price_delta_minor: number; is_default: boolean };
type Addon = { id: string; name: string; price_minor: number };
type ItemAddon = { menu_item_id: string; addon_id: string };
type TableRow = { id: string; name: string; branch_id: string; status: string };
type Branch = { id: string; name: string };

type CartLine = {
  key: string;
  menu_item_id: string;
  variant_id: string | null;
  variant_name: string | null;
  name: string;
  unit_price_minor: number;
  tax_percent: number;
  station_id: string | null;
  packaging_cost_minor: number;
  quantity: number;
  note: string;
  addons: { addon_id: string; name: string; price_minor: number; quantity: number }[];
};

export function PosClient({
  categories,
  items,
  variants,
  addons,
  itemAddons,
  tables,
  branches,
  defaultBranchId,
}: {
  categories: Category[];
  items: Item[];
  variants: Variant[];
  addons: Addon[];
  itemAddons: ItemAddon[];
  tables: TableRow[];
  branches: Branch[];
  defaultBranchId: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway" | "pickup" | "delivery">("dine_in");
  const [tableId, setTableId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [discount, setDiscount] = useState<string>("0");
  const [notes, setNotes] = useState("");
  const [configuring, setConfiguring] = useState<Item | null>(null);
  const [draftVariantId, setDraftVariantId] = useState<string | null>(null);
  const [draftQty, setDraftQty] = useState(1);
  const [draftNote, setDraftNote] = useState("");
  const [draftAddons, setDraftAddons] = useState<Record<string, number>>({});
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const branchTables = tables.filter((t) => t.branch_id === branchId);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (!i.is_available) return false;
      if (activeCat && i.category_id !== activeCat) return false;
      if (q && !i.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, search, activeCat]);

  const variantsForItem = (id: string) => variants.filter((v) => v.menu_item_id === id);
  const addonsForItem = (id: string) => {
    const allowed = new Set(itemAddons.filter((r) => r.menu_item_id === id).map((r) => r.addon_id));
    return addons.filter((a) => allowed.has(a.id));
  };

  function beginConfigure(it: Item) {
    const vs = variantsForItem(it.id);
    const def = vs.find((v) => v.is_default) ?? vs[0] ?? null;
    setConfiguring(it);
    setDraftVariantId(def?.id ?? null);
    setDraftQty(1);
    setDraftNote("");
    setDraftAddons({});
  }

  function confirmAdd() {
    if (!configuring) return;
    const vs = variantsForItem(configuring.id);
    const variant = vs.find((v) => v.id === draftVariantId) ?? null;
    const unitPrice = configuring.price_minor + (variant?.price_delta_minor ?? 0);
    const line: CartLine = {
      key: `${configuring.id}-${variant?.id ?? "base"}-${Date.now()}`,
      menu_item_id: configuring.id,
      variant_id: variant?.id ?? null,
      variant_name: variant?.name ?? null,
      name: configuring.name,
      unit_price_minor: unitPrice,
      tax_percent: Number(configuring.tax_percent),
      station_id: configuring.station_id,
      packaging_cost_minor: configuring.packaging_cost_minor,
      quantity: draftQty,
      note: draftNote,
      addons: Object.entries(draftAddons)
        .filter(([, q]) => q > 0)
        .map(([addonId, q]) => {
          const a = addons.find((x) => x.id === addonId)!;
          return { addon_id: a.id, name: a.name, price_minor: a.price_minor, quantity: q };
        }),
    };
    setCart((c) => [...c, line]);
    setConfiguring(null);
  }

  function updateQty(key: string, delta: number) {
    setCart((c) =>
      c
        .map((l) => (l.key === key ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );
  }

  function removeLine(key: string) {
    setCart((c) => c.filter((l) => l.key !== key));
  }

  // Totals
  const subtotalMinor = cart.reduce((s, l) => {
    const addonTotal = l.addons.reduce((x, a) => x + a.price_minor * a.quantity, 0);
    return s + (l.unit_price_minor + addonTotal) * l.quantity;
  }, 0);
  const taxMinor = cart.reduce((s, l) => {
    const addonTotal = l.addons.reduce((x, a) => x + a.price_minor * a.quantity, 0);
    const lineSub = (l.unit_price_minor + addonTotal) * l.quantity;
    return s + Math.round((lineSub * l.tax_percent) / 100);
  }, 0);
  const discountMinor = Math.max(0, Math.min(toMinor(discount), subtotalMinor));
  const totalMinor = subtotalMinor + taxMinor - discountMinor;

  function submit(sendToKitchen: boolean) {
    setError(null);
    startTransition(async () => {
      const r = await createPosOrder({
        branch_id: branchId,
        order_type: orderType,
        table_id: orderType === "dine_in" ? tableId : null,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        notes: notes || null,
        discount_minor: discountMinor,
        send_to_kitchen: sendToKitchen,
        lines: cart.map((l) => ({
          menu_item_id: l.menu_item_id,
          variant_id: l.variant_id,
          variant_name: l.variant_name,
          name: l.name,
          unit_price_minor: l.unit_price_minor,
          tax_percent: l.tax_percent,
          station_id: l.station_id,
          packaging_cost_minor: l.packaging_cost_minor,
          quantity: l.quantity,
          note: l.note,
          addons: l.addons,
        })),
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.push(`/staff/orders/${r.orderId}`);
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] min-h-[calc(100vh-4rem)]">
      {/* LEFT: menu */}
      <div className="p-6 border-r border-border overflow-y-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search menu…"
              className="input pl-9"
            />
          </div>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="input w-40"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          <button
            onClick={() => setActiveCat(null)}
            className={cn("btn h-8 px-3 text-xs", !activeCat && "btn-primary")}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={cn("btn h-8 px-3 text-xs", activeCat === c.id && "btn-primary")}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredItems.map((it) => (
            <button
              key={it.id}
              onClick={() => beginConfigure(it)}
              className="text-left card p-4 hover:border-brand/50 hover:shadow-sm transition"
            >
              <div className="h-20 rounded-lg bg-subtle mb-3 overflow-hidden grid place-items-center">
                {it.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.image_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xl">☕</span>
                )}
              </div>
              <div className="font-medium text-sm">{it.name}</div>
              <div className="text-xs text-muted mt-0.5">{formatMoney(it.price_minor)}</div>
            </button>
          ))}
          {filteredItems.length === 0 && (
            <div className="col-span-full text-sm text-muted py-16 text-center">
              No items match. Try another search or category.
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: cart */}
      <aside className="bg-surface flex flex-col h-[calc(100vh-4rem)] sticky top-16">
        <div className="p-4 border-b border-border space-y-3">
          <div className="grid grid-cols-4 gap-1 bg-subtle rounded-lg p-1 text-xs">
            {(["dine_in", "takeaway", "pickup", "delivery"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setOrderType(t)}
                className={cn(
                  "h-8 rounded-md font-medium capitalize",
                  orderType === t ? "bg-surface shadow-sm" : "text-muted"
                )}
              >
                {t.replace("_", " ")}
              </button>
            ))}
          </div>
          {orderType === "dine_in" && (
            <select
              value={tableId ?? ""}
              onChange={(e) => setTableId(e.target.value || null)}
              className="input"
            >
              <option value="">Select a table</option>
              {branchTables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.status}
                </option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Customer name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="input"
            />
            <input
              placeholder="Phone"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="input"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="text-sm text-muted text-center py-16">
              Tap items on the left to add them to the cart.
            </div>
          ) : (
            cart.map((l) => {
              const addonSum = l.addons.reduce((s, a) => s + a.price_minor * a.quantity, 0);
              const lineTotal = (l.unit_price_minor + addonSum) * l.quantity;
              return (
                <div key={l.key} className="card p-3">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{l.name}</div>
                      {l.variant_name && <div className="text-xs text-muted">{l.variant_name}</div>}
                      {l.addons.length > 0 && (
                        <ul className="text-xs text-muted mt-1 space-y-0.5">
                          {l.addons.map((a) => (
                            <li key={a.addon_id}>
                              + {a.name} × {a.quantity}
                            </li>
                          ))}
                        </ul>
                      )}
                      {l.note && <div className="text-xs italic text-muted mt-1">"{l.note}"</div>}
                    </div>
                    <button
                      onClick={() => removeLine(l.key)}
                      className="text-muted hover:text-danger p-1"
                      aria-label="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-border rounded-lg overflow-hidden">
                      <button
                        onClick={() => updateQty(l.key, -1)}
                        className="h-8 w-8 grid place-items-center hover:bg-subtle"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-medium">{l.quantity}</span>
                      <button
                        onClick={() => updateQty(l.key, 1)}
                        className="h-8 w-8 grid place-items-center hover:bg-subtle"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="text-sm font-semibold">{formatMoney(lineTotal)}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-border p-4 space-y-3">
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Subtotal</span>
            <span>{formatMoney(subtotalMinor)}</span>
          </div>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Tax</span>
            <span>{formatMoney(taxMinor)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-sm">
            <label className="text-muted" htmlFor="disc">Discount ₹</label>
            <input
              id="disc"
              type="number"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="input h-8 w-28 text-right"
            />
          </div>
          <div className="flex items-center justify-between text-base font-semibold border-t border-border pt-3">
            <span>Total</span>
            <span>{formatMoney(totalMinor)}</span>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input h-16 py-2"
            placeholder="Order notes (optional)"
          />
          {error && <div className="text-sm text-danger">{error}</div>}
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={pending || cart.length === 0}
              onClick={() => submit(false)}
              className="btn"
            >
              Save draft
            </button>
            <button
              disabled={pending || cart.length === 0}
              onClick={() => submit(true)}
              className="btn btn-primary"
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </div>
        </div>
      </aside>

      {/* CONFIG DIALOG */}
      {configuring && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={() => setConfiguring(null)}>
          <div className="bg-surface border border-border rounded-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div>
                <div className="font-semibold">{configuring.name}</div>
                {configuring.description && (
                  <div className="text-xs text-muted">{configuring.description}</div>
                )}
              </div>
              <button className="btn h-8 w-8 px-0" onClick={() => setConfiguring(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">
              {variantsForItem(configuring.id).length > 0 && (
                <div>
                  <div className="label mb-2">Size / variant</div>
                  <div className="grid grid-cols-2 gap-2">
                    {variantsForItem(configuring.id).map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setDraftVariantId(v.id)}
                        className={cn(
                          "border border-border rounded-lg p-3 text-left",
                          draftVariantId === v.id && "border-brand bg-brand/5"
                        )}
                      >
                        <div className="font-medium text-sm">{v.name}</div>
                        <div className="text-xs text-muted">
                          {v.price_delta_minor >= 0 ? "+" : ""}
                          {formatMoney(v.price_delta_minor)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {addonsForItem(configuring.id).length > 0 && (
                <div>
                  <div className="label mb-2">Add-ons</div>
                  <div className="space-y-2">
                    {addonsForItem(configuring.id).map((a) => {
                      const q = draftAddons[a.id] ?? 0;
                      return (
                        <div key={a.id} className="flex items-center justify-between border border-border rounded-lg px-3 py-2">
                          <div>
                            <div className="text-sm font-medium">{a.name}</div>
                            <div className="text-xs text-muted">{formatMoney(a.price_minor)}</div>
                          </div>
                          <div className="inline-flex items-center border border-border rounded-lg">
                            <button
                              onClick={() => setDraftAddons((d) => ({ ...d, [a.id]: Math.max(0, (d[a.id] ?? 0) - 1) }))}
                              className="h-7 w-7 grid place-items-center"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center text-sm">{q}</span>
                            <button
                              onClick={() => setDraftAddons((d) => ({ ...d, [a.id]: (d[a.id] ?? 0) + 1 }))}
                              className="h-7 w-7 grid place-items-center"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="label mb-2">Quantity</div>
                <div className="inline-flex items-center border border-border rounded-lg">
                  <button onClick={() => setDraftQty((q) => Math.max(1, q - 1))} className="h-9 w-9 grid place-items-center">
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center font-medium">{draftQty}</span>
                  <button onClick={() => setDraftQty((q) => q + 1)} className="h-9 w-9 grid place-items-center">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <div className="label">Special instruction</div>
                <input
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="No sugar, extra hot…"
                  className="input"
                />
              </div>
            </div>
            <div className="p-4 border-t border-border flex justify-end gap-2">
              <button className="btn" onClick={() => setConfiguring(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={confirmAdd}>
                <Plus className="h-4 w-4" /> Add to cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
