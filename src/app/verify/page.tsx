"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ShieldAlert, Download, Loader2, Search } from "lucide-react";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { useCurrency } from "@/components/currency-provider";
import { downloadInvoicePDF } from "@/lib/pdf";

function VerifyInner() {
  const params = useSearchParams();
  const { money } = useCurrency();
  const initial = params.get("inv") || params.get("order") || "";
  const initialKind = params.get("inv") ? "inv" : "order";

  const [code, setCode] = React.useState(initial);
  const [kind, setKind] = React.useState<"inv" | "order">(initialKind as any);
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<any>(null);
  const [error, setError] = React.useState("");

  const verify = React.useCallback(async (c: string, k: "inv" | "order") => {
    if (!c.trim()) return;
    setLoading(true); setError(""); setResult(null);
    try {
      const res = await fetch(`/api/verify?${k}=${encodeURIComponent(c.trim())}`);
      const json = await res.json();
      if (json.ok) setResult(json.data);
      else setError(json.error || "Could not verify.");
    } catch { setError("Network error. Please try again."); }
    setLoading(false);
  }, []);

  // Auto-verify when arriving from a QR link.
  React.useEffect(() => { if (initial) verify(initial, initialKind as any); }, [initial, initialKind, verify]);

  const inv = result?.verified ? result.invoice : null;

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 py-12">
        <div className="mx-auto max-w-lg">
          <div className="mb-6 text-center">
            <h1 className="text-3xl font-bold tracking-tight">Verify an Invoice</h1>
            <p className="mt-2 text-muted-foreground">Scan the QR on your bill, or enter your invoice/order number to confirm it's genuine and download the official invoice.</p>
          </div>

          <GlassCard level={3} className="p-6">
            <form onSubmit={(e) => { e.preventDefault(); verify(code, kind); }} className="space-y-3">
              <div className="flex gap-2 rounded-xl glass-1 p-1 text-sm">
                <button type="button" onClick={() => setKind("order")} className={`flex-1 rounded-lg px-3 py-1.5 transition ${kind === "order" ? "bg-primary/20 text-foreground" : "text-muted-foreground"}`}>Order number</button>
                <button type="button" onClick={() => setKind("inv")} className={`flex-1 rounded-lg px-3 py-1.5 transition ${kind === "inv" ? "bg-primary/20 text-foreground" : "text-muted-foreground"}`}>Invoice number</button>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1"><GlassInput label={kind === "inv" ? "Invoice number" : "Order number"} icon={<Search />} value={code} onChange={(e) => setCode(e.target.value)} placeholder={kind === "inv" ? "INV-ORD-1001" : "ORD-1001"} /></div>
                <GlassButton type="submit" loading={loading} size="lg">Verify</GlassButton>
              </div>
            </form>
          </GlassCard>

          {loading && (
            <div className="mt-6 flex items-center justify-center gap-2 text-muted-foreground"><Loader2 className="size-5 animate-spin" /> Verifying…</div>
          )}

          {error && <GlassCard className="mt-6 p-6 text-center text-sm text-destructive">{error}</GlassCard>}

          {result && !result.verified && (
            <GlassCard className="mt-6 p-8 text-center animate-fade-in">
              <div className="mx-auto mb-3 grid size-16 place-items-center rounded-2xl bg-destructive/15 text-destructive ring-1 ring-destructive/30">
                <ShieldAlert className="size-8" />
              </div>
              <h2 className="text-xl font-bold text-destructive">Not verified</h2>
              <p className="mt-2 text-sm text-muted-foreground">{result.message || "We couldn't match this document to a genuine invoice."}</p>
            </GlassCard>
          )}

          {inv && (
            <GlassCard className="mt-6 p-6 animate-fade-in">
              <div className="flex flex-col items-center text-center">
                <div className="mb-3 grid size-16 place-items-center rounded-2xl bg-success/15 text-success ring-1 ring-success/30">
                  <ShieldCheck className="size-8" />
                </div>
                <h2 className="text-xl font-bold text-success">Verified ✓ Genuine invoice</h2>
                <p className="mt-1 text-sm text-muted-foreground">{result.message}</p>
              </div>

              <div className="mt-6 space-y-2 rounded-xl bg-white/[0.03] p-4 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Invoice</span><span className="font-semibold">{inv.invoiceNumber}</span></div>
                {inv.orderNumber && <div className="flex justify-between"><span className="text-muted-foreground">Order</span><span className="font-medium">{inv.orderNumber}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Customer</span><span className="font-medium">{inv.customer?.name ?? "Walk-in"}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="font-medium">{inv.status}</span></div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-base font-bold"><span>Total</span><span className="text-gradient">{money(inv.total)}</span></div>
              </div>

              <GlassButton className="mt-5 w-full" onClick={() => downloadInvoicePDF(inv)}>
                <Download className="size-4" /> Download Official Invoice (PDF)
              </GlassButton>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Need help? <Link href="/faq" className="text-primary hover:underline">Visit our FAQ</Link> or contact support.
              </p>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <React.Suspense fallback={<div className="storefront grid min-h-screen place-items-center"><Loader2 className="size-8 animate-spin text-primary" /></div>}>
      <VerifyInner />
    </React.Suspense>
  );
}
