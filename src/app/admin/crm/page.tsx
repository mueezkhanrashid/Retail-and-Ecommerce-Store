"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Heart, Star, Users, Megaphone, Plus, Send, Settings2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { StatCard } from "@/components/admin/stat-card";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect, GlassTextarea } from "@/components/glass/glass-input";
import { CategoryPieChart } from "@/components/charts/charts-lazy";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const tierColor: Record<string, any> = { BRONZE: "muted", SILVER: "outline", GOLD: "warning", PLATINUM: "secondary" };
const SEGMENTS = ["ALL", "REGULAR", "VIP", "WHOLESALE", "NEW"];

export default function CRMPage() {
  const { data, isLoading } = useSWR("/api/crm");
  const { data: campRes } = useSWR("/api/campaigns");
  const d = data?.data;
  const campaigns = campRes?.data ?? [];
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<any>({ segment: "ALL", message: "Hi {{name}}, " });
  const [saving, setSaving] = React.useState(false);

  // Abandoned-cart reminders
  const { data: abandonRes, mutate: mutateAbandon } = useSWR("/api/campaigns/abandoned-cart");
  const abandonCount = abandonRes?.data?.candidates ?? null;
  const [sendingReminders, setSendingReminders] = React.useState(false);
  async function sendReminders() {
    setSendingReminders(true);
    const res = await apiPost<any>("/api/campaigns/abandoned-cart", {});
    setSendingReminders(false);
    if (res) { toast.success(`Sent ${res.sent} reminder${res.sent !== 1 ? "s" : ""} (${res.candidates} candidate${res.candidates !== 1 ? "s" : ""})`); mutateAbandon(); }
  }

  async function createCampaign(send: boolean) {
    if (!form.name || !form.message) { toast.error("Name and message required"); return; }
    setSaving(true);
    const res = await apiPost<any>("/api/campaigns", { ...form, send });
    setSaving(false);
    if (res) { toast.success(send ? `Campaign sent to ${res.sentCount} customers` : "Campaign saved as draft"); setOpen(false); setForm({ segment: "ALL", message: "Hi {{name}}, " }); mutate("/api/campaigns"); }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Heart />} title="CRM & Loyalty" description="Segments, loyalty tiers & WhatsApp campaigns"
        action={<GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> New Campaign</GlassButton>} />
      {isLoading || !d ? (
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {d.segments.map((s: any) => <StatCard key={s.segment} label={s.segment} value={String(s.count)} icon={<Users />} accent="primary" hint={formatMoney(s.spent) + " spent"} />)}
          </div>

          {/* Abandoned-cart reminders */}
          <GlassCard className="mb-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-warning/15 text-warning"><ShoppingCart className="size-5" /></span>
              <div>
                <p className="font-semibold">Abandoned Cart Reminders</p>
                <p className="text-sm text-muted-foreground">
                  {abandonCount === null ? "Checking…" : `${abandonCount} cart${abandonCount !== 1 ? "s" : ""} ready for a reminder email.`}
                </p>
              </div>
            </div>
            <GlassButton variant="secondary" loading={sendingReminders} disabled={!abandonCount} onClick={sendReminders}>
              <Send className="size-4" /> Send Reminders
            </GlassButton>
          </GlassCard>
          <div className="grid gap-4 lg:grid-cols-3">
            <GlassCard>
              <GlassCardHeader><GlassCardTitle>Membership Tiers</GlassCardTitle></GlassCardHeader>
              <GlassCardContent><CategoryPieChart data={d.tiers.map((t: any) => ({ name: t.tier, value: t.count }))} /></GlassCardContent>
            </GlassCard>
            <GlassCard className="lg:col-span-2">
              <GlassCardHeader className="flex-row items-center gap-2"><Star className="size-4 text-warning" /><GlassCardTitle>Top Loyalty Members</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                <div className="space-y-2">
                  {d.topLoyalty.map((c: any, i: number) => (
                    <div key={c.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/5">
                      <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>
                      <span className="flex-1 font-medium">{c.name}</span>
                      <Badge variant={tierColor[c.membershipLevel]}>{c.membershipLevel}</Badge>
                      <span className="w-20 text-right font-semibold text-primary">{c.loyaltyPoints} pts</span>
                    </div>
                  ))}
                </div>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="lg:col-span-2">
              <GlassCardHeader className="flex-row items-center gap-2"><Megaphone className="size-4 text-secondary" /><GlassCardTitle>Marketing Campaigns</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                {campaigns.length === 0 ? <EmptyState icon={<Megaphone />} title="No campaigns yet" description="Create a WhatsApp campaign to engage customers by segment." /> : (
                  <div className="space-y-2">{campaigns.map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between rounded-lg glass-1 px-3 py-2 text-sm">
                      <div><p className="font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.segment} · {formatDate(c.createdAt)}</p></div>
                      <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{c.sentCount} sent</span><Badge variant={c.status === "SENT" ? "success" : "muted"}>{c.status}</Badge></div>
                    </div>
                  ))}</div>
                )}
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader className="flex-row items-center gap-2"><Settings2 className="size-4 text-primary" /><GlassCardTitle>Loyalty Rules</GlassCardTitle></GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm">
                <div className="flex justify-between rounded-lg glass-1 p-2.5"><span className="text-muted-foreground">Earn rate</span><span className="font-medium">1 pt / Rs 100</span></div>
                <div className="flex justify-between rounded-lg glass-1 p-2.5"><span className="text-muted-foreground">Silver tier</span><span className="font-medium">500+ pts</span></div>
                <div className="flex justify-between rounded-lg glass-1 p-2.5"><span className="text-muted-foreground">Gold tier</span><span className="font-medium">1500+ pts</span></div>
                <div className="flex justify-between rounded-lg glass-1 p-2.5"><span className="text-muted-foreground">Platinum tier</span><span className="font-medium">3000+ pts</span></div>
                <div className="flex justify-between rounded-lg glass-1 p-2.5"><span className="text-muted-foreground">Cashback</span><span className="font-medium">2% (Gold+)</span></div>
              </GlassCardContent>
            </GlassCard>
          </div>
        </>
      )}

      <GlassModal open={open} onOpenChange={setOpen} title="New WhatsApp Campaign" size="md"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton variant="secondary" loading={saving} onClick={() => createCampaign(false)}>Save Draft</GlassButton><GlassButton loading={saving} onClick={() => createCampaign(true)}><Send className="size-4" /> Send Now</GlassButton></>}>
        <div className="space-y-3">
          <GlassInput label="Campaign Name" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Eid Sale 2026" />
          <GlassSelect label="Target Segment" value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })}>
            {SEGMENTS.map((s) => <option key={s}>{s}</option>)}
          </GlassSelect>
          <GlassTextarea label="Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} hint="Use {{name}} to personalize" />
          <p className="text-xs text-muted-foreground">Messages send via UltraMsg WhatsApp. Without credentials they queue in demo mode.</p>
        </div>
      </GlassModal>
    </div>
  );
}
