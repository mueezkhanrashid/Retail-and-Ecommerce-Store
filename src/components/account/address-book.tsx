"use client";

import * as React from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { MapPin, Plus, Trash2, Star, Pencil, X, Check } from "lucide-react";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { apiPost } from "@/hooks/use-api";

interface Addr { id: string; label: string; name: string; phone: string; address: string; city: string; isDefault: boolean }

const EMPTY = { label: "Home", name: "", phone: "", address: "", city: "" };

export function AddressBook() {
  const { data, mutate } = useSWR<{ data: Addr[] }>("/api/account/addresses");
  const addresses = data?.data ?? [];
  const [form, setForm] = React.useState<any>(null); // null = closed; {} = new; {id...} = editing
  const [saving, setSaving] = React.useState(false);

  function openNew() { setForm({ ...EMPTY }); }
  function openEdit(a: Addr) { setForm({ ...a }); }

  async function save() {
    if (!form.name?.trim() || !form.phone?.trim() || !form.address?.trim() || !form.city?.trim()) {
      toast.error("Please fill name, phone, address and city."); return;
    }
    setSaving(true);
    const res = form.id
      ? await apiPost(`/api/account/addresses/${form.id}`, form, "PATCH")
      : await apiPost("/api/account/addresses", form);
    setSaving(false);
    if (res) { toast.success(form.id ? "Address updated" : "Address saved"); setForm(null); mutate(); }
  }

  async function setDefault(id: string) {
    const res = await apiPost(`/api/account/addresses/${id}`, { isDefault: true }, "PATCH");
    if (res) { toast.success("Default address set"); mutate(); }
  }

  async function remove(id: string) {
    if (!confirm("Remove this address?")) return;
    const res = await apiPost(`/api/account/addresses/${id}`, {}, "DELETE");
    if (res) { toast.success("Address removed"); mutate(); }
  }

  return (
    <GlassCard className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-medium"><MapPin className="size-4 text-primary" /> Saved Addresses</p>
        {!form && <GlassButton size="sm" variant="secondary" onClick={openNew}><Plus className="size-4" /> Add</GlassButton>}
      </div>

      {form ? (
        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div className="grid grid-cols-2 gap-2">
            <GlassInput label="Label" value={form.label ?? ""} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Home / Office" />
            <GlassInput label="Recipient" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <GlassInput label="Phone" value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03XX XXXXXXX" />
          <GlassInput label="Address" value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <GlassInput label="City" value={form.city ?? ""} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <div className="flex gap-2 pt-1">
            <GlassButton size="sm" loading={saving} onClick={save}><Check className="size-4" /> Save</GlassButton>
            <GlassButton size="sm" variant="ghost" onClick={() => setForm(null)}><X className="size-4" /> Cancel</GlassButton>
          </div>
        </div>
      ) : addresses.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">No saved addresses yet. Add one for faster checkout.</p>
      ) : (
        <div className="space-y-2">
          {addresses.map((a) => (
            <div key={a.id} className="group rounded-xl bg-white/[0.03] p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-medium">
                    {a.label}
                    {a.isDefault && <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] text-primary"><Star className="size-2.5 fill-primary" /> Default</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">{a.name} · {a.phone}</p>
                  <p className="text-xs text-muted-foreground">{a.address}, {a.city}</p>
                </div>
                <div className="flex shrink-0 gap-1 opacity-0 transition group-hover:opacity-100">
                  <button onClick={() => openEdit(a)} aria-label="Edit" className="press text-muted-foreground hover:text-foreground"><Pencil className="size-3.5" /></button>
                  <button onClick={() => remove(a.id)} aria-label="Remove" className="press text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /></button>
                </div>
              </div>
              {!a.isDefault && <button onClick={() => setDefault(a.id)} className="mt-1.5 text-[11px] text-primary hover:underline">Set as default</button>}
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
