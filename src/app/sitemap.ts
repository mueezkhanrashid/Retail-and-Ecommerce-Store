import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Dynamic sitemap: static storefront routes + every active product detail page.
 * Server-side (runs on the Node runtime), so Prisma is safe to use here.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXTAUTH_URL || "http://localhost:3000";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/shop`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/brands`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/faq`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/track`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/login`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/register`, changeFrequency: "yearly", priority: 0.2 },
  ];

  try {
    const [products, brands, categories] = await Promise.all([
      prisma.product.findMany({ where: { status: "ACTIVE" }, select: { slug: true, createdAt: true }, take: 5000 }),
      prisma.brand.findMany({ select: { slug: true }, take: 1000 }),
      prisma.category.findMany({ select: { slug: true }, take: 1000 }),
    ]);
    const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
      url: `${base}/shop/${p.slug}`,
      lastModified: p.createdAt,
      changeFrequency: "weekly",
      priority: 0.7,
    }));
    const brandRoutes: MetadataRoute.Sitemap = brands.map((b) => ({
      url: `${base}/brand/${b.slug}`,
      changeFrequency: "weekly",
      priority: 0.6,
    }));
    const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
      url: `${base}/shop?category=${c.slug}`,
      changeFrequency: "weekly",
      priority: 0.5,
    }));
    return [...staticRoutes, ...productRoutes, ...brandRoutes, ...categoryRoutes];
  } catch {
    return staticRoutes;
  }
}
