"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { CreditCard, ArrowRight, CheckCircle2, Clock, XCircle, Upload } from "lucide-react";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { formatMoney } from "@/lib/utils";

interface CreditData {
  enabled: boolean;
  limit: number;
  balance: number;
  available: number;
  payments: any[];
}

/** Compact card for the account sidebar — only renders if credit is enabled. */
export function CreditSummaryCard() {
  const { data } = useSWR<{ data: CreditData }>("/api/account/credit");
  const c = data?.data;
  if (!c?.enabled) return null;
  const usedPct = c.limit > 0 ? Math.min(100, Math.round((c.balance / c.limit) * 100)) : 0;
  return (
    <GlassCard className="p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium"><CreditCard className="size-4 text-primary" /> Store Credit</p>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Outstanding</p>
          <p className="text-xl font-bold tabular-nums text-warning">{formatMoney(c.balance)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Available</p>
          <p className="text-sm font-semibold tabular-nums text-success">{formatMoney(c.available)}</p>
        </div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-all" style={{ width: `${usedPct}%` }} />
      </div>
      <Link href="/account/credit" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        Manage & pay <ArrowRight className="size-3.5" />
      </Link>
    </GlassCard>
  );
}

const STATUS_META: Record<string, { variant: any; icon: any; label: string }> = {
  CONFIRMED: { variant: "success", icon: CheckCircle2, label: "Confirmed" },
  PENDING: { variant: "warning", icon: Clock, label: "Awaiting confirmation" },
  REJECTED: { variant: "destructive", icon: XCircle, label: "Rejected" },
};

/** Full credit dashboard used on /account/credit. */
export function CreditDashboard() {
  const { data, mutate } = useSWR<{ data: CreditData }>("/api/account/credit");
  const { data: acctRes } = useSWR("/api/payment-accounts");
  const accts = acctRes?.data ?? {};
  const c = data?.data;

  const [amount, setAmount] = React.useState("");
  const [method, setMethod] = React.useState<"EASYPAISA" | "JAZZCASH" | "BANK">("EASYPAISA");
  const [reference, setReference] = React.useState("");
  const [proof, setProof] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  async function uploadProof(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const r = await fetch("/api/payment-proof/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (j.ok) { setProof(j.data.url); toast.success("Screenshot uploaded"); }
      else toast.error(j.error || "Upload failed");
    } catch { toast.error("Upload failed"); }
    setUploading(false);
  }

  async function submit() {
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast.error("Enter a valid amount"); return; }
    if (!proof) { toast.error("Please upload your payment screenshot"); return; }
    setSubmitting(true);
    const res = await apiPost("/api/account/credit", { amountRs: amt, method, reference: reference || undefined, proof });
    setSubmitting(false);
    if (res) {
      toast.success("Payment submitted — we'll confirm it shortly");
      setAmount(""); setReference(""); setProof("");
      mutate();
    }
  }

  if (!c) return <GlassCard className="p-6"><p className="text-sm text-muted-foreground">Loading…</p></GlassCard>;

  if (!c.enabled) {
    return (
      <GlassCard className="p-6 text-center">
        <CreditCard className="mx-auto mb-3 size-10 text-muted-foreground" />
        <p className="font-semibold">Store credit isn't enabled for your account</p>
        <p className="mt-1 text-sm text-muted-foreground">Contact us to request a credit limit so you can buy now and pay later.</p>
      </GlassCard>
    );
  }

  const acct = accts[method];
  const usedPct = c.limit > 0 ? Math.min(100, Math.round((c.balance / c.limit) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Standing */}
      <div className="grid gap-4 sm:grid-cols-3">
        <GlassCard className="p-5"><p className="text-xs text-muted-foreground">Credit limit</p><p className="mt-1 text-2xl font-bold tabular-nums">{formatMoney(c.limit)}</p></GlassCard>
        <GlassCard className="p-5"><p className="text-xs text-muted-foreground">Outstanding balance</p><p className="mt-1 text-2xl font-bold tabular-nums text-warning">{formatMoney(c.balance)}</p></GlassCard>
        <GlassCard className="p-5"><p className="text-xs text-muted-foreground">Available to spend</p><p className="mt-1 text-2xl font-bold tabular-nums text-success">{formatMoney(c.available)}</p></GlassCard>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-all" style={{ width: `${usedPct}%` }} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        {/* Make a payment */}
        <GlassCard className="p-6">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-5 text-primary" /> Pay toward your balance</h2>
          {c.balance <= 0 ? (
            <p className="rounded-lg bg-success/10 p-3 text-sm text-success">You're all settled — no outstanding balance. 🎉</p>
          ) : (
            <div className="space-y-3">
              <GlassSelect label="Payment method" value={method} onChange={(e) => { setMethod(e.target.value as any); setProof(""); }}>
                <option value="EASYPAISA">Easypaisa</option>
                <option value="JAZZCASH">JazzCash</option>
                <option value="BANK">Bank Transfer</option>
              </GlassSelect>
              {acct?.number ? (
                <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Send your payment to</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold">{acct.number}</p>
                      <p className="text-xs text-muted-foreground">{acct.name}</p>
                    </div>
                    <button type="button" onClick={() => { navigator.clipboard?.writeText(acct.number); toast.success("Copied"); }} className="press rounded-lg border border-white/15 px-2.5 py-1 text-xs hover:bg-white/10">Copy</button>
                  </div>
                </div>
              ) : null}
              <GlassInput label="Amount (Rs)" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Up to ${formatMoney(c.balance)}`} />
              <GlassInput label="Transaction ID (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />
              <input ref={fileRef} type="file" accept="image/*" onChange={uploadProof} className="hidden" />
              <div className="flex items-center gap-3">
                <GlassButton type="button" variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}><Upload className="size-4" /> {proof ? "Replace screenshot" : "Upload screenshot"}</GlassButton>
                {proof && <span className="inline-flex items-center gap-1 text-xs text-success"><CheckCircle2 className="size-4" /> Attached</span>}
              </div>
              {proof && <img src={proof} alt="proof" className="max-h-36 rounded-lg ring-1 ring-white/10" />}
              <GlassButton className="w-full" loading={submitting} onClick={submit}>Submit payment</GlassButton>
              <p className="text-xs text-muted-foreground">Your payment will show as “awaiting confirmation” until we verify it.</p>
            </div>
          )}
        </GlassCard>

        {/* Payment history */}
        <GlassCard className="p-6">
          <h2 className="mb-3 text-lg font-semibold">Payment history</h2>
          {c.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments yet.</p>
          ) : (
            <div className="space-y-2">
              {c.payments.map((p) => {
                const m = STATUS_META[p.status] ?? STATUS_META.PENDING;
                const Icon = m.icon;
                return (
                  <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.03] p-3">
                    <div>
                      <p className="font-semibold tabular-nums">{formatMoney(Number(p.amount))}</p>
                      <p className="text-xs text-muted-foreground">{p.method}{p.reference ? ` · ${p.reference}` : ""} · {new Date(p.createdAt).toLocaleDateString()}</p>
                    </div>
                    <Badge variant={m.variant}><Icon className="mr-1 inline size-3" />{m.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
