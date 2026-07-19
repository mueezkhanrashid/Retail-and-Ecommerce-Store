import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shop by Brand",
  description:
    "Browse official brand stores at OmniRetail — explore your favourite companies and shop their full product range with fast delivery across Pakistan.",
  alternates: { canonical: "/brands" },
  openGraph: {
    title: "Shop by Brand · OmniRetail",
    description: "Explore official brand stores and shop their full range with fast nationwide delivery.",
    url: "/brands",
  },
};

export default function BrandsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
