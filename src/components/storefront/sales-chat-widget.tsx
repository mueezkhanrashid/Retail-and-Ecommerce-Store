"use client";

import * as React from "react";
import Link from "next/link";
import { X, Send, Sparkles, Gift, ShoppingBag, Check, Star, Package } from "lucide-react";
import { toast } from "sonner";
import { cn, formatMoney } from "@/lib/utils";

interface MatchedProduct { id: string; name: string; price: number; slug: string; image?: string | null; rating?: number; category?: string; }
interface Msg { role: "user" | "assistant"; content: string; products?: MatchedProduct[]; }

const GIFT_MODES = [
  { key: "", label: "General" },
  { key: "girlfriend", label: "Girlfriend" },
  { key: "boyfriend", label: "Boyfriend" },
  { key: "wife", label: "Wife" },
  { key: "husband", label: "Husband" },
  { key: "friend", label: "Friend" },
  { key: "parent", label: "Parent" },
  { key: "kid", label: "Kid" },
  { key: "colleague", label: "Colleague" },
];

function sessionKey() {
  if (typeof window === "undefined") return "anon";
  let k = localStorage.getItem("omni_session_key");
  if (!k) { k = "sess_" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("omni_session_key", k); }
  return k;
}

export function SalesChatWidget() {
  const [open, setOpen] = React.useState(false);
  const [giftMode, setGiftMode] = React.useState("");
  const [messages, setMessages] = React.useState<Msg[]>([
    { role: "assistant", content: "Hi! 👋 I'm Aria, your personal shopping assistant. Looking for something special, or shopping for a gift? Tell me what you need (or set a budget) and I'll find the perfect match!" },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [known, setKnown] = React.useState<Record<string, MatchedProduct>>({}); // id → product, for the draft
  const [draftOpen, setDraftOpen] = React.useState(false);
  const [cart, setCart] = React.useState<Record<string, number>>({});
  const [form, setForm] = React.useState<any>({ paymentMethod: "COD" });
  const [placing, setPlacing] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, loading]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next); setInput(""); setLoading(true);
    try {
      const res = await fetch("/api/sales-chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, sessionKey: sessionKey(), giftMode: giftMode || undefined }),
      });
      const json = await res.json();
      if (json.ok) {
        const products: MatchedProduct[] = json.data.products ?? json.data.orderIntent?.recommended ?? [];
        setMessages([...next, { role: "assistant", content: json.data.reply, products }]);
        // Register every surfaced product so it can be added to the draft order.
        if (products.length) setKnown((k) => { const n = { ...k }; for (const p of products) n[p.id] = p; return n; });
      } else {
        setMessages([...next, { role: "assistant", content: json.error || "Sorry, I had trouble there. Try again?" }]);
      }
    } catch {
      setMessages([...next, { role: "assistant", content: "Network hiccup — please try again." }]);
    }
    setLoading(false);
  }

  function addToDraft(p: MatchedProduct) {
    setKnown((k) => ({ ...k, [p.id]: p })); // remember it so the draft can price it
    setCart((c) => ({ ...c, [p.id]: (c[p.id] ?? 0) + 1 }));
    toast.success(`${p.name} added to draft order`);
    setDraftOpen(true);
  }

  // Draft items come from ANY product the user has added (inline card or list).
  const draftItems = Object.keys(cart).map((id) => known[id]).filter(Boolean) as MatchedProduct[];
  const draftTotal = draftItems.reduce((s, m) => s + m.price * (cart[m.id] ?? 0), 0);

  async function placeOrder() {
    if (!form.name || !form.phone) { toast.error("Name & phone required"); return; }
    setPlacing(true);
    try {
      const res = await fetch("/api/sales-chat/draft-order", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: draftItems.map((m) => ({ productId: m.id, quantity: cart[m.id] })), customer: form, paymentMethod: form.paymentMethod }),
      });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Order ${json.data.orderNumber} placed! 🎉`);
        setMessages((m) => [...m, { role: "assistant", content: `Done! Your order ${json.data.orderNumber} is confirmed. Tracking: ${json.data.trackingCode}. Thank you! 🛍️` }]);
        setDraftOpen(false); setCart({}); setKnown({});
      } else toast.error(json.error || "Could not place order");
    } catch { toast.error("Network error"); }
    setPlacing(false);
  }

  const quickPrompts = ["Gift under Rs 10,000", "Best headphones", "Trending now", "Something for my wife"];

  return (
    <div className="aria">
      {/* Floating launcher */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "group fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full pl-3.5 pr-4 py-3 text-white shadow-[0_12px_34px_-8px_rgba(79,70,229,.6)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-8px_rgba(79,70,229,.7)]",
        )}
        style={{ background: "linear-gradient(135deg, #6366f1, #4f46e5)" }}
        aria-label="Chat with Aria"
      >
        <span className="relative grid size-7 place-items-center">
          {!open && <span className="absolute inset-0 animate-ping rounded-full bg-white/40" style={{ animationDuration: "2.6s" }} />}
          <span className="relative grid size-7 place-items-center rounded-full bg-white/20">
            {open ? <X className="size-4" /> : <Sparkles className="size-4" />}
          </span>
        </span>
        {!open && <span className="text-[13px] font-semibold tracking-tight">Ask Aria</span>}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 flex h-[min(600px,calc(100dvh-8rem))] max-h-[calc(100dvh-8rem)] w-[calc(100vw-2.5rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-[#e7e8f0] bg-white shadow-[0_28px_70px_-18px_rgba(15,17,32,.35)] aria-pop">
          {/* Header — indigo gradient */}
          <div className="relative shrink-0 overflow-hidden px-4 py-3.5 text-white" style={{ background: "linear-gradient(135deg, #4f46e5 0%, #6366f1 55%, #7c74f2 100%)" }}>
            <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-white/10 blur-xl" />
            <div className="relative flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur"><Sparkles className="size-5 text-white" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold leading-tight text-white">Aria</p>
                <p className="flex items-center gap-1.5 text-[11px] text-white/85">
                  <span className="inline-block size-1.5 animate-pulse rounded-full bg-emerald-300" /> AI shopping assistant · online
                </p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close chat" title="Close" className="grid size-8 place-items-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white">
                <X className="size-[18px]" />
              </button>
            </div>
          </div>

          {/* Gift mode chips */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#eef0f4] bg-[#fbfbfd] px-3 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Gift className="size-3.5 shrink-0 text-[#9a9db0]" />
            {GIFT_MODES.map((g) => (
              <button key={g.key} onClick={() => setGiftMode(g.key)}
                className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition", giftMode === g.key ? "bg-[#4f46e5] text-white" : "bg-white text-[#6b6e80] ring-1 ring-[#ececf1] hover:text-[#0f1120]")}>
                {g.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#fbfbfd] p-3.5">
            {messages.map((m, i) => (
              <div key={i} className={cn("flex flex-col gap-2 aria-msg", m.role === "user" ? "items-end" : "items-start")}>
                {m.role === "assistant" && (
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#eef0fe] text-[#4f46e5]"><Sparkles className="size-3.5" /></span>
                    <div className="max-w-[16rem] whitespace-pre-wrap rounded-2xl rounded-tl-md border border-[#ececf1] bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-[#383b4d] shadow-[0_1px_2px_rgba(15,17,32,.04)]">{m.content}</div>
                  </div>
                )}
                {m.role === "user" && (
                  <div className="max-w-[16rem] whitespace-pre-wrap rounded-2xl rounded-br-md px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-[0_4px_12px_-4px_rgba(79,70,229,.5)]" style={{ background: "linear-gradient(135deg, #4f46e5, #6366f1)" }}>{m.content}</div>
                )}
                {/* Product recommendation cards */}
                {m.role === "assistant" && m.products && m.products.length > 0 && (
                  <div className="ml-8 flex w-[calc(100%-2rem)] flex-col gap-2">
                    {m.products.map((p) => (
                      <div key={p.id} className="group flex items-center gap-3 rounded-xl border border-[#ececf1] bg-white p-2 transition hover:border-[#c9cbf6] hover:shadow-[0_8px_24px_-14px_rgba(79,70,229,.4)]">
                        <Link href={`/shop/${p.slug}`} className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-[#f0f0f4] bg-[#fafafa]">
                          {p.image
                            ? <img src={p.image} alt={p.name} className="size-full object-contain p-1" />
                            : <Package className="size-5 text-[#9a9db0]" />}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={`/shop/${p.slug}`} className="line-clamp-1 text-[13px] font-medium text-[#0f1120] transition hover:text-[#4f46e5]">{p.name}</Link>
                          <p className="mt-0.5 flex items-center gap-2 text-xs">
                            <span className="font-semibold text-[#4f46e5]">{formatMoney(p.price)}</span>
                            {p.rating ? <span className="flex items-center gap-0.5 text-[#9a9db0]"><Star className="size-3 fill-amber-400 text-amber-400" />{p.rating}</span> : null}
                          </p>
                        </div>
                        <button onClick={() => addToDraft(p)} className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#eef0fe] text-[#4f46e5] transition hover:bg-[#4f46e5] hover:text-white" title="Add to order"><ShoppingBag className="size-4" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#eef0fe] text-[#4f46e5]"><Sparkles className="size-3.5" /></span>
                <div className="flex gap-1 rounded-2xl rounded-tl-md border border-[#ececf1] bg-white px-3.5 py-3">
                  <span className="size-1.5 animate-bounce rounded-full bg-[#4f46e5] [animation-delay:-0.3s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-[#6366f1] [animation-delay:-0.15s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-[#818cf8]" />
                </div>
              </div>
            )}
            {/* Quick prompts (only on the fresh conversation) */}
            {messages.length === 1 && !loading && (
              <div className="ml-8 flex flex-wrap gap-1.5 pt-1">
                {quickPrompts.map((qp) => (
                  <button key={qp} onClick={() => send(qp)} className="rounded-full border border-[#dcdde6] bg-white px-3 py-1.5 text-[12px] text-[#383b4d] transition hover:border-[#4f46e5] hover:text-[#4f46e5]">{qp}</button>
                ))}
              </div>
            )}
          </div>

          {/* Draft order panel */}
          {draftOpen && draftItems.length > 0 && (
            <div className="shrink-0 border-t border-[#ececf1] bg-[#f7f8ff] p-3 text-sm">
              <p className="mb-2 text-[13px] font-semibold text-[#0f1120]">Draft order · <span className="text-[#4f46e5]">{formatMoney(draftTotal)}</span> <span className="text-[11px] font-normal text-[#9a9db0]">(+tax & shipping)</span></p>
              <div className="grid grid-cols-2 gap-1.5">
                <input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" className="h-8 rounded-lg border border-[#dcdde6] bg-white px-2 text-xs outline-none focus:border-[#4f46e5]" />
                <input value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="h-8 rounded-lg border border-[#dcdde6] bg-white px-2 text-xs outline-none focus:border-[#4f46e5]" />
                <input value={form.city ?? ""} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="h-8 rounded-lg border border-[#dcdde6] bg-white px-2 text-xs outline-none focus:border-[#4f46e5]" />
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="h-8 rounded-lg border border-[#dcdde6] bg-white px-1 text-xs outline-none focus:border-[#4f46e5]">
                  <option>COD</option><option>EASYPAISA</option><option>JAZZCASH</option><option>BANK</option>
                </select>
                <input value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Address" className="col-span-2 h-8 rounded-lg border border-[#dcdde6] bg-white px-2 text-xs outline-none focus:border-[#4f46e5]" />
              </div>
              <button onClick={placeOrder} disabled={placing} className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#4f46e5] text-[13px] font-semibold text-white transition hover:bg-[#4338ca] disabled:opacity-60">
                {placing ? <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Check className="size-4" />} Confirm &amp; place order
              </button>
            </div>
          )}

          {/* Composer */}
          <div className="flex shrink-0 items-center gap-2 border-t border-[#ececf1] bg-white p-2.5">
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Ask Aria anything…" className="h-10 flex-1 rounded-xl border border-[#dcdde6] bg-[#fbfbfd] px-3.5 text-[13px] text-[#0f1120] outline-none transition focus:border-[#4f46e5] focus:bg-white focus:ring-2 focus:ring-[#4f46e5]/12" />
            <button onClick={() => send()} disabled={loading || !input.trim()} className="grid size-10 shrink-0 place-items-center rounded-xl text-white transition disabled:opacity-40" style={{ background: "linear-gradient(135deg, #4f46e5, #6366f1)" }} aria-label="Send">
              <Send className="size-[18px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
