import type { MetadataRoute } from "next";

/**
 * robots.txt — allow crawling of customer-facing storefront pages, and keep
 * the staff/admin and API surfaces out of search indexes.
 */
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/account", "/checkout", "/cart"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
