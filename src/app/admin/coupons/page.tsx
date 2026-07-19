"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { useSession } from "next-auth/react";
import { Ticket, Plus, Pencil, Trash2, Percent, Tag, Truck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect, GlassTextarea } from "@/components/glass/glass-input";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { hasPermission } from "@/lib/permissions";
import { formatMoney, formatDate } from "@/lib/utils";

interface CForm {
  id?: string; code?: string; description?: string; type?: string; value?: number;
  minSubtotal?: number; maxDiscount?: number; usageLimit?: number; perCustomerLimit?: number;
  startsAt?: string; expiresAt?: string; isActive?: boolean;
}

const typeIcon: Record<string, any> = { PERCENT: Percent, FIXED: Tag, FREE_SHIPPING: Truck };

// paisa <-> rupees helpers for the money inputs
const toRs = (paisa?: number) => (paisa ? paisa / 100 : 0);
const toPaisa = (rs?: number) => Math.round((rs || 0) * 100);
const toLocalDT = (iso?: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");

export default function CouponsPage() {
  const { data, isLoading } = useSWR("/api/coupons");
  const coupons = data?.data ?? [];

  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const canCreate = hasPermission(perms, "coupons.create");
  const canUpdate = hasPermission(perms, "coupons.update");
  const canDelete = hasPermission(perms, "coupons.delete");

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<CForm>({ type: "PERCENT", isActive: true });
  const [saving, setSaving] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<any>(null);
  const [deleting, setDeleting] = React.useState(false);
  const editing = !!form.id;

  function openNew() { setForm({ type: "PERCENT", isActive: true, value: 10 }); setOpen(true); }
  function openEdit(c: any) {
    setForm({
      id: c.id, code: c.code, description: c.description ?? "", type: c.type, value: c.value,
      minSubtotal: toRs(c.minSubtotal), maxDiscount: toRs(c.maxDiscount),
      usageLimit: c.usageLimit, perCustomerLimit: c.perCustomerLimit,
      startsAt: toLocalDT(c.startsAt), expiresAt: toLocalDT(c.expiresAt), isActive: c.isActive,
    });
    setOpen(true);
  }

  async function save() {
    if (!editing && (!form.code || form.code.trim().length < 2)) { toast.error("Enter a coupon code"); return; }
    setSaving(true);
    const payload: any = {
      description: form.description || "",
      type: form.type ?? "PERCENT",
      value: Number(form.value) || 0,
      minSubtotal: toPaisa(form.minSubtotal),
      maxDiscount: toPaisa(form.maxDiscount),
      usageLimit: Number(form.usageLimit) || 0,
      perCustomerLimit: Number(form.perCustomerLimit) || 0,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : "",
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : "",
      isActive: !!form.isActive,
    };
    if (!editing) payload.code = form.code;
    const res = editing
      ? await apiPost(`/api/coupons/${form.id}`, payload, "PATCH")
      : await apiPost("/api/coupons", payload);
    setSaving(false);
    if (res) { toast.success(editing ? "Coupon updated" : "Coupon created"); setOpen(false); mutate("/api/coupons"); }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    const res = await apiPost(`/api/coupons/${toDelete.id}`, {}, "DELETE");
    setDeleting(false);
    if (res) { toast.success("Coupon deleted"); setToDelete(null); mutate("/api/coupons"); }
  }

  function describe(c: any) {
    if (c.type === "PERCENT") return `${c.value}% off`;
    if (c.type === "FIXED") return `${formatMoney(c.value)} off`;
    return "Free shipping";
  }
  function isExpired(c: any) { return c.expiresAt && new Date(c.expiresAt) < new Date(); }

  const activeCount = coupons.filter((c: any) => c.isActive && !isExpired(c)).length;
  const totalRedemptions = coupons.reduce((s: number, c: any) => s + (c.usedCount ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Coupons"
        icon={<Ticket />}
        description="Discount & promo codes applied at checkout — percent, fixed amount or free shipping, with limits and expiry."
        stats={[
          { label: "Coupons", value: coupons.length, icon: <Ticket /> },
          { label: "Active", value: activeCount, tone: "success", icon: <Percent /> },
          { label: "Redemptions", value: totalRedemptions, tone: "primary", icon: <Tag /> },
        ]}
        action={canCreate && <GlassButton onClick={openNew}><Plus className="size-4" /> New Coupon</GlassButton>}
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44" />)}</div>
      ) : coupons.length === 0 ? (
        <GlassCard className="p-8">
          <EmptyState icon={<Ticket />} title="No coupons yet" description="Create a promo code to run a sale or reward loyal customers."
            action={canCreate && <GlassButton onClick={openNew}><Plus className="size-4" /> New Coupon</GlassButton>} />
        </GlassCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {coupons.map((c: any) => {
            const Icon = typeIcon[c.type] ?? Tag;
            const expired = isExpired(c);
            return (
              <GlassCard key={c.id} className="flex flex-col p-5">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/15 text-primary"><Icon className="size-4.5" /></span>
                    <div>
                      <p className="font-mono font-bold tracking-wide">{c.code}</p>
                      <p className="text-xs text-muted-foreground">{describe(c)}</p>
                    </div>
                  </div>
                  <Badge variant={!c.isActive ? "muted" : expired ? "destructive" : "success"}>{!c.isActive ? "Inactive" : expired ? "Expired" : "Active"}</Badge>
                </div>
                {c.description && <p className="mb-2 text-xs text-muted-foreground line-clamp-2">{c.description}</p>}
                <div className="mt-auto space-y-1 text-xs text-muted-foreground">
                  {c.minSubtotal > 0 && <p>Min. spend: {formatMoney(c.minSubtotal)}</p>}
                  {c.type === "PERCENT" && c.maxDiscount > 0 && <p>Max. discount: {formatMoney(c.maxDiscount)}</p>}
                  <p>Used: {c.usedCount}{c.usageLimit > 0 ? ` / ${c.usageLimit}` : ""}{c.perCustomerLimit > 0 ? ` · ${c.perCustomerLimit}/customer` : ""}</p>
                  {c.expiresAt && <p>Expires: {formatDate(c.expiresAt)}</p>}
                </div>
                {(canUpdate || canDelete) && (
                  <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
                    {canUpdate && <GlassButton size="sm" variant="ghost" onClick={() => openEdit(c)}><Pencil className="size-3.5" /> Edit</GlassButton>}
                    {canDelete && <GlassButton size="sm" variant="ghost" className="text-destructive" onClick={() => setToDelete(c)}><Trash2 className="size-3.5" /> Delete</GlassButton>}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Create / edit modal */}
      <GlassModal open={open} onOpenChange={setOpen} title={editing ? "Edit Coupon" : "New Coupon"}>
        <div className="space-y-4">
          {!editing && (
            <div>
              <label className="mb-1.5 block text-sm font-medium">Code</label>
              <GlassInput value={form.code ?? ""} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="e.g. EID25" />
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium">Description</label>
            <GlassTextarea rows={2} value={form.description ?? ""} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Type</label>
              <GlassSelect value={form.type ?? "PERCENT"} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                <option value="PERCENT">Percent off</option>
                <option value="FIXED">Fixed amount off</option>
                <option value="FREE_SHIPPING">Free shipping</option>
              </GlassSelect>
            </div>
            {form.type === "PERCENT" && (
              <div>
                <label className="mb-1.5 block text-sm font-medium">Percent (%)</label>
                <GlassInput type="number" min={1} max={100} value={form.value ?? 0} onChange={(e) => setForm((f) => ({ ...f, value: parseInt(e.target.value || "0", 10) }))} />
              </div>
            )}
            {form.type === "FIXED" && (
              <div>
                <label className="mb-1.5 block text-sm font-medium">Amount (Rs)</label>
                <GlassInput type="number" min={0} value={form.value ? form.value / 100 : 0} onChange={(e) => setForm((f) => ({ ...f, value: Math.round(parseFloat(e.target.value || "0") * 100) }))} />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Min. spend (Rs)</label>
              <GlassInput type="number" min={0} value={form.minSubtotal ?? 0} onChange={(e) => setForm((f) => ({ ...f, minSubtotal: parseFloat(e.target.value || "0") }))} />
            </div>
            {form.type === "PERCENT" && (
              <div>
                <label className="mb-1.5 block text-sm font-medium">Max. discount (Rs, 0=none)</label>
                <GlassInput type="number" min={0} value={form.maxDiscount ?? 0} onChange={(e) => setForm((f) => ({ ...f, maxDiscount: parseFloat(e.target.value || "0") }))} />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Total usage limit (0=∞)</label>
              <GlassInput type="number" min={0} value={form.usageLimit ?? 0} onChange={(e) => setForm((f) => ({ ...f, usageLimit: parseInt(e.target.value || "0", 10) }))} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Per-customer limit (0=∞)</label>
              <GlassInput type="number" min={0} value={form.perCustomerLimit ?? 0} onChange={(e) => setForm((f) => ({ ...f, perCustomerLimit: parseInt(e.target.value || "0", 10) }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Starts (optional)</label>
              <input type="datetime-local" value={form.startsAt ?? ""} onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))} className="glass-input-surface h-10 w-full rounded-lg px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Expires (optional)</label>
              <input type="datetime-local" value={form.expiresAt ?? ""} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} className="glass-input-surface h-10 w-full rounded-lg px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="size-4 accent-primary" />
            Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton>
            <GlassButton onClick={save} loading={saving}>{editing ? "Save changes" : "Create coupon"}</GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* Delete confirm */}
      <GlassModal open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)} title="Delete coupon?">
        <p className="text-sm text-muted-foreground">This will permanently remove the coupon “{toDelete?.code}” and its redemption history.</p>
        <div className="mt-4 flex justify-end gap-2">
          <GlassButton variant="ghost" onClick={() => setToDelete(null)}>Cancel</GlassButton>
          <GlassButton variant="destructive" onClick={confirmDelete} loading={deleting}>Delete</GlassButton>
        </div>
      </GlassModal>
    </div>
  );
}
