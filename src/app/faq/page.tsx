"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle, Truck, RotateCcw, CreditCard, ShieldCheck, MessageCircle, Package } from "lucide-react";
import { StoreShell } from "@/components/storefront/store-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { cn } from "@/lib/utils";

const SECTIONS = [
  {
    icon: Truck,
    title: "Shipping & Delivery",
    faqs: [
      { q: "How long does delivery take?", a: "Orders are typically delivered within 2–5 working days across Pakistan. You'll see an estimated delivery date on the product page and at checkout." },
      { q: "Do you offer free delivery?", a: "Yes! Orders over Rs 5,000 qualify for free nationwide delivery. Below that, a flat Rs 250 shipping fee applies." },
      { q: "Can I track my order?", a: "Absolutely. Every order gets a tracking code — use it on our Track Order page, or view all your orders in My Account." },
    ],
  },
  {
    icon: CreditCard,
    title: "Payments",
    faqs: [
      { q: "What payment methods do you accept?", a: "We accept Cash on Delivery (COD), Easypaisa, JazzCash, and bank transfer." },
      { q: "Is Cash on Delivery available?", a: "Yes, COD is available nationwide so you can pay when your order arrives." },
      { q: "Are my payment details secure?", a: "Your data is protected with secure, encrypted connections. We never store sensitive card details." },
    ],
  },
  {
    icon: RotateCcw,
    title: "Returns & Refunds",
    faqs: [
      { q: "What is your return policy?", a: "We offer hassle-free 7-day returns. If you're not satisfied, request a return and we'll take care of the rest." },
      { q: "How long do refunds take?", a: "Once your return is received and approved, refunds are processed promptly to your original payment method or as store credit." },
      { q: "How do I start a return?", a: "Contact our support team with your order number and we'll guide you through the process." },
    ],
  },
  {
    icon: Package,
    title: "Orders & Account",
    faqs: [
      { q: "Do I need an account to order?", a: "No — you can check out as a guest. Creating an account just makes tracking orders and re-ordering faster." },
      { q: "Can I cancel my order?", a: "Orders that are still Pending can be cancelled from the My Account page. Once processing begins, contact support." },
      { q: "How do I change my delivery address?", a: "For pending orders, reach out to support with your order number and the new address as soon as possible." },
    ],
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="border-b border-white/10 last:border-0">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-4 py-4 text-left">
        <span className="font-medium">{q}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-300", open && "rotate-180 text-primary")} />
      </button>
      <div className={cn("grid transition-all duration-300", open ? "grid-rows-[1fr] pb-4" : "grid-rows-[0fr]")}>
        <p className="overflow-hidden text-sm leading-relaxed text-muted-foreground">{a}</p>
      </div>
    </div>
  );
}

export default function FaqPage() {
  return (
    <StoreShell>
      <div className="container py-12">
        <div className="mx-auto max-w-3xl">
          <div className="mb-10 text-center rise-in">
            <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-glow">
              <HelpCircle className="size-7" />
            </span>
            <span className="eyebrow">Help Center</span>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Frequently Asked <span className="text-gradient">Questions</span></h1>
            <p className="mt-2 text-muted-foreground">Everything you need to know about shopping with OmniRetail.</p>
          </div>

          <div className="space-y-5">
            {SECTIONS.map((s) => (
              <GlassCard key={s.title} className="p-6">
                <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">
                  <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary"><s.icon className="size-5" /></span>
                  {s.title}
                </h2>
                <div>{s.faqs.map((f) => <FaqItem key={f.q} {...f} />)}</div>
              </GlassCard>
            ))}
          </div>

          <GlassCard level={3} className="mt-8 p-8 text-center">
            <MessageCircle className="mx-auto mb-3 size-8 text-primary" />
            <h3 className="text-xl font-semibold">Still have questions?</h3>
            <p className="mt-1 text-sm text-muted-foreground">Chat with Aria, our shopping assistant, or reach out any time.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/shop"><GlassButton>Start Shopping</GlassButton></Link>
              <Link href="/track"><GlassButton variant="secondary"><Truck className="size-4" /> Track an Order</GlassButton></Link>
            </div>
          </GlassCard>
        </div>
      </div>
    </StoreShell>
  );
}
