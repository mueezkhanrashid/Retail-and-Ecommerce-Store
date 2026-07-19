import { StoreNavbar } from "@/components/storefront/store-navbar";
import { StoreFooter } from "@/components/storefront/store-footer";
import { SalesChatWidget } from "@/components/storefront/sales-chat-widget";
import { BackToTop } from "@/components/storefront/back-to-top";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { SocialProof } from "@/components/storefront/social-proof";
import { SearchModal } from "@/components/storefront/search-modal";
import { CompareTray } from "@/components/storefront/compare-tray";
import { PwaManager } from "@/components/pwa/pwa-manager";

/**
 * Shared chrome for every customer-facing page: navbar, ambient background,
 * footer and the Aria shopping-assistant chat widget. Contains no admin UI.
 */
export function StoreShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="storefront relative min-h-screen overflow-x-hidden">
      {/* Skip-to-content link is provided globally in the root layout. */}
      <StoreNavbar />
      <main id="main-content" className="relative z-10">{children}</main>
      <StoreFooter />
      <SalesChatWidget />
      <BackToTop />
      <CartDrawer />
      <SocialProof />
      <SearchModal />
      <CompareTray />
      <PwaManager />
    </div>
  );
}
