"use client";

import * as React from "react";
import useSWR from "swr";
import { Plus, ShoppingCart, Package } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { useCurrency } from "@/components/currency-provider";
import { useI18n } from "@/components/i18n-provider";
import { useCart } from "@/hooks/use-cart";
import { openCartDrawer } from "@/components/storefront/cart-drawer";
import { cn } from "@/lib/utils";

interface P { id: string; name: string; slug: string; sellingPrice: number; image: string | null; inStock?: boolean; }

/**
 * "Frequently bought together" upsell. Uses REAL co-purchase suggestions from
 * the product API (products most often bought in the same orders); falls back
 * to best-sellers when there is no history. One-tap "add all" boosts AOV.
 */
export function FrequentlyBought({ product, suggestions: suggestionsProp }: { product: P; suggestions?: P[] }) {
  const { money } = useCurrency();
  const { t } = useI18n();
  const cart = useCart();

  // Fall back to best-sellers only when the API didn't supply co-purchase items.
  const needFallback = !suggestionsProp || suggestionsProp.length === 0;
  const { data } = useSWR(needFallback ? "/api/shop?sort=best" : null);

  const suggestions: P[] = React.useMemo(() => {
    if (suggestionsProp && suggestionsProp.length) return suggestionsProp.slice(0, 3);
    const all = (data?.data?.products ?? []) as P[];
    return all.filter((p) => p.id !== product.id && p.inStock !== false).slice(0, 2);
  }, [suggestionsProp, data, product.id]);

  const bundle = React.useMemo(() => [product, ...suggestions], [product, suggestions]);
  const [selected, setSelected] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    const init: Record<string, boolean> = {};
    bundle.forEach((b) => { init[b.id] = true; });
    setSelected(init);
  }, [suggestions]); // eslint-disable-line react-hooks/exhaustive-deps

  if (suggestions.length === 0) return null;

  const chosen = bundle.filter((b) => selected[b.id]);
  const total = chosen.reduce((s, b) => s + b.sellingPrice, 0);

  function addAll() {
    chosen.forEach((b) => cart.add({ productId: b.id, name: b.name, unitPrice: b.sellingPrice, image: b.image, slug: b.slug }));
    toast.success(`Added ${chosen.length} item${chosen.length !== 1 ? "s" : ""} to cart`);
    openCartDrawer();
  }

  return (
    <GlassCard className="mt-12 p-6">
      <h2 className="mb-5 text-xl font-bold">{t("product.fbtTitle", "Frequently bought together")}</h2>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
        {/* visual row */}
        <div className="flex flex-wrap items-center gap-3">
          {bundle.map((b, i) => (
            <React.Fragment key={b.id}>
              {i > 0 && <Plus className="size-5 shrink-0 text-muted-foreground" />}
              <div className={cn("relative size-24 overflow-hidden rounded-xl ring-1 transition", selected[b.id] ? "ring-primary/60" : "opacity-50 ring-white/10")}>
                {b.image ? <img src={b.image} alt={b.name} className="size-full object-cover" /> : <div className="grid size-full place-items-center bg-white/5"><Package className="size-7 text-muted-foreground" /></div>}
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* checklist + CTA */}
        <div className="flex-1">
          <div className="space-y-2">
            {bundle.map((b, i) => (
              <label key={b.id} className="flex cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={!!selected[b.id]}
                  disabled={i === 0}
                  onChange={(e) => setSelected((s) => ({ ...s, [b.id]: e.target.checked }))}
                  className="size-4 accent-primary"
                />
                <span className={cn("flex-1", i === 0 && "font-medium")}>{i === 0 ? "This item: " : ""}{b.name}</span>
                <span className="font-semibold tabular-nums">{money(b.sellingPrice)}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">{t("cart.total", "Total")} ({chosen.length}):</span>
            <span className="text-xl font-bold text-gradient tabular-nums">{money(total)}</span>
            <GlassButton className="ml-auto" onClick={addAll} disabled={chosen.length === 0}>
              <ShoppingCart className="size-4" /> {t("product.addToCart", "Add to Cart")}
            </GlassButton>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
