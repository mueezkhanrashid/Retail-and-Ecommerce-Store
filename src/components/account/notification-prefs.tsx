"use client";

import * as React from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Bell, Mail, MessageCircle, Smartphone, Megaphone } from "lucide-react";
import { GlassCard } from "@/components/glass/glass-card";

interface Prefs {
  notifyEmail: boolean;
  notifySms: boolean;
  notifyWhatsapp: boolean;
  marketingOptIn: boolean;
}

const ROWS: { key: keyof Prefs; label: string; hint: string; icon: any }[] = [
  { key: "notifyEmail", label: "Email updates", hint: "Order confirmations & delivery updates by email", icon: Mail },
  { key: "notifySms", label: "SMS updates", hint: "Order & delivery alerts by text message", icon: Smartphone },
  { key: "notifyWhatsapp", label: "WhatsApp updates", hint: "Order alerts on WhatsApp", icon: MessageCircle },
  { key: "marketingOptIn", label: "Promotions & offers", hint: "Deals, discounts & new arrivals (optional)", icon: Megaphone },
];

export function NotificationPrefs() {
  const { data, mutate } = useSWR<{ data: Prefs }>("/api/account/preferences");
  const prefs = data?.data;
  const [saving, setSaving] = React.useState<string | null>(null);

  async function toggle(key: keyof Prefs) {
    if (!prefs) return;
    const next = !prefs[key];
    setSaving(key);
    // Optimistic update
    mutate({ data: { ...prefs, [key]: next } }, { revalidate: false });
    try {
      const r = await fetch("/api/account/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: next }),
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "Failed");
      mutate({ data: j.data }, { revalidate: false });
      toast.success("Preferences updated");
    } catch (e: any) {
      mutate(); // roll back to server truth
      toast.error(e.message || "Could not save");
    } finally {
      setSaving(null);
    }
  }

  return (
    <GlassCard className="p-5">
      <p className="mb-3 flex items-center gap-2 text-sm font-medium"><Bell className="size-4 text-primary" /> Notifications</p>
      {!prefs ? (
        <p className="py-2 text-xs text-muted-foreground">Loading…</p>
      ) : (
        <div className="space-y-2.5">
          {ROWS.map((row) => {
            const Icon = row.icon;
            const on = prefs[row.key];
            return (
              <div key={row.key} className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-tight">{row.label}</p>
                    <p className="text-[11px] leading-snug text-muted-foreground">{row.hint}</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${on ? "Disable" : "Enable"} ${row.label}`}
                  disabled={saving === row.key}
                  onClick={() => toggle(row.key)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-primary" : "bg-white/20"} ${saving === row.key ? "opacity-60" : ""}`}
                >
                  <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : "translate-x-0.5"}`} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </GlassCard>
  );
}
