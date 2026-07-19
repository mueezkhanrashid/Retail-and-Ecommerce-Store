"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { useSession } from "next-auth/react";
import { Gift, Plus, Ban, CheckCircle2, Copy } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput } from "@/components/glass/glass-input";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { hasPermission } from "@/lib/permissions";
import { formatMoney, formatDate } from "@/lib/utils";

const statusVariant: Record<string, any> = { ACTIVE: "success", REDEEMED: "muted", DISABLED: "destructive", EXPIRED: "warning" };

export default function GiftCardsPage() {
  const { data, isLoading } = useSWR("/api/gift-cards");
  const cards = data?.data ?? [];

  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const canCreate = hasPermission(perms, "giftcards.create");
  const canUpdate = hasPermission(perms, "giftcards.update");

  const [open, setOpen] = React.useState(false);
  const [amount, setAmount] = React.useState(1000);
  const [recipientEmail, setRecipientEmail] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [expiresAt, setExpiresAt] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);

  async function create() {
    if (amount <= 0) { toast.error("Enter an amount"); return; }
    setSaving(true);
    const res = await apiPost("/api/gift-cards", {
      amount: Math.round(amount * 100),
      recipientEmail: recipientEmail || "",
      message: message || "",
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : "",
    });
    setSaving(false);
    if (res) { toast.success(`Gift card ${res.code} created`); setOpen(false); setRecipientEmail(""); setMessage(""); setExpiresAt(""); mutate("/api/gift-cards"); }
  }

  async function toggle(card: any) {
    setBusy(card.id);
    const res = await apiPost(`/api/gift-cards/${card.id}`, { status: card.status === "DISABLED" ? "ACTIVE" : "DISABLED" }, "PATCH");
    setBusy(null);
    if (res) { toast.success("Updated"); mutate("/api/gift-cards"); }
  }

  const totalIssued = cards.reduce((s: number, c: any) => s + c.initialAmount, 0);
  const totalOutstanding = cards.filter((c: any) => c.status === "ACTIVE").reduce((s: number, c: any) => s + c.balance, 0);

  return (
    <div>
      <PageHeader
        title="Gift Cards"
        icon={<Gift />}
        description="Issue gift cards customers can redeem into their store-credit wallet."
        stats={[
          { label: "Cards", value: cards.length, icon: <Gift /> },
          { label: "Total issued", value: formatMoney(totalIssued), icon: <CheckCircle2 /> },
          { label: "Outstanding (active)", value: formatMoney(totalOutstanding), tone: "primary", icon: <Gift /> },
        ]}
        action={canCreate && <GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> Issue Gift Card</GlassButton>}
      />

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : cards.length === 0 ? (
        <GlassCard className="p-8"><EmptyState icon={<Gift />} title="No gift cards yet" description="Issue your first gift card to get started."
          action={canCreate && <GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> Issue Gift Card</GlassButton>} /></GlassCard>
      ) : (
        <div className="space-y-2">
          {cards.map((c: any) => (
            <GlassCard key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-lg bg-primary/15 text-primary"><Gift className="size-5" /></span>
                <div>
                  <p className="flex items-center gap-2 font-mono font-bold tracking-wide">
                    {c.code}
                    <button onClick={() => { navigator.clipboard?.writeText(c.code); toast.success("Code copied"); }} className="press text-muted-foreground hover:text-foreground" aria-label="Copy code"><Copy className="size-3.5" /></button>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatMoney(c.balance)} / {formatMoney(c.initialAmount)}{c.recipientEmail ? ` · ${c.recipientEmail}` : ""}{c.expiresAt ? ` · exp ${formatDate(c.expiresAt)}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={statusVariant[c.status] ?? "muted"}>{c.status}</Badge>
                {canUpdate && c.status !== "REDEEMED" && c.status !== "EXPIRED" && (
                  <GlassButton size="sm" variant="ghost" loading={busy === c.id} onClick={() => toggle(c)}>
                    {c.status === "DISABLED" ? <><CheckCircle2 className="size-3.5" /> Enable</> : <><Ban className="size-3.5" /> Disable</>}
                  </GlassButton>
                )}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <GlassModal open={open} onOpenChange={setOpen} title="Issue Gift Card">
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Amount (Rs)</label>
            <GlassInput type="number" min={1} value={amount} onChange={(e) => setAmount(parseFloat(e.target.value || "0"))} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Recipient email (optional — emails the card)</label>
            <GlassInput type="email" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} placeholder="friend@email.com" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Message (optional)</label>
            <GlassInput value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Happy Birthday!" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Expires (optional)</label>
            <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="glass-input-surface h-10 w-full rounded-lg px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton>
            <GlassButton onClick={create} loading={saving}>Issue card</GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
