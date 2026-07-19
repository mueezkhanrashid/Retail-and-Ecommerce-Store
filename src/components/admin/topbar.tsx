"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Menu, Bell, LogOut, User, Search, Package, ClipboardList, Users as UsersIcon, Loader2 } from "lucide-react";
import useSWR from "swr";
import { GlassButton } from "@/components/glass/glass-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/primitives";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { data: session } = useSession();
  const router = useRouter();
  const { data } = useSWR("/api/notifications");
  const unread = data?.data?.unread ?? 0;
  const [menuOpen, setMenuOpen] = React.useState(false);

  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);
  const { data: searchRes, isLoading: searching } = useSWR(debounced.length >= 2 ? `/api/search?q=${encodeURIComponent(debounced)}` : null);
  const results = searchRes?.data;
  const hasResults = results && (results.products.length || results.orders.length || results.customers.length);

  function go(href: string) {
    setQ(""); setSearchOpen(false);
    router.push(href);
  }

  return (
    <header className="glass-1 sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/10 px-4 sm:px-6">
      <button className="lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="size-5" />
      </button>

      <div className="relative hidden flex-1 max-w-md md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        {searching && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
          placeholder="Search products, orders, customers…"
          className="glass-input-surface h-10 w-full rounded-xl pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
        />
        {searchOpen && debounced.length >= 2 && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setSearchOpen(false)} />
            <div className="glass-3 absolute left-0 right-0 z-20 mt-2 max-h-96 overflow-y-auto rounded-xl p-2">
              {!hasResults ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">{searching ? "Searching…" : "No matches found"}</p>
              ) : (
                <>
                  {results.products.length > 0 && <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase text-muted-foreground">Products</p>}
                  {results.products.map((p: any) => (
                    <button key={p.id} onClick={() => go("/admin/products")} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/10">
                      <Package className="size-4 text-primary" /> <span className="flex-1 truncate">{p.name}</span><span className="text-xs text-muted-foreground">{p.sku}</span>
                    </button>
                  ))}
                  {results.orders.length > 0 && <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase text-muted-foreground">Orders</p>}
                  {results.orders.map((o: any) => (
                    <button key={o.id} onClick={() => go("/admin/orders")} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/10">
                      <ClipboardList className="size-4 text-secondary" /> <span className="flex-1 truncate">{o.orderNumber}</span><Badge variant="muted">{o.status}</Badge>
                    </button>
                  ))}
                  {results.customers.length > 0 && <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase text-muted-foreground">Customers</p>}
                  {results.customers.map((c: any) => (
                    <button key={c.id} onClick={() => go(`/admin/customers/${c.id}`)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/10">
                      <UsersIcon className="size-4 text-success" /> <span className="flex-1 truncate">{c.name}</span><span className="text-xs text-muted-foreground">{c.email ?? ""}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <Link href="/admin/notifications" className="relative">
          <GlassButton variant="ghost" size="icon" aria-label="Notifications">
            <Bell />
          </GlassButton>
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-destructive text-[10px] font-bold text-white">
              {unread}
            </span>
          )}
        </Link>

        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/10"
          >
            <span className="grid size-8 place-items-center rounded-full bg-primary/20 text-sm font-semibold text-primary">
              {session?.user?.name?.[0] ?? "U"}
            </span>
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium leading-none">{session?.user?.name}</p>
              <p className="text-xs text-muted-foreground">{(session?.user as any)?.roleLabel}</p>
            </div>
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="glass-3 absolute right-0 z-20 mt-2 w-56 rounded-xl p-2">
                <div className="px-2 py-1.5">
                  <Badge variant="secondary">{(session?.user as any)?.roleLabel}</Badge>
                </div>
                <Link href="/admin/settings" className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-white/10">
                  <User className="size-4" /> Profile & Settings
                </Link>
                <button
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-destructive hover:bg-white/10"
                >
                  <LogOut className="size-4" /> Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
