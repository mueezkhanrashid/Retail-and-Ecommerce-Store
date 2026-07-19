"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { useSession } from "next-auth/react";
import { Award, Plus, Pencil, Trash2, Gift, Percent, Truck, Star } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect, GlassTextarea } from "@/components/glass/glass-input";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { hasPermission } from "@/lib/permissions";
import { formatMoney } from "@/lib/utils";

const typeIcon: Record<string, any> = { STORE_CREDIT: Gift, DISCOUNT_PERCENT: Percent, FREE_SHIPPING: Truck };

interface RForm {
  id?: string; name?: string; description?: string; pointsCost?: number;
  type?: string; value?: number; minTier?: string; isActive?: boolean;
}

export default function RewardsPage() {
  const { data, isLoading } = useSWR("/api/rewards");
  const rewards = data?.data ?? [];

  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const canCreate = hasPermission(perms, "rewards.create");
  const canUpdate = hasPermission(perms, "rewards.update");
  const canDelete = hasPermission(perms, "rewards.delete");

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<RForm>({ type: "STORE_CREDIT", minTier: "BRONZE", isActive: true });
  const [saving, setSaving] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<any>(null);
  const [deleting, setDeleting] = React.useState(false);
  const editing = !!form.id;

  function openNew() { setForm({ type: "STORE_CREDIT", minTier: "BRONZE", isActive: true, pointsCost: 100 }); setOpen(true); }
  function openEdit(r: any) {
    setForm({ id: r.id, name: r.name, description: r.description ?? "", pointsCost: r.pointsCost, type: r.type,
      value: r.type === "STORE_CREDIT" ? r.value / 100 : r.value, minTier: r.minTier, isActive: r.isActive });
    setOpen(true);
  }

  async function save() {
    if (!form.name || form.name.trim().length < 2) { toast.error("Enter a name"); return; }
    if (!form.pointsCost || form.pointsCost < 1) { toast.error("Enter a points cost"); return; }
    setSaving(true);
    const value = form.type === "STORE_CREDIT" ? Math.round((form.value || 0) * 100) : Number(form.value) || 0;
    const payload = { name: form.name, description: form.description || "", pointsCost: Number(form.pointsCost), type: form.type, value, minTier: form.minTier, isActive: !!form.isActive };
    const res = editing ? await apiPost(`/api/rewards/${form.id}`, payload, "PATCH") : await apiPost("/api/rewards", payload);
    setSaving(false);
    if (res) { toast.success(editing ? "Reward updated" : "Reward created"); setOpen(false); mutate("/api/rewards"); }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    const res = await apiPost(`/api/rewards/${toDelete.id}`, {}, "DELETE");
    setDeleting(false);
    if (res) { toast.success("Reward deleted"); setToDelete(null); mutate("/api/rewards"); }
  }

  function describe(r: any) {
    if (r.type === "STORE_CREDIT") return `${formatMoney(r.value)} store credit`;
    if (r.type === "DISCOUNT_PERCENT") return `${r.value}% off coupon`;
    return "Free shipping coupon";
  }

  return (
    <div>
      <PageHeader
        icon={<Award />}
        title="Rewards"
        description="Loyalty rewards customers can redeem with points — store credit, discount coupons or free shipping."
        stats={[
          { label: "Rewards", value: rewards.length, icon: <Award /> },
          { label: "Active", value: rewards.filter((r: any) => r.isActive).length, tone: "success", icon: <Star /> },
          { label: "Redemptions", value: rewards.reduce((s: number, r: any) => s + (r.redemptionCount ?? r._count?.redemptions ?? 0), 0), tone: "primary", icon: <Gift /> },
        ]}
        action={canCreate && <GlassButton onClick={openNew}><Plus className="size-4" /> New Reward</GlassButton>}
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40" />)}</div>
      ) : rewards.length === 0 ? (
        <GlassCard className="p-8"><EmptyState icon={<Award />} title="No rewards yet" description="Create rewards for your loyalty members to redeem."
          action={canCreate && <GlassButton onClick={openNew}><Plus className="size-4" /> New Reward</GlassButton>} /></GlassCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rewards.map((r: any) => {
            const Icon = typeIcon[r.type] ?? Gift;
            return (
              <GlassCard key={r.id} className="flex flex-col p-5">
                <div className="mb-2 flex items-start justify-between">
                  <span className="grid size-10 place-items-center rounded-lg bg-primary/15 text-primary"><Icon className="size-5" /></span>
                  <Badge variant={r.isActive ? "success" : "muted"}>{r.isActive ? "Active" : "Inactive"}</Badge>
                </div>
                <h3 className="font-semibold">{r.name}</h3>
                {r.description && <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{r.description}</p>}
                <p className="mt-1 text-sm text-muted-foreground">{describe(r)}</p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant="secondary"><Star className="mr-1 size-3" />{r.pointsCost.toLocaleString()} pts</Badge>
                  {r.minTier !== "BRONZE" && <Badge variant="muted">{r.minTier}+</Badge>}
                  <span className="text-xs text-muted-foreground">· {r._count?.redemptions ?? 0} redeemed</span>
                </div>
                {(canUpdate || canDelete) && (
                  <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
                    {canUpdate && <GlassButton size="sm" variant="ghost" onClick={() => openEdit(r)}><Pencil className="size-3.5" /> Edit</GlassButton>}
                    {canDelete && <GlassButton size="sm" variant="ghost" className="text-destructive" onClick={() => setToDelete(r)}><Trash2 className="size-3.5" /> Delete</GlassButton>}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      <GlassModal open={open} onOpenChange={setOpen} title={editing ? "Edit Reward" : "New Reward"}>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Name</label>
            <GlassInput value={form.name ?? ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Rs 500 store credit" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Description</label>
            <GlassTextarea rows={2} value={form.description ?? ""} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Type</label>
              <GlassSelect value={form.type ?? "STORE_CREDIT"} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                <option value="STORE_CREDIT">Store credit</option>
                <option value="DISCOUNT_PERCENT">Discount %</option>
                <option value="FREE_SHIPPING">Free shipping</option>
              </GlassSelect>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Points cost</label>
              <GlassInput type="number" min={1} value={form.pointsCost ?? 0} onChange={(e) => setForm((f) => ({ ...f, pointsCost: parseInt(e.target.value || "0", 10) }))} />
            </div>
          </div>
          {form.type !== "FREE_SHIPPING" && (
            <div>
              <label className="mb-1.5 block text-sm font-medium">{form.type === "STORE_CREDIT" ? "Credit amount (Rs)" : "Discount (%)"}</label>
              <GlassInput type="number" min={0} value={form.value ?? 0} onChange={(e) => setForm((f) => ({ ...f, value: parseFloat(e.target.value || "0") }))} />
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium">Minimum tier</label>
            <GlassSelect value={form.minTier ?? "BRONZE"} onChange={(e) => setForm((f) => ({ ...f, minTier: e.target.value }))}>
              <option value="BRONZE">Bronze</option>
              <option value="SILVER">Silver</option>
              <option value="GOLD">Gold</option>
              <option value="PLATINUM">Platinum</option>
            </GlassSelect>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="size-4 accent-primary" /> Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton>
            <GlassButton onClick={save} loading={saving}>{editing ? "Save changes" : "Create reward"}</GlassButton>
          </div>
        </div>
      </GlassModal>

      <GlassModal open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)} title="Delete reward?">
        <p className="text-sm text-muted-foreground">This will remove the reward "{toDelete?.name}". Past redemptions are kept.</p>
        <div className="mt-4 flex justify-end gap-2">
          <GlassButton variant="ghost" onClick={() => setToDelete(null)}>Cancel</GlassButton>
          <GlassButton variant="destructive" onClick={confirmDelete} loading={deleting}>Delete</GlassButton>
        </div>
      </GlassModal>
    </div>
  );
}
