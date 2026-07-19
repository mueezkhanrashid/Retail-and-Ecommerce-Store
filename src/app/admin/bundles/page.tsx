"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { useSession } from "next-auth/react";
import { Boxes, Plus, Pencil, Trash2, X, Tag, Package } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassTextarea, GlassSelect } from "@/components/glass/glass-input";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { hasPermission } from "@/lib/permissions";
import { formatMoney } from "@/lib/utils";

interface ItemForm { productId: string; quantity: number }
interface BundleForm {
  id?: string; name?: string; description?: string; imageUrl?: string;
  price?: number; status?: string; isFeatured?: boolean; items: ItemForm[];
}

export default function BundlesPage() {
  const { data, isLoading } = useSWR("/api/bundles");
  const bundles = data?.data ?? [];
  const { data: prodData } = useSWR("/api/products?take=500");
  const products: any[] = prodData?.data ?? [];

  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const canCreate = hasPermission(perms, "bundles.create");
  const canUpdate = hasPermission(perms, "bundles.update");
  const canDelete = hasPermission(perms, "bundles.delete");

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<BundleForm>({ items: [] });
  const [saving, setSaving] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<any>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [pickId, setPickId] = React.useState("");
  const editing = !!form.id;

  const prodById = React.useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  function openNew() { setForm({ items: [], price: 0, status: "ACTIVE", isFeatured: false }); setPickId(""); setOpen(true); }
  function openEdit(b: any) {
    setForm({
      id: b.id, name: b.name, description: b.description ?? "", imageUrl: b.imageUrl ?? "",
      price: b.price, status: b.status, isFeatured: b.isFeatured,
      items: b.items.map((it: any) => ({ productId: it.productId, quantity: it.quantity })),
    });
    setPickId("");
    setOpen(true);
  }

  function addItem() {
    if (!pickId) return;
    if (form.items.some((i) => i.productId === pickId)) { toast.error("Already in bundle"); return; }
    setForm((f) => ({ ...f, items: [...f.items, { productId: pickId, quantity: 1 }] }));
    setPickId("");
  }
  function removeItem(id: string) { setForm((f) => ({ ...f, items: f.items.filter((i) => i.productId !== id) })); }
  function setItemQty(id: string, q: number) { setForm((f) => ({ ...f, items: f.items.map((i) => i.productId === id ? { ...i, quantity: Math.max(1, q) } : i) })); }

  const listTotal = form.items.reduce((s, it) => s + (Number(prodById.get(it.productId)?.sellingPrice) || 0) * it.quantity, 0);
  const effPrice = (form.price ?? 0) > 0 ? (form.price as number) : listTotal;
  const savings = Math.max(0, listTotal - effPrice);

  async function save() {
    if (!form.name || form.name.trim().length < 2) { toast.error("Enter a bundle name"); return; }
    if (form.items.length < 2) { toast.error("A bundle needs at least 2 products"); return; }
    setSaving(true);
    const payload = {
      name: form.name, description: form.description || "", imageUrl: form.imageUrl || "",
      price: form.price ?? 0, status: form.status ?? "ACTIVE", isFeatured: !!form.isFeatured,
      items: form.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    };
    const res = editing
      ? await apiPost(`/api/bundles/${form.id}`, payload, "PATCH")
      : await apiPost("/api/bundles", payload);
    setSaving(false);
    if (res) { toast.success(editing ? "Bundle updated" : "Bundle created"); setOpen(false); mutate("/api/bundles"); }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    const res = await apiPost(`/api/bundles/${toDelete.id}`, {}, "DELETE");
    setDeleting(false);
    if (res) { toast.success("Bundle deleted"); setToDelete(null); mutate("/api/bundles"); }
  }

  const availableProducts = products.filter((p) => !form.items.some((i) => i.productId === p.id));

  return (
    <div>
      <PageHeader
        title="Bundles"
        description="Curated product bundles & upsells shown on the storefront to boost average order value."
        action={canCreate && <GlassButton onClick={openNew}><Plus className="size-4" /> New Bundle</GlassButton>}
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : bundles.length === 0 ? (
        <GlassCard className="p-8">
          <EmptyState icon={<Boxes />} title="No bundles yet" description="Create your first bundle to cross-sell complementary products at a discount."
            action={canCreate && <GlassButton onClick={openNew}><Plus className="size-4" /> New Bundle</GlassButton>} />
        </GlassCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {bundles.map((b: any) => {
            const lt = b.items.reduce((s: number, it: any) => s + Number(it.product?.sellingPrice ?? 0) * it.quantity, 0);
            const price = b.price > 0 ? b.price : lt;
            const sv = Math.max(0, lt - price);
            const pct = lt > 0 ? Math.round((sv / lt) * 100) : 0;
            return (
              <GlassCard key={b.id} className="flex flex-col p-5">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{b.name}</h3>
                  <div className="flex shrink-0 gap-1">
                    <Badge variant={b.status === "ACTIVE" ? "success" : b.status === "DRAFT" ? "warning" : "muted"}>{b.status}</Badge>
                    {b.isFeatured && <Badge variant="secondary">Featured</Badge>}
                  </div>
                </div>
                {b.description && <p className="mb-3 text-xs text-muted-foreground line-clamp-2">{b.description}</p>}
                <ul className="mb-3 space-y-1 text-sm">
                  {b.items.map((it: any) => (
                    <li key={it.id} className="flex items-center gap-2 text-muted-foreground">
                      <Package className="size-3.5 shrink-0" /> <span className="truncate">{it.product?.name}</span> <span className="text-xs">× {it.quantity}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center gap-2">
                  <span className="text-lg font-bold text-primary tabular-nums">{formatMoney(price)}</span>
                  {sv > 0 && <span className="text-xs text-muted-foreground line-through">{formatMoney(lt)}</span>}
                  {sv > 0 && <Badge variant="success"><Tag className="mr-1 size-3" />-{pct}%</Badge>}
                </div>
                {(canUpdate || canDelete) && (
                  <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
                    {canUpdate && <GlassButton size="sm" variant="ghost" onClick={() => openEdit(b)}><Pencil className="size-3.5" /> Edit</GlassButton>}
                    {canDelete && <GlassButton size="sm" variant="ghost" className="text-destructive" onClick={() => setToDelete(b)}><Trash2 className="size-3.5" /> Delete</GlassButton>}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Create / edit modal */}
      <GlassModal open={open} onOpenChange={setOpen} title={editing ? "Edit Bundle" : "New Bundle"}>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Name</label>
            <GlassInput value={form.name ?? ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Home Office Starter Kit" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Description</label>
            <GlassTextarea rows={2} value={form.description ?? ""} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Products (min 2)</label>
            <div className="flex gap-2">
              <GlassSelect value={pickId} onChange={(e) => setPickId(e.target.value)} className="flex-1">
                <option value="">— Add a product —</option>
                {availableProducts.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {formatMoney(Number(p.sellingPrice))}</option>
                ))}
              </GlassSelect>
              <GlassButton type="button" variant="secondary" onClick={addItem} disabled={!pickId}><Plus className="size-4" /></GlassButton>
            </div>
            <div className="mt-2 space-y-2">
              {form.items.map((it) => {
                const p = prodById.get(it.productId);
                return (
                  <div key={it.productId} className="flex items-center gap-2 rounded-lg glass-1 p-2">
                    <span className="min-w-0 flex-1 truncate text-sm">{p?.name ?? it.productId}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{formatMoney(Number(p?.sellingPrice) || 0)}</span>
                    <input type="number" min={1} value={it.quantity} onChange={(e) => setItemQty(it.productId, parseInt(e.target.value || "1", 10))}
                      className="glass-input-surface h-8 w-14 rounded-lg px-2 text-center text-sm outline-none" />
                    <button type="button" onClick={() => removeItem(it.productId)} aria-label="Remove" className="press text-muted-foreground hover:text-destructive"><X className="size-4" /></button>
                  </div>
                );
              })}
              {form.items.length === 0 && <p className="text-xs text-muted-foreground">No products added yet.</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Bundle price (paisa, 0 = list total)</label>
              <GlassInput type="number" min={0} value={form.price ?? 0} onChange={(e) => setForm((f) => ({ ...f, price: parseInt(e.target.value || "0", 10) }))} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Status</label>
              <GlassSelect value={form.status ?? "ACTIVE"} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                <option value="ACTIVE">Active</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </GlassSelect>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.isFeatured} onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))} className="size-4 accent-primary" />
            Feature this bundle
          </label>

          {form.items.length >= 2 && (
            <div className="rounded-lg glass-1 p-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">List total</span><span className="tabular-nums">{formatMoney(listTotal)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Bundle price</span><span className="font-semibold tabular-nums">{formatMoney(effPrice)}</span></div>
              <div className="flex justify-between text-success"><span>Customer saves</span><span className="tabular-nums">{formatMoney(savings)}</span></div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton>
            <GlassButton onClick={save} loading={saving}>{editing ? "Save changes" : "Create bundle"}</GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* Delete confirm */}
      <GlassModal open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)} title="Delete bundle?">
        <p className="text-sm text-muted-foreground">This will permanently remove the bundle “{toDelete?.name}”. Products are not affected.</p>
        <div className="mt-4 flex justify-end gap-2">
          <GlassButton variant="ghost" onClick={() => setToDelete(null)}>Cancel</GlassButton>
          <GlassButton variant="destructive" onClick={confirmDelete} loading={deleting}>Delete</GlassButton>
        </div>
      </GlassModal>
    </div>
  );
}
