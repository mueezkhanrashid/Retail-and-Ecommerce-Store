"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Menu, X, ShoppingBag, User, Search, LogOut, Heart, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart, useWishlist } from "@/hooks/use-cart";
import { openCartDrawer } from "@/components/storefront/cart-drawer";
import { useCurrency } from "@/components/currency-provider";
import { useI18n } from "@/components/i18n-provider";

const LINKS = [
  { label: "Shop", href: "/shop" },
  { label: "New", href: "/shop?sort=new" },
  { label: "Best Sellers", href: "/shop?sort=best" },
  { label: "Brands", href: "/brands" },
];

/**
 * Minimal editorial storefront navbar: an optional thin announcement bar, then a
 * single clean header row — wordmark left, centered nav, and search/account/
 * wishlist/cart icons right. A slide-down search keeps the header uncluttered.
 * No admin links.
 */
/** Minimal inline select styled for the monochrome theme. */
function MiniSelect({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string }) {
  if (options.length <= 1) return null;
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
      className="cursor-pointer border-0 bg-transparent text-[12px] text-white/70 outline-none transition hover:text-white [&>option]:text-black">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function StoreNavbar() {
  const { count } = useCart();
  const wish = useWishlist();
  const { code, setCode, currencies } = useCurrency();
  const { lang, setLang } = useI18n();
  const { status, data } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [q, setQ] = React.useState("");

  const isCustomer = status === "authenticated" && (data?.user as any)?.role === "CUSTOMER";
  const menuRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => { setOpen(false); setAccountOpen(false); setSearchOpen(false); }, [pathname]);
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setAccountOpen(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);
  React.useEffect(() => { if (searchOpen) setTimeout(() => searchRef.current?.focus(), 60); }, [searchOpen]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/shop${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
    setSearchOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 w-full bg-white">
      {/* Announcement */}
      <div className="hidden bg-[var(--ink)] text-white sm:block">
        <div className="st-container flex h-9 items-center justify-between text-[12px] tracking-wide">
          <span className="text-white/40">Track your order</span>
          <span className="text-white/80">Free delivery on orders over Rs 5,000 · Cash on delivery available</span>
          <div className="flex items-center gap-4">
            <MiniSelect value={lang} onChange={(v) => setLang(v as any)} label="Language"
              options={[{ value: "en", label: "English" }, { value: "ur", label: "اردو" }]} />
            <span className="text-white/20">|</span>
            <MiniSelect value={code} onChange={setCode} label="Currency"
              options={currencies.map((c: any) => ({ value: c.code, label: c.code }))} />
          </div>
        </div>
      </div>

      {/* Main row */}
      <div className="border-b border-[var(--line)]">
        <div className="st-container flex h-[68px] items-center gap-6">
          {/* Mobile menu toggle */}
          <button className="grid size-9 place-items-center st-ink lg:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          {/* Wordmark */}
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <ShoppingBag className="size-5 st-ink" strokeWidth={1.6} />
            <span className="text-[19px] font-semibold tracking-tight st-ink">OmniRetail</span>
          </Link>

          {/* Centered nav */}
          <nav className="mx-auto hidden items-center gap-9 lg:flex">
            {LINKS.map((l) => {
              const base = l.href.split("?")[0];
              const active = base === "/shop" ? pathname.startsWith("/shop") : pathname === base;
              return (
                <Link key={l.label} href={l.href} className={cn("st-link-accent text-sm transition", active ? "st-accent font-semibold" : "st-body")}>
                  {l.label}
                </Link>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="ml-auto flex items-center gap-1 lg:gap-2">
            <button onClick={() => setSearchOpen((v) => !v)} className="grid size-10 place-items-center st-ink transition hover:bg-[var(--panel)] rounded-[var(--radius)]" aria-label="Search"><Search className="size-[18px]" strokeWidth={1.7} /></button>

            {/* Account */}
            {isCustomer ? (
              <div className="relative hidden lg:block" ref={menuRef}>
                <button onClick={() => setAccountOpen((v) => !v)} className="grid size-10 place-items-center st-ink transition hover:bg-[var(--panel)] rounded-[var(--radius)]" aria-label="Account"><User className="size-[18px]" strokeWidth={1.7} /></button>
                {accountOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden border border-[var(--line)] bg-white rounded-[var(--radius)] shadow-[0_12px_40px_-16px_rgba(17,17,17,.2)]">
                    <div className="border-b border-[var(--line)] px-4 py-3">
                      <p className="truncate text-sm font-medium st-ink">{(data?.user as any)?.name || "My Account"}</p>
                      <p className="truncate text-xs st-faint">{(data?.user as any)?.email}</p>
                    </div>
                    {[
                      { href: "/account", label: "My Account" },
                      { href: "/account/returns", label: "Returns" },
                      { href: "/account/loyalty", label: "Rewards" },
                      { href: "/account/wallet", label: "Wallet" },
                      { href: "/track", label: "Track Order" },
                    ].map((m) => (
                      <Link key={m.href} href={m.href} className="flex items-center justify-between px-4 py-2.5 text-sm st-body transition hover:bg-[var(--panel)]">
                        {m.label} <ChevronRight className="size-3.5 st-faint" />
                      </Link>
                    ))}
                    <button onClick={() => signOut({ callbackUrl: "/" })} className="flex w-full items-center gap-2 border-t border-[var(--line)] px-4 py-2.5 text-left text-sm text-[#b42318] transition hover:bg-[#f7f2f2]">
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className="hidden size-10 place-items-center st-ink transition hover:bg-[var(--panel)] rounded-[var(--radius)] lg:grid" aria-label="Sign in"><User className="size-[18px]" strokeWidth={1.7} /></Link>
            )}

            <Link href="/wishlist" className="relative hidden size-10 place-items-center st-ink transition hover:bg-[var(--panel)] rounded-[var(--radius)] sm:grid" aria-label="Wishlist">
              <Heart className="size-[18px]" strokeWidth={1.7} />
              {wish.ids.length > 0 && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[var(--accent)]" />}
            </Link>

            <button onClick={openCartDrawer} className="relative grid size-10 place-items-center st-ink transition hover:bg-[var(--panel)] rounded-[var(--radius)]" aria-label="Cart">
              <ShoppingBag className="size-[18px]" strokeWidth={1.7} />
              {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid size-[18px] place-items-center rounded-full bg-[var(--accent)] text-[10px] font-semibold text-white">{count}</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Slide-down search */}
      {searchOpen && (
        <div className="border-b border-[var(--line)] bg-white">
          <form onSubmit={submitSearch} className="st-container flex items-center gap-3 py-4">
            <Search className="size-5 st-faint" />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className="h-8 flex-1 bg-transparent text-base st-ink outline-none placeholder:text-[var(--faint)]" />
            <button type="button" onClick={() => setSearchOpen(false)} className="st-faint hover:st-ink" aria-label="Close search"><X className="size-5" /></button>
          </form>
        </div>
      )}

      {/* Mobile menu */}
      {open && (
        <div className="border-b border-[var(--line)] bg-white lg:hidden">
          <div className="st-container flex flex-col py-2">
            {LINKS.map((l) => (
              <Link key={l.label} href={l.href} className="border-b border-[var(--line)] py-3.5 text-sm st-body last:border-0">{l.label}</Link>
            ))}
            <Link href="/track" className="border-b border-[var(--line)] py-3.5 text-sm st-body">Track Order</Link>
            {isCustomer ? (
              <>
                <Link href="/account" className="py-3.5 text-sm st-body">My Account</Link>
                <button onClick={() => signOut({ callbackUrl: "/" })} className="py-3.5 text-left text-sm text-[#b42318]">Sign out</button>
              </>
            ) : (
              <Link href="/login" className="st-btn st-btn-primary my-3 w-full">Sign in</Link>
            )}
            <div className="mt-2 flex items-center gap-4 border-t border-[var(--line)] pt-4">
              <select value={lang} onChange={(e) => setLang(e.target.value as any)} aria-label="Language" className="st-input !h-9 !w-auto text-xs">
                <option value="en">English</option><option value="ur">اردو</option>
              </select>
              <select value={code} onChange={(e) => setCode(e.target.value)} aria-label="Currency" className="st-input !h-9 !w-auto text-xs">
                {currencies.map((c: any) => <option key={c.code} value={c.code}>{c.code}</option>)}
              </select>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
