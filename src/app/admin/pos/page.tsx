"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Search, Plus, Minus, Trash2, ShoppingCart, CreditCard, Package, Receipt, Pause, RotateCcw, Percent, User, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { EmptyState } from "@/components/ui/primitives";
import { formatMoney } from "@/lib/utils";
import { downloadPOSReceipt } from "@/lib/pdf";
import { apiPost } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

interface CartLine { productId: string; name: string; unitPrice: number; quantity: number; stock: number; image?: string | null; }
const PAYMENTS = ["CASH", "EASYPAISA", "JAZZCASH", "COD", "BANK"];
const QUICK_CASH = [500, 1000, 2000, 5000];

export default function POSPage() {
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState("");
  const { data } = useSWR(`/api/products?q=${encodeURIComponent(q)}&status=ACTIVE`);
  const { data: custRes } = useSWR("/api/customers");
  const products = (data?.data ?? []) as any[];
  const customers = custRes?.data ?? [];

  // Category tabs derived from the loaded products.
  const categories = React.useMemo(() => {
    const set = new Map<string, string>();
    for (const p of products) if (p.category?.name) set.set(p.category.slug, p.category.name);
    return [...set.entries()].map(([slug, name]) => ({ slug, name }));
  }, [products]);
  const shown = cat ? products.filter((p) => p.category?.slug === cat) : products;

  const [cart, setCart] = React.useState<CartLine[]>([]);
  const [held, setHeld] = React.useState<CartLine[][]>([]);
  const [discount, setDiscount] = React.useState(0);
  const [taxRate, setTaxRate] = React.useState(17);
  const [customerId, setCustomerId] = React.useState("");
  const [payOpen, setPayOpen] = React.useState(false);
  const [paymentMethod, setPaymentMethod] = React.useState("CASH");
  const [amountPaid, setAmountPaid] = React.useState(0);
  const [processing, setProcessing] = React.useState(false);
  const [receipt, setReceipt] = React.useState<any>(null);
  const [printing, setPrinting] = React.useState(false);
  async function printReceipt() {
    setPrinting(true);
    try { await downloadPOSReceipt(receipt); } finally { setTimeout(() => setPrinting(false), 400); }
  }
  const searchRef = React.useRef<HTMLInputElement>(null);

  function add(p: any) {
    if (p.totalStock <= 0) { toast.error("Out of stock"); return; }
    setCart((c) => {
      const ex = c.find((l) => l.productId === p.id);
      if (ex) {
        if (ex.quantity >= ex.stock) { toast.error("Reached available stock"); return c; }
        return c.map((l) => l.productId === p.id ? { ...l, quantity: l.quantity + 1 } : l);
      }
      return [...c, { productId: p.id, name: p.name, unitPrice: p.sellingPrice, quantity: 1, stock: p.totalStock, image: p.primaryImage }];
    });
  }
  function setQty(id: string, delta: number) {
    setCart((c) => c.map((l) => l.productId === id ? { ...l, quantity: Math.max(1, Math.min(l.stock, l.quantity + delta)) } : l));
  }
  function removeLine(id: string) { setCart((c) => c.filter((l) => l.productId !== id)); }

  const subtotal = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const discountAmt = Math.round(discount * 100);
  const tax = Math.round(Math.max(0, subtotal - discountAmt) * (taxRate / 100));
  const total = Math.max(0, subtotal - discountAmt + tax);
  const itemCount = cart.reduce((s, l) => s + l.quantity, 0);

  function openPay() {
    if (!cart.length) { toast.error("Cart is empty"); return; }
    setAmountPaid(Math.round(total / 100));
    setPaymentMethod("CASH");
    setPayOpen(true);
  }
  function holdSale() {
    if (!cart.length) return;
    setHeld((h) => [...h, cart]); setCart([]); setDiscount(0);
    toast.success("Sale held");
  }
  function resumeSale(i: number) {
    setCart(held[i]); setHeld((h) => h.filter((_, idx) => idx !== i));
    toast.success("Sale resumed");
  }

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "F2") { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === "F9") { e.preventDefault(); if (!payOpen) openPay(); }
      else if (e.key === "Escape" && payOpen) setPayOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payOpen, cart, total]);

  async function checkout() {
    setProcessing(true);
    const res = await apiPost("/api/pos/checkout", {
      items: cart.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice, name: l.name })),
      customerId: customerId || null,
      discount: discountAmt, taxRate, paymentMethod,
      amountPaid: Math.round(amountPaid * 100),
    });
    setProcessing(false);
    if (res) {
      setReceipt(res); setPayOpen(false);
      setCart([]); setDiscount(0); setCustomerId("");
      mutate(`/api/products?q=${encodeURIComponent(q)}&status=ACTIVE`);
      mutate("/api/dashboard");
      toast.success("Sale completed!");
    }
  }

  const change = amountPaid * 100 - total;

  return (
    <div className="grid h-[calc(100vh-8rem)] gap-4 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px]">
      {/* ---- Left: catalogue ---- */}
      <div className="flex min-h-0 flex-col">
        {/* Search + category tabs */}
        <div className="mb-3 flex flex-col gap-3">
          <div className="relative">
            <ScanLine className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input ref={searchRef} autoFocus value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Search or scan barcode…   (F2 search · F9 charge)"
              className="glass-input-surface h-12 w-full rounded-xl pl-10 pr-3 text-sm outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/30" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button onClick={() => setCat("")} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition", !cat ? "bg-primary text-primary-foreground" : "glass-2 text-muted-foreground hover:text-foreground")}>All</button>
            {categories.map((c) => (
              <button key={c.slug} onClick={() => setCat(c.slug)} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition", cat === c.slug ? "bg-primary text-primary-foreground" : "glass-2 text-muted-foreground hover:text-foreground")}>{c.name}</button>
            ))}
          </div>
        </div>

        {/* Product grid */}
        <div className="grid flex-1 grid-cols-2 content-start gap-3 overflow-y-auto pb-2 pr-1 sm:grid-cols-3 xl:grid-cols-4">
          {shown.length === 0 ? (
            <div className="col-span-full grid place-items-center py-16"><EmptyState icon={<Package />} title="No products found" description="Try another search or category." /></div>
          ) : shown.map((p: any) => (
            <button key={p.id} onClick={() => add(p)} disabled={p.totalStock <= 0}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-[hsl(var(--border))] bg-white text-left transition hover:border-primary/50 hover:shadow-[0_10px_30px_-14px_rgba(15,23,42,.22)] disabled:cursor-not-allowed disabled:opacity-50">
              <div className="relative aspect-square w-full overflow-hidden bg-[#fafafb]">
                {p.primaryImage ? <img src={p.primaryImage} alt="" className="size-full object-contain p-3 transition-transform duration-500 group-hover:scale-[1.05]" /> : <div className="grid size-full place-items-center"><Package className="size-8 text-muted-foreground" /></div>}
                <span className={cn("absolute left-2 top-2 rounded-md px-1.5 py-0.5 text-[10px] font-semibold", p.totalStock <= 0 ? "bg-destructive text-white" : p.totalStock <= 5 ? "bg-warning text-white" : "bg-white/90 text-muted-foreground ring-1 ring-[hsl(var(--border))]")}>
                  {p.totalStock <= 0 ? "Out of stock" : `${p.totalStock} left`}
                </span>
                <span className="pointer-events-none absolute inset-x-2 bottom-2 translate-y-2 rounded-lg bg-primary py-1.5 text-center text-[11px] font-semibold text-primary-foreground opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                  <Plus className="mr-0.5 inline size-3" /> Add to cart
                </span>
              </div>
              <div className="border-t border-[hsl(var(--border))] p-3">
                <p className="line-clamp-1 text-[13px] font-medium leading-tight text-foreground">{p.name}</p>
                <span className="mt-1 block text-sm font-semibold text-primary">{formatMoney(p.sellingPrice)}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ---- Right: cart ---- */}
      <div className="glass-3 flex min-h-0 flex-col rounded-2xl">
        {/* header */}
        <div className="flex items-center justify-between border-b border-[hsl(var(--border))] p-4">
          <div>
            <h2 className="flex items-center gap-2 font-semibold"><ShoppingCart className="size-4 text-primary" /> Current Sale</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{itemCount} item{itemCount !== 1 ? "s" : ""}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={holdSale} disabled={!cart.length} title="Hold sale" className="grid size-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"><Pause className="size-4" /></button>
            {cart.length > 0 && <button onClick={() => { setCart([]); setDiscount(0); }} title="Clear" className="grid size-8 place-items-center rounded-lg text-destructive transition hover:bg-destructive/10"><Trash2 className="size-4" /></button>}
          </div>
        </div>

        {/* held sales */}
        {held.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-b border-[hsl(var(--border))] px-4 py-2">
            {held.map((_, i) => (
              <button key={i} onClick={() => resumeSale(i)} className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-medium text-warning transition hover:bg-warning/25">
                <RotateCcw className="size-3" /> Held #{i + 1}
              </button>
            ))}
          </div>
        )}

        {/* lines */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {cart.length === 0 ? (
            <div className="grid h-full place-items-center">
              <div className="text-center">
                <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><ShoppingCart className="size-6" /></span>
                <p className="text-sm font-medium">No items yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Tap a product to start a sale</p>
              </div>
            </div>
          ) : cart.map((l) => (
            <div key={l.productId} className="flex items-center gap-3 rounded-xl border border-[hsl(var(--border))] bg-white p-2.5">
              <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-white">
                {l.image ? <img src={l.image} alt="" className="size-full object-cover" /> : <div className="grid size-full place-items-center"><Package className="size-4 text-muted-foreground" /></div>}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{l.name}</p>
                <p className="text-xs text-muted-foreground">{formatMoney(l.unitPrice)} × {l.quantity} = <span className="font-semibold text-foreground/80">{formatMoney(l.unitPrice * l.quantity)}</span></p>
              </div>
              <div className="flex items-center gap-0.5 rounded-lg border border-[hsl(var(--border))] p-0.5">
                <button onClick={() => setQty(l.productId, -1)} className="press grid size-7 place-items-center rounded-md hover:bg-muted"><Minus className="size-3.5" /></button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums">{l.quantity}</span>
                <button onClick={() => setQty(l.productId, 1)} className="press grid size-7 place-items-center rounded-md hover:bg-muted"><Plus className="size-3.5" /></button>
              </div>
              <button onClick={() => removeLine(l.productId)} className="press text-muted-foreground transition hover:text-destructive"><Trash2 className="size-4" /></button>
            </div>
          ))}
        </div>

        {/* footer */}
        <div className="space-y-3 border-t border-[hsl(var(--border))] p-4">
          <GlassSelect value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Walk-in customer</option>
            {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </GlassSelect>
          <div className="grid grid-cols-2 gap-2">
            <GlassInput label="Discount (Rs)" type="number" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
            <GlassInput label="Tax (%)" type="number" value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} />
          </div>
          <div className="space-y-1.5 rounded-xl bg-muted p-3 text-sm">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{formatMoney(subtotal)}</span></div>
            {discountAmt > 0 && <div className="flex justify-between text-muted-foreground"><span>Discount</span><span className="tabular-nums text-success">−{formatMoney(discountAmt)}</span></div>}
            <div className="flex justify-between text-muted-foreground"><span>Tax ({taxRate}%)</span><span className="tabular-nums">{formatMoney(tax)}</span></div>
            <div className="flex items-center justify-between border-t border-[hsl(var(--border))] pt-2 text-base font-bold"><span>Total</span><span className="text-primary text-lg tabular-nums">{formatMoney(total)}</span></div>
          </div>
          <GlassButton className="w-full" size="lg" onClick={openPay} disabled={!cart.length}><CreditCard className="size-4" /> Charge {formatMoney(total)}</GlassButton>
        </div>
      </div>

      {/* Payment modal */}
      <GlassModal open={payOpen} onOpenChange={setPayOpen} title="Take Payment" size="sm"
        footer={<><GlassButton variant="ghost" onClick={() => setPayOpen(false)}>Cancel</GlassButton><GlassButton loading={processing} disabled={paymentMethod === "CASH" && change < 0} onClick={checkout}>Complete Sale</GlassButton></>}>
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary/20 to-secondary/10 p-5 text-center ring-1 ring-primary/20">
            <p className="text-sm text-muted-foreground">Amount due</p>
            <p className="text-3xl font-bold text-primary tabular-nums">{formatMoney(total)}</p>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Payment method</p>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENTS.map((m) => (
                <button key={m} onClick={() => setPaymentMethod(m)}
                  className={cn("press rounded-xl border px-2 py-2.5 text-xs font-semibold transition", paymentMethod === m ? "border-primary bg-primary/20 text-foreground shadow-glow-sm" : "border-white/10 text-muted-foreground hover:border-primary/30 hover:bg-muted")}>
                  {m}
                </button>
              ))}
            </div>
          </div>
          <GlassInput label="Amount received (Rs)" type="number" value={amountPaid} onChange={(e) => setAmountPaid(Number(e.target.value))} />
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setAmountPaid(Math.round(total / 100))} className="rounded-lg bg-muted px-2.5 py-1 text-xs transition hover:bg-muted">Exact</button>
            {QUICK_CASH.map((v) => (
              <button key={v} onClick={() => setAmountPaid(v)} className="rounded-lg bg-muted px-2.5 py-1 text-xs transition hover:bg-muted">Rs {v.toLocaleString()}</button>
            ))}
          </div>
          {change >= 0 ? (
            <div className="flex items-center justify-between rounded-lg bg-success/10 px-3 py-2 text-sm"><span className="text-muted-foreground">Change</span><span className="font-bold text-success tabular-nums">{formatMoney(change)}</span></div>
          ) : paymentMethod === "CASH" ? (
            <p className="text-sm text-destructive">Short by {formatMoney(-change)}</p>
          ) : null}
        </div>
      </GlassModal>

      {/* Receipt modal */}
      <GlassModal open={!!receipt} onOpenChange={() => setReceipt(null)} title="Sale Complete" size="sm"
        footer={<><GlassButton variant="secondary" loading={printing} onClick={printReceipt}><Receipt className="size-4" /> Print receipt</GlassButton><GlassButton onClick={() => setReceipt(null)}>New sale</GlassButton></>}>
        {receipt && (
          <div className="space-y-2 text-sm">
            <div className="mb-1 grid place-items-center py-2 text-center">
              <span className="mb-2 grid size-12 place-items-center rounded-full bg-success/15 text-success"><Receipt className="size-6" /></span>
              <p className="font-bold">OmniRetail Pakistan</p>
              <p className="text-xs text-muted-foreground">Receipt {receipt.receiptNumber}</p>
            </div>
            <div className="border-y border-white/10 py-2">
              {receipt.items.map((i: any) => (
                <div key={i.id} className="flex justify-between py-0.5"><span>{i.quantity}× {i.name}</span><span className="tabular-nums">{formatMoney(i.total)}</span></div>
              ))}
            </div>
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{formatMoney(receipt.subtotal)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Tax</span><span className="tabular-nums">{formatMoney(receipt.tax)}</span></div>
            <div className="flex justify-between font-bold"><span>Total</span><span className="tabular-nums">{formatMoney(receipt.total)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Paid ({receipt.paymentMethod})</span><span className="tabular-nums">{formatMoney(receipt.amountPaid)}</span></div>
            <div className="flex justify-between text-success"><span>Change</span><span className="tabular-nums">{formatMoney(receipt.changeDue)}</span></div>
          </div>
        )}
      </GlassModal>
    </div>
  );
}
