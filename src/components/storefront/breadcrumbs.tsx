"use client";

import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";

export interface Crumb { label: string; href?: string }

/** Accessible breadcrumb trail for storefront pages — improves orientation & SEO. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        <li>
          <Link href="/" className="inline-flex items-center gap-1 transition hover:text-foreground">
            <Home className="size-3.5" /> Home
          </Link>
        </li>
        {items.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            <ChevronRight className="size-3.5 opacity-50" />
            {c.href && i < items.length - 1 ? (
              <Link href={c.href} className="transition hover:text-foreground">{c.label}</Link>
            ) : (
              <span className="line-clamp-1 max-w-[220px] font-medium text-foreground">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
