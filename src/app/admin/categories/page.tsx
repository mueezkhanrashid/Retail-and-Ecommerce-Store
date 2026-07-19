"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { useSession } from "next-auth/react";
import { Tags, ChevronRight, Folder, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput } from "@/components/glass/glass-input";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { hasPermission } from "@/lib/permissions";

interface CatForm { id?: string; name?: string; parentId?: string; description?: string }

export default function CategoriesPage() {
  const { data, isLoading } = useSWR("/api/categories");
  const cats = data?.data ?? [];
  const parents = cats.filter((c: any) => !c.parentId);

  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const canCreate = hasPermission(perms, "categories.create");
  const canUpdate = hasPermission(perms, "categories.update");
  const canDelete = hasPermission(perms, "categories.delete");

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<CatForm>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<any>(null);
  const [deleting, setDeleting] = React.useState(false);
  const editing = !!form.id;

  function openNew() { setForm({}); setErrors({}); setOpen(true); }
  function openEdit(c: any) { setForm({ id: c.id, name: c.name, parentId: c.parentId ?? "", description: c.description ?? "" }); setErrors({}); setOpen(true); }

  async function save() {
    if (!form.name || form.name.trim().length < 2) { setErrors({ name: "Enter a category name" }); return; }
    setSaving(true);
    const payload = { name: form.name, parentId: form.parentId || null, description: form.description || "" };
    const res = editing
      ? await apiPost(`/api/categories/${form.id}`, payload, "PATCH")
      : await apiPost("/api/categories", payload);
    setSaving(false);
    if (res) { toast.success(editing ? "Category updated" : "Category created"); setOpen(false); setForm({}); mutate("/api/categories"); }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    const res = await apiPost(`/api/categories/${toDelete.id}`, {}, "DELETE");
    setDeleting(false);
    if (res) { toast.success("Category deleted"); setToDelete(null); mutate("/api/categories"); }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<Tags />}
        title="Categories"
        description={`${cats.length} categor${cats.length !== 1 ? "ies" : "y"} · nested structure`}
        action={canCreate ? <GlassButton onClick={openNew}><Plus className="size-4" /> Add Category</GlassButton> : undefined}
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
      ) : parents.length === 0 ? (
        <GlassCard className="p-6"><EmptyState icon={<Tags />} title="No categories yet" description="Create your first category to organise products." action={canCreate ? <GlassButton onClick={openNew}><Plus className="size-4" /> Add Category</GlassButton> : undefined} /></GlassCard>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {parents.map((p: any) => {
            const children = cats.filter((c: any) => c.parentId === p.id);
            return (
              <GlassCard key={p.id} className="card-lift p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary"><Folder className="size-5" /></span>
                    <div><p className="font-semibold">{p.name}</p><p className="text-xs text-muted-foreground">{p._count.products} products</p></div>
                  </div>
                  <div className="flex items-center gap-1">
                    {canUpdate && <button onClick={() => openEdit(p)} aria-label="Edit category" className="icon-btn press grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-white/10 hover:text-foreground"><Pencil className="size-4" /></button>}
                    {canDelete && <button onClick={() => setToDelete(p)} aria-label="Delete category" className="icon-btn press grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/20 hover:text-destructive"><Trash2 className="size-4" /></button>}
                  </div>
                </div>
                <div className="space-y-1">
                  {children.map((c: any) => (
                    <div key={c.id} className="group flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-white/5">
                      <span className="flex items-center gap-1.5 text-foreground/80"><ChevronRight className="size-3.5 text-muted-foreground" />{c.name}</span>
                      <span className="flex items-center gap-1.5">
                        <Badge variant="muted">{c._count.products}</Badge>
                        {canUpdate && <button onClick={() => openEdit(c)} aria-label="Edit sub-category" className="opacity-0 transition group-hover:opacity-100"><Pencil className="size-3.5 text-muted-foreground hover:text-foreground" /></button>}
                        {canDelete && <button onClick={() => setToDelete(c)} aria-label="Delete sub-category" className="opacity-0 transition group-hover:opacity-100"><Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" /></button>}
                      </span>
                    </div>
                  ))}
                  {children.length === 0 && <p className="px-2 text-xs text-muted-foreground">No sub-categories</p>}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Create / Edit */}
      <GlassModal open={open} onOpenChange={setOpen} title={editing ? "Edit Category" : "New Category"}
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={save}>{editing ? "Save Changes" : "Create"}</GlassButton></>}>
        <div className="grid gap-4">
          <GlassInput label="Name *" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} placeholder="e.g. Electronics" />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground/90">Parent category (optional)</label>
            <select value={form.parentId ?? ""} onChange={(e) => setForm({ ...form, parentId: e.target.value })} className="glass-input-surface h-11 w-full rounded-xl px-3 text-sm [&>option]:bg-background">
              <option value="">— None (top-level) —</option>
              {parents.filter((p: any) => p.id !== form.id).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <GlassInput label="Description (optional)" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
      </GlassModal>

      {/* Delete confirm */}
      <GlassModal open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title="Delete category?" size="sm"
        footer={<><GlassButton variant="ghost" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</GlassButton><GlassButton variant="destructive" loading={deleting} onClick={confirmDelete}><Trash2 className="size-4" /> Delete</GlassButton></>}>
        <p className="text-sm text-muted-foreground">Remove <span className="font-semibold text-foreground">{toDelete?.name}</span>? Categories with products or sub-categories can't be deleted — reassign those first.</p>
      </GlassModal>
    </div>
  );
}
