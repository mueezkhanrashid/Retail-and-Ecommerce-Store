"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import * as React from "react";
import useSWR from "swr";
import Link from "next/link";
import { User, Package, Heart, LogOut, Star, Award, RotateCw, RotateCcw, X, Truck, ShoppingBag, Download, Sparkles } from "lucide-react";
import { downloadOrderESlip } from "@/lib/pdf";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { OrderTimeline } from "@/components/storefront/order-timeline";
import { CreditSummaryCard } from "@/components/account/credit-panel";
import { AddressBook } from "@/components/account/address-book";
import { NotificationPrefs } from "@/components/account/notification-prefs";
import { BuyAgain } from "@/components/account/buy-again";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import { apiPost } from "@/hooks/use-api";

const statusVariant: Record<string, any> = { DELIVERED: "success", SHIPPED: "secondary", PROCESSING: "warning", PENDING: "muted", CONFIRMED: "default", CANCELLED: "destructive", RETURNED: "warning" };

export default function AccountPage() {
  const { status } = useSession();
  const router = useRouter();
  const cart = useCart();
  const { data, isLoading, mutate } = useSWR(status === "authenticated" ? "/api/account/orders" : null);
  const [cancelling, setCancelling] = React.useState<string | null>(null);

  React.useEffect(() => { if (status === "unauthenticated") router.replace("/login"); }, [status, router]);

  const customer = data?.data?.customer;
  const orders = data?.data?.orders ?? [];

  async function cancelOrder(id: string) {
    setCancelling(id);
    const res = await apiPost(`/api/account/orders/${id}/cancel`, {});
    setCancelling(null);
    if (res) { toast.success("Order cancelled"); mutate(); }
  }

  function reorder(o: any) {
    o.items.forEach((it: any) => cart.add({ productId: it.productId, name: it.name, unitPrice: it.unitPrice, image: null, slug: undefined }, it.quantity));
    toast.success("Items added to cart");
    router.push("/cart");
  }

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">My <span className="text-gradient">Account</span></h1>
          <GlassButton variant="secondary" onClick={() => signOut({ callbackUrl: "/" })}><LogOut className="size-4" /> Sign Out</GlassButton>
        </div>

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <div className="space-y-4">
            <GlassCard className="p-6 text-center">
              <span className="mx-auto mb-3 grid size-16 place-items-center rounded-full bg-primary/20 text-2xl font-bold text-primary">{customer?.name?.[0] ?? <User />}</span>
              <p className="font-semibold">{customer?.name ?? "Customer"}</p>
              <p className="text-sm text-muted-foreground">{customer?.email}</p>
              {customer && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="glass-1 rounded-xl p-3"><Award className="mx-auto mb-1 size-4 text-warning" /><p className="text-sm font-bold">{customer.membershipLevel}</p><p className="text-[10px] text-muted-foreground">Tier</p></div>
                  <div className="glass-1 rounded-xl p-3"><Star className="mx-auto mb-1 size-4 text-primary" /><p className="text-sm font-bold">{customer.loyaltyPoints}</p><p className="text-[10px] text-muted-foreground">Points</p></div>
                </div>
              )}
            </GlassCard>

            <AddressBook />

            <CreditSummaryCard />

            <NotificationPrefs />

            <Link href="/account/insights">
              <GlassButton className="w-full"><Sparkles className="size-4" /> My {new Date().getFullYear()} Wrapped</GlassButton>
            </Link>

            <div className="grid grid-cols-2 gap-3">
              <Link href="/wishlist"><GlassButton variant="secondary" className="w-full"><Heart className="size-4" /> Wishlist</GlassButton></Link>
              <Link href="/track"><GlassButton variant="secondary" className="w-full"><Truck className="size-4" /> Track</GlassButton></Link>
            </div>
          </div>

          <div className="space-y-6">
          {orders.length > 0 && <BuyAgain orders={orders} />}

          <GlassCard className="p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><Package className="size-5 text-primary" /> Order History</h2>
            {isLoading ? <Skeleton className="h-40" /> : orders.length === 0 ? (
              <EmptyState icon={<Package />} title="No orders yet" description="Start shopping to see your orders here." action={<Link href="/shop"><GlassButton><ShoppingBag className="size-4" /> Browse Shop</GlassButton></Link>} />
            ) : (
              <div className="space-y-3">
                {orders.map((o: any) => (
                  <div key={o.id} className="glass-1 rounded-xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{o.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(o.createdAt)} · {o.items.length} item{o.items.length !== 1 ? "s" : ""}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{formatMoney(o.total)}</span>
                        <Badge variant={statusVariant[o.status]}>{o.status}</Badge>
                      </div>
                    </div>
                    {o.trackingCode && <p className="mt-2 text-xs text-muted-foreground">Tracking: <span className="font-medium text-foreground">{o.trackingCode}</span></p>}
                    <OrderTimeline status={o.status} paymentStatus={o.paymentStatus} />
                    <div className="mt-4 flex flex-wrap gap-2">
                      <GlassButton size="sm" variant="secondary" onClick={() => reorder(o)}><RotateCw className="size-3.5" /> Reorder</GlassButton>
                      <GlassButton size="sm" variant="ghost" onClick={() => downloadOrderESlip(o)}><Download className="size-3.5" /> E-Slip</GlassButton>
                      {o.trackingCode && <Link href={`/track?code=${o.trackingCode}`}><GlassButton size="sm" variant="ghost"><Truck className="size-3.5" /> Track</GlassButton></Link>}
                      {["DELIVERED", "SHIPPED"].includes(o.status) && (
                        <Link href={`/account/returns/new?order=${o.id}`}><GlassButton size="sm" variant="ghost"><RotateCcw className="size-3.5" /> Return</GlassButton></Link>
                      )}
                      {["PENDING", "CONFIRMED"].includes(o.status) && (
                        <GlassButton size="sm" variant="ghost" className="text-destructive" loading={cancelling === o.id} onClick={() => cancelOrder(o.id)}>
                          <X className="size-3.5" /> Cancel
                        </GlassButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
