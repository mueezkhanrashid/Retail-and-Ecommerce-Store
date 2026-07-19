import type { Metadata } from "next";
import { StoreShell } from "@/components/storefront/store-shell";

export const metadata: Metadata = {
  title: "Shop All Products",
  description:
    "Browse thousands of quality products — electronics, fashion, home & more — at great prices with fast nationwide delivery, cash on delivery and easy returns.",
  alternates: { canonical: "/shop" },
  openGraph: {
    title: "Shop All Products · OmniRetail",
    description: "Thousands of quality products at great prices with fast nationwide delivery.",
    url: "/shop",
  },
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <StoreShell>{children}</StoreShell>;
}
