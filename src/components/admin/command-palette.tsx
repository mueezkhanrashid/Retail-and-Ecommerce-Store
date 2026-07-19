"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Command, Search, CornerDownLeft, ArrowUp, ArrowDown } from "lucide-react";
import { ADMIN_NAV } from "@/config/nav";
import { hasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

/**
 * Global command palette (Ctrl/⌘+K) for staff. Directly addresses the #1 ERP
 * complaint — "everything takes 10 clicks". Jump to any permitted module
 * instantly with the keyboard: open, type, arrow, Enter.
 */
export function CommandPalette() {
  const router = useRouter();
  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const items = React.useMemo(
    () => ADMIN_NAV.filter((i) => !i.permission || hasPermission(perms, i.permission)),
    [perms]
  );

  const filtered = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((i) => i.label.toLowerCase().includes(s) || i.group.toLowerCase().includes(s));
  }, [q, items]);

  // Global keyboard shortcut to toggle.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    if (open) { setQ(""); setActive(0); setTimeout(() => inputRef.current?.focus(), 30); }
  }, [open]);

  React.useEffect(() => { setActive(0); }, [q]);

  function choose(href: string) {
    setOpen(false);
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, filtered.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && filtered[active]) { e.preventDefault(); choose(filtered[active].href); }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl glass-3 shadow-glass scale-in">
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search className="size-4 text-muted-foreground" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Jump to a module…  (type to filter)"
            className="h-14 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-muted-foreground sm:block">ESC</kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">No modules match "{q}".</p>
          ) : (
            filtered.map((item, i) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(item.href)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition",
                    i === active ? "bg-primary/20 text-foreground" : "text-foreground/80 hover:bg-white/5"
                  )}
                >
                  <span className={cn("grid size-8 place-items-center rounded-lg", i === active ? "bg-primary/25 text-primary" : "bg-white/5 text-muted-foreground")}>
                    <Icon className="size-4" />
                  </span>
                  <span className="flex-1">{item.label}</span>
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.group}</span>
                  {i === active && <CornerDownLeft className="size-4 text-primary" />}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1"><ArrowUp className="size-3" /><ArrowDown className="size-3" /> navigate</span>
            <span className="flex items-center gap-1"><CornerDownLeft className="size-3" /> open</span>
          </span>
          <span className="flex items-center gap-1"><Command className="size-3" /> K to toggle</span>
        </div>
      </div>
    </div>
  );
}
