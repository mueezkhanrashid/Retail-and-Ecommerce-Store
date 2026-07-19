"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Plus, UserCog, Power } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

export default function UsersPage() {
  const { data, isLoading } = useSWR("/api/users");
  const { data: rolesRes } = useSWR("/api/roles");
  const users = data?.data ?? [];
  const roles = (rolesRes?.data?.roles ?? []).filter((r: any) => r.name !== "CUSTOMER");
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<any>({});
  const [saving, setSaving] = React.useState(false);

  async function save() {
    setSaving(true);
    const res = await apiPost("/api/users", form);
    setSaving(false);
    if (res) { toast.success("User created"); setOpen(false); setForm({}); mutate("/api/users"); }
  }
  async function toggleActive(u: any) {
    const res = await apiPost(`/api/users/${u.id}`, { isActive: !u.isActive }, "PATCH");
    if (res) { toast.success(u.isActive ? "User deactivated" : "User activated"); mutate("/api/users"); }
  }

  const columns: Column<any>[] = [
    { key: "name", header: "User", render: (u) => <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-primary/15 font-semibold text-primary">{u.name[0]}</span><div><p className="font-medium">{u.name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div></div> },
    { key: "role", header: "Role", render: (u) => <Badge variant="default">{u.role}</Badge> },
    { key: "branch", header: "Branch", render: (u) => u.branch ?? "—" },
    { key: "lastLoginAt", header: "Last Login", render: (u) => u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never" },
    { key: "isActive", header: "Status", render: (u) => <Badge variant={u.isActive ? "success" : "muted"}>{u.isActive ? "Active" : "Inactive"}</Badge> },
    { key: "actions", header: "", align: "right", render: (u) => <GlassButton variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); toggleActive(u); }}><Power className="size-4" /></GlassButton> },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<UserCog />} title="Users" description={`${users.length} staff accounts`} action={<GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> Add User</GlassButton>} />
      <DataTable columns={columns} data={users} loading={isLoading} emptyTitle="No users" />

      <GlassModal open={open} onOpenChange={setOpen} title="New Staff User"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={save}>Create</GlassButton></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <GlassInput label="Name" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <GlassInput label="Phone" value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <GlassInput label="Email" type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <GlassInput label="Password" type="password" value={form.password ?? ""} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="sm:col-span-2">
            <GlassSelect label="Role" value={form.roleId ?? ""} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
              <option value="">Select role…</option>
              {roles.map((r: any) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </GlassSelect>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
