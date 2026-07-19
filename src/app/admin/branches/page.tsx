"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { useSession } from "next-auth/react";
import { Building2, Warehouse, Users, ShoppingBag, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput } from "@/components/glass/glass-input";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { hasPermission } from "@/lib/permissions";

interface BranchForm {
  id?: string;
  name?: string;
  code?: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}

export default function BranchesPage() {
  const { data, isLoading } = useSWR("/api/branches");
  const branches = data?.data ?? [];

  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const canCreate = hasPermission(perms, "branches.create");
  const canUpdate = hasPermission(perms, "branches.update");
  const canDelete = hasPermission(perms, "branches.delete");

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<BranchForm>({ isActive: true });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<any>(null);
  const [deleting, setDeleting] = React.useState(false);

  const editing = !!form.id;

  function openNew() {
    setForm({ isActive: true });
    setErrors({});
    setOpen(true);
  }
  function openEdit(b: any) {
    setForm({ id: b.id, name: b.name, code: b.code, address: b.address ?? "", phone: b.phone ?? "", isActive: b.isActive });
    setErrors({});
    setOpen(true);
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name || form.name.trim().length < 2) e.name = "Enter a branch name";
    if (!form.code || form.code.trim().length < 1) e.code = "Enter a unique code";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function save() {
    if (!validate()) return;
    setSaving(true);
    const payload = {
      name: form.name,
      code: form.code,
      address: form.address || "",
      phone: form.phone || "",
      isActive: form.isActive ?? true,
    };
    const res = editing
      ? await apiPost(`/api/branches/${form.id}`, payload, "PATCH")
      : await apiPost("/api/branches", payload);
    setSaving(false);
    if (res) {
      toast.success(editing ? "Branch updated" : "Branch created");
      setOpen(false);
      setForm({ isActive: true });
      mutate("/api/branches");
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    const res = await apiPost(`/api/branches/${toDelete.id}`, {}, "DELETE");
    setDeleting(false);
    if (res) {
      toast.success("Branch deleted");
      setToDelete(null);
      mutate("/api/branches");
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<Building2 />}
        title="Branches & Warehouses"
        description={`${branches.length} branch${branches.length !== 1 ? "es" : ""} · multi-branch architecture`}
        action={canCreate ? <GlassButton onClick={openNew}><Plus className="size-4" /> Add Branch</GlassButton> : undefined}
      />

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-2xl" />)}</div>
      ) : branches.length === 0 ? (
        <GlassCard className="p-6">
          <EmptyState
            icon={<Building2 />}
            title="No branches yet"
            description="Create your first branch to start selling."
            action={canCreate ? <GlassButton onClick={openNew}><Plus className="size-4" /> Add Branch</GlassButton> : undefined}
          />
        </GlassCard>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {branches.map((b: any) => (
            <GlassCard key={b.id} className="card-lift p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary"><Building2 className="size-5" /></span>
                  <div><p className="font-semibold">{b.name}</p><p className="text-xs text-muted-foreground">{b.code}</p></div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={b.isActive ? "success" : "muted"}>{b.isActive ? "Active" : "Inactive"}</Badge>
                  {canUpdate && (
                    <button onClick={() => openEdit(b)} aria-label="Edit branch" className="icon-btn press grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-white/10 hover:text-foreground">
                      <Pencil className="size-4" />
                    </button>
                  )}
                  {canDelete && (
                    <button onClick={() => setToDelete(b)} aria-label="Delete branch" className="icon-btn press grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/20 hover:text-destructive">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{b.address || "—"}</p>
              {b.phone && <p className="mt-1 text-sm text-muted-foreground">{b.phone}</p>}
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="glass-1 rounded-xl p-3"><ShoppingBag className="mx-auto mb-1 size-4 text-muted-foreground" /><p className="text-lg font-bold">{b._count.orders + b._count.posSales}</p><p className="text-[10px] text-muted-foreground">Sales</p></div>
                <div className="glass-1 rounded-xl p-3"><Users className="mx-auto mb-1 size-4 text-muted-foreground" /><p className="text-lg font-bold">{b._count.users}</p><p className="text-[10px] text-muted-foreground">Staff</p></div>
                <div className="glass-1 rounded-xl p-3"><Warehouse className="mx-auto mb-1 size-4 text-muted-foreground" /><p className="text-lg font-bold">{b.warehouses.length}</p><p className="text-[10px] text-muted-foreground">Warehouses</p></div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* Create / Edit modal */}
      <GlassModal
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Edit Branch" : "New Branch"}
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={save}>{editing ? "Save Changes" : "Create Branch"}</GlassButton></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><GlassInput label="Branch Name *" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} placeholder="e.g. Lahore Flagship" /></div>
          <GlassInput label="Code *" value={form.code ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} error={errors.code} placeholder="e.g. LHR-01" />
          <GlassInput label="Phone" value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03XX XXXXXXX" />
          <div className="sm:col-span-2"><GlassInput label="Address" value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, city" /></div>
          <label className="flex cursor-pointer items-center gap-3 sm:col-span-2">
            <input type="checkbox" checked={form.isActive ?? true} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="size-4 accent-[hsl(var(--primary))]" />
            <span className="text-sm">Active (available for sales & stock)</span>
          </label>
        </div>
      </GlassModal>

      {/* Delete confirmation modal */}
      <GlassModal
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete branch?"
        size="sm"
        footer={<><GlassButton variant="ghost" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</GlassButton><GlassButton variant="destructive" loading={deleting} onClick={confirmDelete}><Trash2 className="size-4" /> Delete</GlassButton></>}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove <span className="font-semibold text-foreground">{toDelete?.name}</span> ({toDelete?.code}).
          Branches with existing sales, staff or stock can't be deleted — deactivate them instead.
        </p>
      </GlassModal>
    </div>
  );
}
