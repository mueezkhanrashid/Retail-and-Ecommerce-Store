"use client";

import * as React from "react";
import useSWR from "swr";
import { History } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";

/**
 * "Recently viewed" product rail. Filters the catalogue by the visitor's
 * recently-viewed IDs (excluding an optional current product).
 */
export function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const { ids } = useRecentlyViewed();
  const { data } = useSWR("/api/shop");
  const all = data?.data?.products ?? [];

  const items = React.useMemo(() => {
    const byId = new Map(all.map((p: any) => [p.id, p]));
    return ids
      .filter((id) => id !== excludeId)
      .map((id) => byId.get(id))
      .filter(Boolean)
      .slice(0, 4);
  }, [ids, all, excludeId]);

  if (items.length === 0) return null;

  return (
    <div className="mt-12">
      <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><History className="size-5 text-primary" /> Recently viewed</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((p: any) => <ProductCard key={p.id} p={p} />)}
      </div>
    </div>
  );
}
