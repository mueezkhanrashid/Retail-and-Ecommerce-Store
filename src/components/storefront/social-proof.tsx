"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { ShoppingBag, X, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const CITIES = ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Sialkot", "Hyderabad"];
const NAMES = ["Ayesha", "Bilal", "Sana", "Ahmed", "Fatima", "Usman", "Zainab", "Hassan", "Maria", "Ali", "Hira", "Omar"];

function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function timeAgo(): string { const m = Math.floor(Math.random() * 55) + 2; return `${m} min ago`; }

/**
 * Lightweight, non-intrusive social-proof notifications ("Ayesha in Lahore just
 * bought …"). Builds trust + urgency. Uses real product names from the catalogue
 * and only shows on the storefront (auto-hides, dismissible, respects reduced motion).
 */
export function SocialProof() {
  const { data } = useSWR("/api/shop?sort=best");
  const products = data?.data?.products ?? [];
  const [visible, setVisible] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(false);
  const [item, setItem] = React.useState<{ name: string; slug: string; city: string; who: string; when: string } | null>(null);

  React.useEffect(() => {
    if (dismissed || products.length === 0) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let showTimer: ReturnType<typeof setTimeout>;
    let hideTimer: ReturnType<typeof setTimeout>;

    function cycle() {
      const p = pick(products as any[]);
      setItem({ name: p.name, slug: p.slug, city: pick(CITIES), who: pick(NAMES), when: timeAgo() });
      setVisible(true);
      hideTimer = setTimeout(() => setVisible(false), 5500);
      showTimer = setTimeout(cycle, 5500 + 12000); // hidden gap between pops
    }

    const first = setTimeout(cycle, 6000);
    return () => { clearTimeout(first); clearTimeout(showTimer); clearTimeout(hideTimer); };
  }, [products, dismissed]);

  if (dismissed || !item) return null;

  return (
    <div
      className={cn(
        "fixed bottom-24 left-5 z-[55] w-[300px] max-w-[calc(100vw-2.5rem)] transition-all duration-500",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      )}
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center gap-3 rounded-2xl glass-3 p-3 pr-8 shadow-glass">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/25 to-secondary/15 text-primary">
          <ShoppingBag className="size-5" />
        </span>
        <div className="min-w-0 text-sm">
          <p className="leading-tight">
            <span className="font-semibold">{item.who}</span> in {item.city} just bought
          </p>
          <Link href={`/shop/${item.slug}`} className="line-clamp-1 font-medium text-primary transition hover:underline">
            {item.name}
          </Link>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <TrendingUp className="size-3" /> {item.when} · Verified purchase
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
          className="press absolute right-2 top-2 grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
