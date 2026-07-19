/**
 * SEO helpers: JSON-LD structured data builders + shared site constants.
 * Structured data enables Google rich results (product price, ratings,
 * breadcrumbs, sitelinks search box) — a major discoverability win.
 */

export const SITE_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";
export const SITE_NAME = "OmniRetail";
export const SITE_DESC =
  "Shop the latest tech, fashion, home & more at OmniRetail. Great prices, fast nationwide delivery, cash on delivery and easy returns.";

/** Serialise a JSON-LD object safely for injection into a <script> tag. */
export function jsonLd(obj: unknown): string {
  // Escape "<" to avoid breaking out of the <script> context (XSS-safe).
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

/** Organization schema — identifies the brand to search engines. */
export function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESC,
    logo: `${SITE_URL}/icon.svg`,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Liberty Market, Gulberg III",
      addressLocality: "Lahore",
      addressCountry: "PK",
    },
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+92-42-111-222-333",
      contactType: "customer service",
      areaServed: "PK",
      availableLanguage: ["en", "ur"],
    },
  };
}

/** WebSite schema with a sitelinks search box. */
export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/shop?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** BreadcrumbList schema. `items` is an ordered [name, url] list. */
export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url.startsWith("http") ? it.url : `${SITE_URL}${it.url}`,
    })),
  };
}

export interface ProductLdInput {
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  brand?: string | null;
  category?: string | null;
  sku?: string | null;
  priceRs: number; // rupees (major units)
  inStock: boolean;
  rating?: number | null;
  reviewCount?: number | null;
}

/** Product schema — drives price + star ratings in Google results. */
export function productLd(p: ProductLdInput) {
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || `${p.name} — available at ${SITE_NAME} with fast delivery across Pakistan.`,
    image: p.image ? [p.image] : undefined,
    sku: p.sku || undefined,
    category: p.category || undefined,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/shop/${p.slug}`,
      priceCurrency: "PKR",
      price: p.priceRs,
      availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: SITE_NAME },
    },
  };
  if (p.rating && p.reviewCount && p.reviewCount > 0) {
    ld.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(p.rating).toFixed(1),
      reviewCount: p.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }
  return ld;
}
