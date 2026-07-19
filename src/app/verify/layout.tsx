import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verify Invoice",
  description:
    "Scan your OmniRetail bill's QR code or enter your invoice/order number to verify the document is genuine and download your official tax invoice.",
  alternates: { canonical: "/verify" },
  robots: { index: true, follow: true },
};

export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
