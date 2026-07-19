import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata: Metadata = {
  title: "FAQ & Help",
  description:
    "Answers to common questions about ordering, payment (COD, Easypaisa, JazzCash, bank), delivery times, tracking and returns at OmniRetail.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "FAQ & Help · OmniRetail",
    description: "Everything about ordering, payment, delivery and returns.",
    url: "/faq",
  },
};

/** FAQPage structured data for rich results in Google. */
const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What payment methods do you accept?",
      acceptedAnswer: { "@type": "Answer", text: "We accept Cash on Delivery (COD), Easypaisa, JazzCash and bank transfer." },
    },
    {
      "@type": "Question",
      name: "How long does delivery take?",
      acceptedAnswer: { "@type": "Answer", text: "Orders are typically delivered within 2–5 business days across Pakistan, with free delivery on orders over Rs 5,000." },
    },
    {
      "@type": "Question",
      name: "Can I return a product?",
      acceptedAnswer: { "@type": "Answer", text: "Yes — we offer hassle-free 7-day returns on eligible items. Start a return from your account or contact support." },
    },
    {
      "@type": "Question",
      name: "How do I track my order?",
      acceptedAnswer: { "@type": "Answer", text: "Use the Track Order page and enter your order number (ORD-XXXX) or tracking code to see real-time status." },
    },
  ],
};

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={faqLd} />
      {children}
    </>
  );
}
