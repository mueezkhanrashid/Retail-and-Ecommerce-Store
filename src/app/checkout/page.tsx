"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Truck, ShieldCheck, Package, Sparkles, Lock, RotateCcw, UserPlus, X, Pencil, MapPin, Phone, Mail, User, Download, Ticket, Wallet, Gift } from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { FreeShippingBar } from "@/components/storefront/free-shipping-bar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { cn } from "@/lib/utils";
import { useCart, getSessionKey } from "@/hooks/use-cart";
import { useCurrency } from "@/components/currency-provider";
import { apiPost } from "@/hooks/use-api";
import { computeTotals, estimatedDelivery } from "@/lib/shipping";
import { downloadBill } from "@/lib/pdf";

const PAYMENTS = [
  { key: "COD", label: "Cash on Delivery" },
  { key: "EASYPAISA", label: "Easypaisa" },
  { key: "JAZZCASH", label: "JazzCash" },
  { key: "BANK", label: "Bank Transfer" },
];

export default function CheckoutPage() {
  const cart = useCart();
  const router = useRouter();
  const { money } = useCurrency();
  const { status } = useSession();
  const [form, setForm] = React.useState<any>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pm, setPm] = React.useState("COD");
  const [placing, setPlacing] = React.useState(false);
  const [done, setDone] = React.useState<any>(null);
  const [review, setReview] = React.useState(false);
  const [couponInput, setCouponInput] = React.useState("");
  const [coupon, setCoupon] = React.useState<{ code: string; discount: number; freeShipping: boolean } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = React.useState(false);
  const [walletBalance, setWalletBalance] = React.useState(0);
  const [useCredit, setUseCredit] = React.useState(false);
  // Manual-payment account details (Easypaisa/JazzCash/Bank) shown to the buyer.
  const [payAccounts, setPayAccounts] = React.useState<Record<string, { number: string; name: string }>>({});
  const [proofUrl, setProofUrl] = React.useState("");
  const [proofUploading, setProofUploading] = React.useState(false);
  const [payRef, setPayRef] = React.useState("");
  // Buy-on-credit standing for the signed-in customer (admin-granted limit).
  const [creditInfo, setCreditInfo] = React.useState<{ enabled: boolean; available: number } | null>(null);
  const proofRef = React.useRef<HTMLInputElement>(null);
  // Saved addresses (address book) for signed-in customers + delivery extras.
  const [savedAddresses, setSavedAddresses] = React.useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = React.useState<string>("");
  const [deliveryInstructions, setDeliveryInstructions] = React.useState("");
  const [isGift, setIsGift] = React.useState(false);
  const [giftMessage, setGiftMessage] = React.useState("");

  // Load the wallet balance + credit standing + saved addresses for signed-in customers.
  React.useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/account/wallet").then((r) => r.json()).then((j) => { if (j?.ok) setWalletBalance(j.data.balance || 0); }).catch(() => {});
    fetch("/api/account/credit").then((r) => r.json()).then((j) => { if (j?.ok) setCreditInfo({ enabled: j.data.enabled, available: j.data.available }); }).catch(() => {});
    fetch("/api/account/addresses").then((r) => r.json()).then((j) => {
      if (j?.ok && Array.isArray(j.data) && j.data.length) {
        setSavedAddresses(j.data);
        const def = j.data.find((a: any) => a.isDefault) || j.data[0];
        setSelectedAddressId(def.id);
        setForm((f: any) => ({ ...f, name: def.name, phone: def.phone, address: def.address, city: def.city }));
      }
    }).catch(() => {});
  }, [status]);

  // Apply a chosen saved address to the form.
  function pickAddress(id: string) {
    setSelectedAddressId(id);
    if (id === "new") { setForm((f: any) => ({ ...f, name: "", phone: "", address: "", city: "" })); return; }
    const a = savedAddresses.find((x) => x.id === id);
    if (a) setForm((f: any) => ({ ...f, name: a.name, phone: a.phone, address: a.address, city: a.city }));
  }

  // Load the manual-payment account details once.
  React.useEffect(() => {
    fetch("/api/payment-accounts").then((r) => r.json()).then((j) => { if (j?.ok) setPayAccounts(j.data); }).catch(() => {});
  }, []);

  async function uploadProof(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const r = await fetch("/api/payment-proof/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (j.ok) { setProofUrl(j.data.url); toast.success("Screenshot uploaded"); }
      else toast.error(j.error || "Upload failed");
    } catch { toast.error("Upload failed"); }
    setProofUploading(false);
  }

  const manualMethods = ["EASYPAISA", "JAZZCASH", "BANK"];
  const isManual = manualMethods.includes(pm);
  const isCreditPay = pm === "CREDIT";

  const base = computeTotals(cart.total);
  // Fold an applied coupon into the totals (discount off subtotal; free shipping).
  const discount = coupon ? Math.min(coupon.discount, base.subtotal) : 0;
  const taxable = Math.max(0, base.subtotal - discount);
  const freeShip = base.freeShipping || !!coupon?.freeShipping;
  const shippingCost = cart.total > 0 && !freeShip ? base.shipping || 25000 : 0;
  const taxAmt = Math.round(taxable * 0.17);
  const grandBeforeCredit = taxable + taxAmt + (freeShip ? 0 : shippingCost);
  // Store credit (wallet) — only for signed-in customers.
  const creditApplied = useCredit ? Math.min(walletBalance, grandBeforeCredit) : 0;
  const t = {
    ...base,
    discount,
    shipping: freeShip ? 0 : shippingCost,
    freeShipping: freeShip,
    tax: taxAmt,
    creditApplied,
    grand: grandBeforeCredit - creditApplied,
  };
  const paymentLabel = PAYMENTS.find((p) => p.key === pm)?.label ?? pm;

  async function applyCoupon() {
    const code = couponInput.trim();
    if (!code) return;
    setApplyingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: cart.total }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setCoupon({ code: json.data.code, discount: json.data.discount, freeShipping: json.data.freeShipping });
        toast.success(`Promo code ${json.data.code} applied!`);
      } else {
        setCoupon(null);
        toast.error(json.error || "Invalid promo code");
      }
    } catch { toast.error("Could not validate code"); }
    setApplyingCoupon(false);
  }
  function removeCoupon() { setCoupon(null); setCouponInput(""); }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name || form.name.trim().length < 2) e.name = "Please enter your full name";
    if (!form.phone || !/^0?\d{9,12}$/.test((form.phone || "").replace(/[\s-]/g, ""))) e.phone = "Enter a valid phone number";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Enter a valid email";
    if (!form.address || form.address.trim().length < 5) e.address = "Please enter your delivery address";
    if (!form.city || form.city.trim().length < 2) e.city = "Please enter your city";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // Step 1: validate the form, then open the confirmation review modal.
  function openReview() {
    if (!validate()) { toast.error("Please fix the highlighted fields"); return; }
    setReview(true);
  }

  // Persist the cart + contact so we can send an abandoned-cart reminder if the
  // shopper leaves without completing. Best-effort, fired once a valid email exists.
  function saveCartForReminder() {
    const email = (form.email || "").trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || cart.cart.length === 0) return;
    fetch("/api/cart/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionKey: getSessionKey(),
        email,
        name: form.name || null,
        phone: form.phone || null,
        items: cart.cart.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      }),
    }).catch(() => {});
  }

  // Step 2: user confirmed in the review modal — actually place the order.
  async function confirmOrder() {
    // Manual payment methods need a proof screenshot before we can accept it.
    if (isManual && t.grand > 0 && !proofUrl) {
      toast.error("Please upload your payment screenshot first.");
      setReview(false);
      return;
    }
    setPlacing(true);
    const res = await apiPost("/api/checkout", {
      items: cart.cart.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      customer: form,
      paymentMethod: pm,
      couponCode: coupon?.code,
      useStoreCredit: creditApplied > 0,
      paymentProof: proofUrl || undefined,
      paymentRef: payRef || undefined,
      deliveryInstructions: deliveryInstructions.trim() || undefined,
      isGift,
      giftMessage: isGift ? (giftMessage.trim() || undefined) : undefined,
    });
    setPlacing(false);
    if (res) {
      // Mark the saved cart converted so no reminder is sent.
      fetch(`/api/cart/save?sessionKey=${encodeURIComponent(getSessionKey())}`, { method: "DELETE" }).catch(() => {});
      setReview(false); setDone(res); cart.clear();
    }
  }

  if (done) {
    const showCreateAccount = status !== "authenticated" && form.email;
    return (
      <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
        <div className="container relative z-10 grid place-items-center py-20">
          <GlassCard level={3} className="max-w-md p-8 text-center scale-in">
            <div className="relative mx-auto mb-4 grid size-20 place-items-center">
              <span className="absolute inset-0 rounded-full bg-success/20 blur-xl" />
              <CheckCircle2 className="relative size-16 text-success" />
            </div>
            <h1 className="text-2xl font-bold">Order Placed! 🎉</h1>
            <p className="mt-2 text-muted-foreground">Your order <span className="font-semibold text-foreground">{done.orderNumber}</span> has been received.</p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full glass-1 px-3 py-1.5 text-sm"><Truck className="size-4 text-primary" /> Tracking: <span className="font-semibold">{done.trackingCode}</span></div>
            <div className="mt-2 text-sm text-muted-foreground">Estimated delivery: <span className="font-medium text-foreground">{estimatedDelivery()}</span></div>

            {done.paymentStatus === "AWAITING_CONFIRMATION" && (
              <div className="mt-4 rounded-xl border border-warning/30 bg-warning/[0.08] p-3 text-left text-sm text-warning">
                <p className="font-medium">Payment awaiting confirmation</p>
                <p className="mt-0.5 text-xs">We've received your payment screenshot. Your order will be confirmed once we verify it — track its progress in your account.</p>
              </div>
            )}
            {done.paymentStatus === "CREDIT" && (
              <div className="mt-4 rounded-xl border border-primary/20 bg-primary/[0.08] p-3 text-left text-sm">
                <p className="font-medium">Added to your store credit</p>
                <p className="mt-0.5 text-xs text-muted-foreground">This order was placed on credit. You can pay it off anytime from your account.</p>
              </div>
            )}

            {showCreateAccount && (
              <div className="mt-5 rounded-xl border border-primary/20 bg-primary/[0.06] p-4 text-left">
                <p className="flex items-center gap-2 text-sm font-medium"><UserPlus className="size-4 text-primary" /> Save time next order</p>
                <p className="mt-1 text-xs text-muted-foreground">Create an account with {form.email} to track orders & check out faster.</p>
                <Link href={`/register?email=${encodeURIComponent(form.email)}`}>
                  <GlassButton variant="secondary" size="sm" className="mt-3 w-full">Create account</GlassButton>
                </Link>
              </div>
            )}

            <GlassButton
              className="mt-5 w-full"
              onClick={() => downloadBill(done, { estimatedDelivery: estimatedDelivery() })}
            >
              <Download className="size-4" /> Download Bill
            </GlassButton>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Your bill has a QR code — scan it anytime to verify &amp; download your official invoice.
            </p>

            <div className="mt-3 flex gap-3">
              <GlassButton variant="ghost" className="flex-1" onClick={() => router.push("/shop")}>Continue Shopping</GlassButton>
              <GlassButton className="flex-1" onClick={() => router.push(`/track?code=${done.trackingCode}`)}>Track Order</GlassButton>
            </div>
          </GlassCard>
        </div>
      </div>
    );
  }

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 py-8">
        <div className="mb-6 rise-in">
          <h1 className="text-3xl font-bold tracking-tight">Secure <span className="text-gradient">Checkout</span></h1>
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="grid size-5 place-items-center rounded-full bg-success text-[10px] font-bold text-white">✓</span> Cart</span>
            <span className="h-px w-6 bg-primary/50" />
            <span className="flex items-center gap-1.5 font-semibold text-foreground"><span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">2</span> Details</span>
            <span className="h-px w-6 bg-white/15" />
            <span className="flex items-center gap-1.5"><span className="grid size-5 place-items-center rounded-full bg-white/10 text-[10px] font-bold">3</span> Done</span>
          </div>
        </div>

        {cart.cart.length === 0 ? (
          <GlassCard className="p-10 text-center text-muted-foreground">Your cart is empty. <Link href="/shop" className="text-primary hover:underline">Browse products</Link>.</GlassCard>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <div className="space-y-4">
              {status !== "authenticated" && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm">
                  <span className="text-muted-foreground">Checking out as a <span className="font-medium text-foreground">guest</span> — no account needed.</span>
                  <Link href="/login?callbackUrl=/checkout" className="shrink-0 text-primary hover:underline">Sign in</Link>
                </div>
              )}

              <GlassCard className="p-6">
                <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><Truck className="size-5 text-primary" /> Shipping Details</h2>

                {/* Saved address book (signed-in customers) */}
                {savedAddresses.length > 0 && (
                  <div className="mb-4 space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Deliver to a saved address</p>
                    <div className="flex flex-wrap gap-2">
                      {savedAddresses.map((a) => (
                        <button key={a.id} type="button" onClick={() => pickAddress(a.id)}
                          className={cn("press rounded-xl border px-3 py-2 text-left text-xs transition", selectedAddressId === a.id ? "border-primary bg-primary/10" : "border-white/10 hover:border-primary/30")}>
                          <span className="flex items-center gap-1.5 font-semibold">{a.label}{a.isDefault && <span className="rounded-full bg-primary/20 px-1.5 text-[9px] text-primary">Default</span>}</span>
                          <span className="mt-0.5 block max-w-[180px] truncate text-muted-foreground">{a.address}, {a.city}</span>
                        </button>
                      ))}
                      <button type="button" onClick={() => pickAddress("new")}
                        className={cn("press rounded-xl border border-dashed px-3 py-2 text-xs transition", selectedAddressId === "new" ? "border-primary bg-primary/10" : "border-white/15 hover:border-primary/30")}>
                        + New address
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <GlassInput label="Full Name *" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
                  <GlassInput label="Phone *" value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errors.phone} placeholder="03XX XXXXXXX" />
                  <GlassInput label="Email (optional)" type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} onBlur={saveCartForReminder} error={errors.email} placeholder="for order updates" />
                  <GlassInput label="City *" value={form.city ?? ""} onChange={(e) => setForm({ ...form, city: e.target.value })} error={errors.city} />
                  <div className="sm:col-span-2"><GlassInput label="Address *" value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} error={errors.address} /></div>
                </div>

                {/* Delivery instructions + gift */}
                <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Delivery instructions (optional)</label>
                    <textarea value={deliveryInstructions} onChange={(e) => setDeliveryInstructions(e.target.value)} rows={2}
                      placeholder="e.g. Leave at the door, call before arriving, ring the bell…"
                      className="glass-input-surface w-full rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} className="size-4 accent-[hsl(var(--primary))]" />
                    <Gift className="size-4 text-primary" /> This is a gift
                  </label>
                  {isGift && (
                    <textarea value={giftMessage} onChange={(e) => setGiftMessage(e.target.value)} rows={2}
                      placeholder="Add a gift message (shown on the slip, prices hidden)…"
                      className="glass-input-surface w-full rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
                  )}
                </div>
              </GlassCard>

              <GlassCard className="p-6">
                <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-5 text-primary" /> Payment Method</h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PAYMENTS.map((m) => (
                    <button key={m.key} onClick={() => { setPm(m.key); setProofUrl(""); setPayRef(""); }} className={cn("press rounded-xl border px-3 py-3 text-sm font-semibold transition", pm === m.key ? "border-primary bg-primary/20 text-foreground shadow-glow-sm" : "border-white/10 text-muted-foreground hover:border-primary/30 hover:bg-white/5")}>{m.label}</button>
                  ))}
                  {creditInfo?.enabled && (
                    <button onClick={() => { setPm("CREDIT"); setProofUrl(""); }} className={cn("press col-span-2 rounded-xl border px-3 py-3 text-sm font-semibold transition sm:col-span-4", pm === "CREDIT" ? "border-primary bg-primary/20 text-foreground shadow-glow-sm" : "border-white/10 text-muted-foreground hover:border-primary/30 hover:bg-white/5")}>
                      Buy on Credit · <span className="text-primary">Rs {(creditInfo.available / 100).toLocaleString()} available</span>
                    </button>
                  )}
                </div>

                {/* Manual payment: show account details + require a proof screenshot */}
                {isManual && (
                  <div className="mt-4 space-y-3 rounded-xl border border-primary/20 bg-primary/[0.04] p-4">
                    {payAccounts[pm]?.number ? (
                      <div className="rounded-lg bg-white/[0.04] p-3">
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">Send your payment to</p>
                        <div className="mt-1.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-mono text-lg font-bold tracking-wide">{payAccounts[pm].number}</p>
                            <p className="text-sm text-muted-foreground">{payAccounts[pm].name} · {paymentLabel}</p>
                          </div>
                          <button type="button" onClick={() => { navigator.clipboard?.writeText(payAccounts[pm].number); toast.success("Account number copied"); }}
                            className="press shrink-0 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/10">Copy</button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-warning">Account details aren't configured yet — please choose Cash on Delivery or contact us.</p>
                    )}
                    <ol className="ml-4 list-decimal space-y-1 text-xs text-muted-foreground">
                      <li>Open your {paymentLabel} app and send <span className="font-semibold text-foreground">{money(t.grand)}</span> to the account above.</li>
                      <li>Take a screenshot of the successful payment.</li>
                      <li>Upload it below, then place your order — we'll confirm it shortly.</li>
                    </ol>
                    <input ref={proofRef} type="file" accept="image/*" onChange={uploadProof} className="hidden" />
                    <div className="flex flex-wrap items-center gap-3">
                      <GlassButton type="button" variant="secondary" size="sm" loading={proofUploading} onClick={() => proofRef.current?.click()}>
                        <Download className="size-4 rotate-180" /> {proofUrl ? "Replace screenshot" : "Upload payment screenshot"}
                      </GlassButton>
                      {proofUrl && <span className="inline-flex items-center gap-1 text-xs text-success"><CheckCircle2 className="size-4" /> Screenshot attached</span>}
                    </div>
                    {proofUrl && <img src={proofUrl} alt="Payment proof" className="max-h-40 rounded-lg ring-1 ring-white/10" />}
                    <GlassInput label="Transaction ID / reference (optional)" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. TID 123456789" />
                  </div>
                )}

                {/* Buy on credit */}
                {isCreditPay && (
                  <div className="mt-4 space-y-2 rounded-xl border border-primary/20 bg-primary/[0.04] p-4 text-sm">
                    <p className="flex items-center gap-2 font-medium"><Wallet className="size-4 text-primary" /> Buy now, pay later</p>
                    <p className="text-xs text-muted-foreground">This order's total will be added to your credit balance. You can pay it off in installments from your account. Available credit: <span className="font-semibold text-foreground">Rs {((creditInfo?.available ?? 0) / 100).toLocaleString()}</span>.</p>
                  </div>
                )}

                {pm === "COD" && (
                  <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/[0.03] p-3 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-success" /> Pay in cash when your order arrives. Available nationwide.</div>
                )}
              </GlassCard>
            </div>

            <GlassCard level={3} className="h-fit p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><Package className="size-5 text-primary" /> Order Summary</h2>
              <div className="mb-3"><FreeShippingBar subtotal={cart.total} /></div>
              <div className="mb-3 space-y-2.5">
                {cart.cart.map((l) => (
                  <div key={l.productId} className="flex items-center gap-3">
                    {l.image ? <img src={l.image} alt="" className="size-12 rounded-lg object-cover ring-1 ring-white/10" /> : <div className="grid size-12 place-items-center rounded-lg bg-white/10"><Package className="size-5 text-muted-foreground" /></div>}
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{l.name}</p><p className="text-xs text-muted-foreground">Qty {l.quantity}</p></div>
                    <span className="text-sm font-semibold tabular-nums">{money(l.unitPrice * l.quantity)}</span>
                  </div>
                ))}
              </div>
              {/* Promo code */}
              <div className="mt-3 border-t border-white/10 pt-3">
                {coupon ? (
                  <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 px-3 py-2 text-sm">
                    <span className="flex items-center gap-1.5 font-medium text-emerald-400"><Ticket className="size-4" /> {coupon.code}</span>
                    <button onClick={removeCoupon} className="press text-xs text-muted-foreground hover:text-foreground">Remove</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <GlassInput placeholder="Promo code" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } }} className="flex-1" />
                    <GlassButton variant="secondary" onClick={applyCoupon} loading={applyingCoupon} disabled={!couponInput.trim()}>Apply</GlassButton>
                  </div>
                )}
              </div>

              {/* Store credit */}
              {status === "authenticated" && walletBalance > 0 && (
                <label className="mt-3 flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm">
                  <span className="flex items-center gap-2"><Wallet className="size-4 text-primary" /> Use store credit ({money(walletBalance)})</span>
                  <input type="checkbox" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} className="size-4 accent-primary" />
                </label>
              )}

              <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{money(t.subtotal)}</span></div>
                {t.discount > 0 && <div className="flex justify-between text-emerald-400"><span>Discount ({coupon?.code})</span><span className="tabular-nums">−{money(t.discount)}</span></div>}
                {t.creditApplied > 0 && <div className="flex justify-between text-emerald-400"><span>Store credit</span><span className="tabular-nums">−{money(t.creditApplied)}</span></div>}
                <div className="flex justify-between text-muted-foreground"><span>Tax (17%)</span><span className="tabular-nums">{money(t.tax)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Shipping</span>{t.freeShipping ? <span className="font-medium text-success">FREE</span> : <span className="tabular-nums">{money(t.shipping)}</span>}</div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-base font-bold"><span>Total</span><span className="text-gradient text-lg tabular-nums">{money(t.grand)}</span></div>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs text-muted-foreground">
                <Truck className="size-3.5 text-primary" /> Delivery by <span className="font-medium text-foreground">{estimatedDelivery()}</span>
              </div>
              <GlassButton size="lg" className="mt-4 w-full" onClick={openReview}><Lock className="size-4" /> Review & Place Order · {money(t.grand)}</GlassButton>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">You'll confirm your order details before it's placed.</p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5 text-success" /> SSL secure</span>
                <span className="inline-flex items-center gap-1"><Lock className="size-3.5 text-primary" /> Data protected</span>
                <span className="inline-flex items-center gap-1"><RotateCcw className="size-3.5 text-primary" /> 7-day returns</span>
              </div>
            </GlassCard>
          </div>
        )}
      </div>

      {/* ============ ORDER CONFIRMATION REVIEW MODAL ============ */}
      {review && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-title"
          onClick={(e) => { if (e.target === e.currentTarget && !placing) setReview(false); }}
        >
          <GlassCard
            level={3}
            className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-b-none rounded-t-2xl p-0 scale-in sm:rounded-2xl"
          >
            {/* header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-primary/10 p-4">
              <div>
                <span className="eyebrow"><ShieldCheck className="size-3.5" /> Confirm your order</span>
                <h2 id="review-title" className="mt-1 text-lg font-bold tracking-tight">Please review before placing</h2>
              </div>
              <button
                onClick={() => !placing && setReview(false)}
                disabled={placing}
                aria-label="Close review"
                className="icon-btn press grid size-9 place-items-center rounded-xl text-muted-foreground hover:bg-white/10 hover:text-foreground disabled:opacity-40"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* scrollable body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
              {/* Items */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-sm font-semibold"><Package className="size-4 text-primary" /> Items ({cart.cart.reduce((s, l) => s + l.quantity, 0)})</p>
                  <button onClick={() => !placing && setReview(false)} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Pencil className="size-3" /> Edit</button>
                </div>
                <div className="space-y-2 rounded-xl bg-white/[0.03] p-3">
                  {cart.cart.map((l) => (
                    <div key={l.productId} className="flex items-center gap-3">
                      {l.image ? <img src={l.image} alt="" className="size-11 rounded-lg object-cover ring-1 ring-white/10" /> : <div className="grid size-11 place-items-center rounded-lg bg-white/10"><Package className="size-5 text-muted-foreground" /></div>}
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{l.name}</p><p className="text-xs text-muted-foreground">Qty {l.quantity} · {money(l.unitPrice)} each</p></div>
                      <span className="text-sm font-semibold tabular-nums">{money(l.unitPrice * l.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Shipping */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-sm font-semibold"><Truck className="size-4 text-primary" /> Ship to</p>
                  <button onClick={() => !placing && setReview(false)} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Pencil className="size-3" /> Edit</button>
                </div>
                <div className="space-y-1.5 rounded-xl bg-white/[0.03] p-3 text-sm">
                  <p className="flex items-center gap-2"><User className="size-4 shrink-0 text-muted-foreground" /> <span className="font-medium">{form.name}</span></p>
                  <p className="flex items-center gap-2 text-muted-foreground"><Phone className="size-4 shrink-0" /> {form.phone}</p>
                  {form.email && <p className="flex items-center gap-2 text-muted-foreground"><Mail className="size-4 shrink-0" /> {form.email}</p>}
                  <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" /> <span>{form.address}, {form.city}</span></p>
                </div>
              </div>

              {/* Payment */}
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><CreditCard className="size-4 text-primary" /> Payment</p>
                <div className="flex items-center justify-between rounded-xl bg-white/[0.03] p-3 text-sm">
                  <span className="font-medium">{paymentLabel}</span>
                  {pm === "COD" && <span className="chip">Pay on delivery</span>}
                </div>
              </div>

              {/* Totals */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{money(t.subtotal)}</span></div>
                {t.discount > 0 && <div className="flex justify-between text-emerald-400"><span>Discount ({coupon?.code})</span><span className="tabular-nums">−{money(t.discount)}</span></div>}
                <div className="flex justify-between text-muted-foreground"><span>Tax (17%)</span><span className="tabular-nums">{money(t.tax)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Shipping</span>{t.freeShipping ? <span className="font-medium text-success">FREE</span> : <span className="tabular-nums">{money(t.shipping)}</span>}</div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-base font-bold"><span>Total</span><span className="text-gradient text-lg tabular-nums">{money(t.grand)}</span></div>
                <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground"><Truck className="size-3.5 text-primary" /> Estimated delivery: <span className="font-medium text-foreground">{estimatedDelivery()}</span></p>
              </div>
            </div>

            {/* sticky footer actions */}
            <div className="flex shrink-0 gap-3 border-t border-white/10 p-4">
              <GlassButton variant="secondary" className="flex-1" disabled={placing} onClick={() => setReview(false)}>Go back</GlassButton>
              <GlassButton className="flex-[1.4]" loading={placing} onClick={confirmOrder}><CheckCircle2 className="size-4" /> Confirm Order · {money(t.grand)}</GlassButton>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
