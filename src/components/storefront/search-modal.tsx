"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Search, X, Package, TrendingUp, CornerDownLeft, Loader2 } from "lucide-react";
import { useCurrency } from "@/components/currency-provider";
import { cn } from "@/lib/utils";

/** Open the storefront search from anywhere: dispatch a global "open-search" event. */
export function openSearchModal() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("open-search"));
}

export function SearchModal() {
  const router = useRouter();
  const { money } = useCurrency();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [dq, setDq] = React.useState("");
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Open via global event OR Ctrl/⌘+K on the storefront.
  React.useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("open-search", onOpen);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("open-search", onOpen); window.removeEventListener("keydown", onKey); };
  }, []);

  React.useEffect(() => {
    if (open) { setQ(""); setDq(""); setActive(0); setTimeout(() => inputRef.current?.focus(), 40); document.body.style.overflow = "hidden"; }
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  // Debounce the query.
  React.useEffect(() => { const t = setTimeout(() => setDq(q), 220); return () => clearTimeout(t); }, [q]);
  React.useEffect(() => { setActive(0); }, [dq]);

  const { data, isLoading } = useSWR(open && dq.trim().length >= 2 ? `/api/shop?q=${encodeURIComponent(dq.trim())}` : null);
  const { data: trendingRes } = useSWR(open ? "/api/shop?sort=best" : null);
  const results = (data?.data?.products ?? []).slice(0, 8);
  const trending = (trendingRes?.data?.products ?? []).slice(0, 5);
  const showResults = dq.trim().length >= 2;

  function go(href: string) { setOpen(false); router.push(href); }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!showResults) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (results[active]) go(`/shop/${results[active].slug}`);
      else if (q.trim()) go(`/shop?q=${encodeURIComponent(q.trim())}`);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[10vh]" role="dialog" aria-modal="true" aria-label="Search products">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl glass-3 shadow-glass scale-in">
        {/* input */}
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search className="size-5 text-muted-foreground" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search products…"
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          {isLoading && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          <button onClick={() => setOpen(false)} aria-label="Close search" className="press grid size-8 place-items-center rounded-lg hover:bg-white/10"><X className="size-4" /></button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-2">
          {!showResults ? (
            <>
              <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Trending</p>
              {trending.map((p: any) => (
                <button key={p.id} onClick={() => go(`/shop/${p.slug}`)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-white/5">
                  <TrendingUp className="size-4 text-primary" /><span className="flex-1 truncate">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{money(p.sellingPrice)}</span>
                </button>
              ))}
            </>
          ) : results.length === 0 && !isLoading ? (
            <p className="px-3 py-10 text-center text-sm text-muted-foreground">No products match "{q}". Try another search.</p>
          ) : (
            results.map((p: any, i: number) => (
              <button
                key={p.id}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(`/shop/${p.slug}`)}
                className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition", i === active ? "bg-primary/15" : "hover:bg-white/5")}
              >
                {p.image ? <img src={p.image} alt="" className="size-12 shrink-0 rounded-lg object-cover ring-1 ring-white/10" /> : <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-white/5"><Package className="size-5 text-muted-foreground" /></div>}
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.category}{!p.inStock && " · Out of stock"}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-gradient">{money(p.sellingPrice)}</span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[11px] text-muted-foreground">
          <span>{showResults && results.length > 0 ? `Enter to open · ↑↓ to navigate` : "Type at least 2 characters"}</span>
          {q.trim() && (
            <button onClick={() => go(`/shop?q=${encodeURIComponent(q.trim())}`)} className="flex items-center gap-1 text-primary hover:underline">
              See all results <CornerDownLeft className="size-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
