"use client";

import * as React from "react";
import { Package, ShoppingCart, Tag } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge } from "@/components/ui/primitives";
import { useCurrency } from "@/components/currency-provider";
import { useI18n } from "@/components/i18n-provider";
import { useCart } from "@/hooks/use-cart";
import { openCartDrawer } from "@/components/storefront/cart-drawer";

interface BundleItem { productId: string; quantity: number; name: string; slug: string; sellingPrice: number; image: string | null; }
interface Bundle {
  id: string; name: string; slug: string; description: string | null; imageUrl: string | null;
  listTotal: number; bundlePrice: number; savings: number; savingsPct: number;
  items: BundleItem[];
}

/**
 * Curated product bundles (created by staff in Admin → Bundles). Shows the
 * combined saving vs buying separately and adds the whole set to the cart.
 * When the bundle has a discounted price, that discount is distributed across
 * the line items proportionally so the cart total matches the bundle price.
 */
export function BundleUpsell({ bundles }: { bundles: Bundle[] }) {
  const { money } = useCurrency();
  const { t } = useI18n();
  const cart = useCart();

  if (!bundles || bundles.length === 0) return null;

  function addBundle(b: Bundle) {
    const factor = b.listTotal > 0 ? b.bundlePrice / b.listTotal : 1;
    for (const it of b.items) {
      // Apply the bundle discount proportionally to each line's unit price.
      const discounted = Math.round(it.sellingPrice * factor);
      cart.add(
        { productId: it.productId, name: it.name, unitPrice: discounted, image: it.image, slug: it.slug },
        it.quantity,
      );
    }
    toast.success(`${b.name} added to cart`);
    openCartDrawer();
  }

  return (
    <div className="mt-12 space-y-4">
      <h2 className="text-xl font-bold">{t("product.bundleTitle", "Save more with a bundle")}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {bundles.map((b) => (
          <GlassCard key={b.id} className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{b.name}</h3>
                {b.description && <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{b.description}</p>}
              </div>
              {b.savings > 0 && <Badge variant="success" className="shrink-0"><Tag className="mr-1 size-3" />-{b.savingsPct}%</Badge>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {b.items.map((it, i) => (
                <React.Fragment key={it.productId}>
                  {i > 0 && <span className="text-muted-foreground">+</span>}
                  <div className="relative size-16 overflow-hidden rounded-lg ring-1 ring-white/10">
                    {it.image ? <img src={it.image} alt={it.name} className="size-full object-cover" /> : <div className="grid size-full place-items-center bg-white/5"><Package className="size-5 text-muted-foreground" /></div>}
                    {it.quantity > 1 && <span className="absolute right-0.5 top-0.5 rounded bg-black/70 px-1 text-[10px] font-bold text-white">×{it.quantity}</span>}
                  </div>
                </React.Fragment>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-lg font-bold text-gradient tabular-nums">{money(b.bundlePrice)}</span>
              {b.savings > 0 && <span className="text-sm text-muted-foreground line-through tabular-nums">{money(b.listTotal)}</span>}
              {b.savings > 0 && <span className="text-xs font-medium text-emerald-400">{t("product.youSave", "You save")} {money(b.savings)}</span>}
              <GlassButton size="sm" className="ml-auto" onClick={() => addBundle(b)}>
                <ShoppingCart className="size-3.5" /> {t("product.bundleAddAll", "Add bundle to cart")}
              </GlassButton>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
