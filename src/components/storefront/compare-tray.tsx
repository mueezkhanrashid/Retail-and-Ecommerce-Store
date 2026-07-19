"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { Scale, X, ArrowRight } from "lucide-react";
import { useCompare } from "@/hooks/use-compare";

/**
 * A floating tray pinned to the bottom of the storefront that appears when the
 * shopper has ≥1 product marked for comparison. Shows the picks and links to the
 * full /compare page. Hidden on the compare page itself.
 */
export function CompareTray() {
  const { ids, count, remove, clear } = useCompare();
  const [path, setPath] = React.useState("");
  React.useEffect(() => { setPath(window.location.pathname); }, []);

  // Fetch names/images for the chips.
  const { data } = useSWR(count > 0 ? `/api/shop/compare?ids=${ids.join(",")}` : null);
  const items: any[] = data?.data ?? [];

  if (count === 0) return null;
  // Don't show the tray on the compare page itself.
  if (path === "/compare") return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-3xl flex-wrap items-center gap-3 rounded-2xl glass-3 p-3 shadow-glass-lg ring-1 ring-white/10">
        <span className="flex items-center gap-1.5 pl-1 text-sm font-semibold">
          <Scale className="size-4 text-primary" /> Compare
          <span className="rounded-full bg-primary/20 px-1.5 text-xs text-primary">{count}</span>
        </span>
        <div className="flex items-center gap-2">
          {items.map((p) => (
            <div key={p.id} className="relative">
              {p.image ? (
                <img src={p.image} alt={p.name} className="size-11 rounded-lg object-cover ring-1 ring-white/10" />
              ) : (
                <div className="grid size-11 place-items-center rounded-lg bg-white/10 text-[9px] text-muted-foreground">No img</div>
              )}
              <button
                onClick={() => remove(p.id)}
                aria-label={`Remove ${p.name} from compare`}
                className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-destructive text-destructive-foreground shadow ring-1 ring-white/20 hover:scale-110"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={clear} className="press rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground">Clear</button>
          <Link
            href="/compare"
            className="press btn-gradient inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-glow-sm"
          >
            Compare <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
