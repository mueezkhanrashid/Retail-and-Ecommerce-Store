"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";
import { ADMIN_NAV, NAV_GROUPS } from "@/config/nav";
import { hasPermission } from "@/lib/permissions";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;

  const visible = ADMIN_NAV.filter((i) => !i.permission || hasPermission(perms, i.permission));

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden" onClick={onClose} />
      )}
      <aside
        className={cn(
          "sidebar-surface fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r transition-transform duration-300 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/admin" className="flex items-center gap-2.5 font-semibold">
            <span className="grid size-9 place-items-center rounded-xl bg-[hsl(var(--primary))] p-1.5 shadow-[0_6px_18px_-6px_hsl(var(--primary))]">
              <BrandMark className="size-full" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-[15px] font-semibold tracking-tight text-white">OmniRetail</span>
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/40">Staff Console</span>
            </span>
          </Link>
          <button className="lg:hidden text-white/70" onClick={onClose} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        <div className="mx-4 h-px bg-white/[0.06]" />

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6 pt-4">
          {NAV_GROUPS.map((group) => {
            const items = visible.filter((i) => i.group === group);
            if (!items.length) return null;
            return (
              <div key={group}>
                <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/30">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-all duration-200",
                          active
                            ? "bg-white/[0.08] text-white"
                            : "text-white/55 hover:bg-white/[0.05] hover:text-white/90"
                        )}
                      >
                        {active && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-[hsl(var(--primary))]" />}
                        <Icon className={cn("size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110", active ? "text-[hsl(var(--primary))]" : "text-white/50 group-hover:text-white/80")} />
                        <span className="truncate">{item.label}</span>
                        {active && <span className="ml-auto size-1.5 rounded-full bg-[hsl(var(--primary))]" />}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
