"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { ShieldCheck, Save, Lock, Check } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

export default function RolesPage() {
  const { data, isLoading } = useSWR("/api/roles");
  const roles = data?.data?.roles ?? [];
  const modules: Record<string, { key: string; label: string }[]> = data?.data?.modules ?? {};
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [saving, setSaving] = React.useState(false);

  const active = roles.find((r: any) => r.id === activeId) ?? roles[0];
  React.useEffect(() => {
    if (active) { setActiveId(active.id); setSelected(new Set(active.permissions)); }
  }, [active?.id]);

  const isSuperAdmin = active?.name === "SUPER_ADMIN";

  function toggle(key: string) {
    if (isSuperAdmin) return;
    setSelected((s) => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n; });
  }
  function toggleModule(keys: string[], allOn: boolean) {
    if (isSuperAdmin) return;
    setSelected((s) => { const n = new Set(s); keys.forEach((k) => allOn ? n.delete(k) : n.add(k)); return n; });
  }

  async function save() {
    setSaving(true);
    const res = await apiPost("/api/roles", { roleId: active.id, permissions: [...selected] }, "PATCH");
    setSaving(false);
    if (res) { toast.success("Permissions updated"); mutate("/api/roles"); }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<ShieldCheck />} title="Roles & Permissions" description="Customize what each role can access (RBAC)"
        action={active && !isSuperAdmin && <GlassButton onClick={save} loading={saving}><Save className="size-4" /> Save</GlassButton>} />

      {isLoading ? <Skeleton className="h-96 rounded-2xl" /> : (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <GlassCard className="h-fit p-2">
            {roles.map((r: any) => (
              <button key={r.id} onClick={() => setActiveId(r.id)}
                className={cn("flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition", active?.id === r.id ? "bg-primary/20" : "hover:bg-white/10")}>
                <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />{r.label}</span>
                <Badge variant="muted">{r.users}</Badge>
              </button>
            ))}
          </GlassCard>

          <GlassCard className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">{active?.label}</h2>
                <p className="text-sm text-muted-foreground">{active?.description}</p>
              </div>
              {isSuperAdmin ? <Badge variant="warning"><Lock className="size-3" /> Full access (locked)</Badge> : <Badge variant="secondary">{selected.size} permissions</Badge>}
            </div>

            <div className="space-y-4">
              {Object.entries(modules).map(([mod, perms]) => {
                const keys = perms.map((p) => p.key);
                const allOn = isSuperAdmin || keys.every((k) => selected.has(k));
                return (
                  <div key={mod} className="rounded-xl glass-1 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-medium capitalize">{mod}</p>
                      <button onClick={() => toggleModule(keys, allOn)} disabled={isSuperAdmin}
                        className={cn("rounded-lg px-2 py-1 text-xs", allOn ? "bg-primary/20 text-primary" : "bg-white/10 text-muted-foreground", isSuperAdmin && "opacity-50")}>
                        {allOn ? "All on" : "Select all"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {perms.map((p) => {
                        const on = isSuperAdmin || selected.has(p.key);
                        return (
                          <button key={p.key} onClick={() => toggle(p.key)} disabled={isSuperAdmin}
                            className={cn("flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition",
                              on ? "border-primary/40 bg-primary/15 text-foreground" : "border-white/10 text-muted-foreground hover:bg-white/10",
                              isSuperAdmin && "cursor-not-allowed")}>
                            {on && <Check className="size-3" />}{p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
