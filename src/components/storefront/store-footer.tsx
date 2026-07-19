import Link from "next/link";
import { ShoppingBag } from "lucide-react";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  { title: "Shop", links: [
    { label: "All products", href: "/shop" },
    { label: "New arrivals", href: "/shop?sort=new" },
    { label: "Best sellers", href: "/shop?sort=best" },
    { label: "Brands", href: "/brands" },
  ]},
  { title: "Support", links: [
    { label: "Help & FAQ", href: "/faq" },
    { label: "Track order", href: "/track" },
    { label: "Verify invoice", href: "/verify" },
    { label: "Returns", href: "/account/returns" },
  ]},
  { title: "Account", links: [
    { label: "My account", href: "/account" },
    { label: "Wishlist", href: "/wishlist" },
    { label: "Rewards", href: "/account/loyalty" },
    { label: "Sign in", href: "/login" },
  ]},
];

export function StoreFooter() {
  return (
    <footer className="mt-8 border-t border-[var(--line)] bg-white">
      <div className="st-container grid gap-10 py-16 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Link href="/" className="flex items-center gap-2">
            <ShoppingBag className="size-5 st-ink" strokeWidth={1.6} />
            <span className="text-[18px] font-semibold tracking-tight st-ink">OmniRetail</span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed st-muted">A considered marketplace for quality tech, fashion and home — delivered fast across Pakistan.</p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="text-[11px] uppercase tracking-[0.16em] st-faint">{col.title}</p>
            <ul className="mt-4 space-y-3 text-sm st-body">
              {col.links.map((l) => <li key={l.label}><Link href={l.href} className="st-link">{l.label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-[var(--line)]">
        <div className="st-container flex flex-col items-center justify-between gap-3 py-6 text-xs st-faint sm:flex-row">
          <span>© {new Date().getFullYear()} OmniRetail Pakistan</span>
          <span>Cash on Delivery · Easypaisa · JazzCash</span>
        </div>
      </div>
    </footer>
  );
}
