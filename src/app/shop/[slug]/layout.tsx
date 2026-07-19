import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { JsonLd } from "@/components/seo/json-ld";
import { productLd, breadcrumbLd, SITE_URL, SITE_NAME } from "@/lib/seo";

/** Fetch the minimal product info needed for SEO (server-side). */
async function getProduct(slug: string) {
  try {
    return await prisma.product.findUnique({
      where: { slug },
      include: { images: { take: 1 }, category: true, brand: true, stock: true },
    });
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const p = await getProduct(params.slug);
  if (!p) return { title: "Product not found" };

  const priceRs = Math.round(Number(p.sellingPrice) / 100);
  const image = p.images[0]?.url;
  const desc =
    (p.description && p.description.slice(0, 160)) ||
    `Buy ${p.name}${p.brand ? ` by ${p.brand.name}` : ""} for Rs ${priceRs.toLocaleString()} at ${SITE_NAME}. Fast nationwide delivery, cash on delivery & easy returns.`;

  return {
    title: p.name,
    description: desc,
    alternates: { canonical: `/shop/${p.slug}` },
    openGraph: {
      type: "website",
      title: `${p.name} · ${SITE_NAME}`,
      description: desc,
      url: `${SITE_URL}/shop/${p.slug}`,
      images: image ? [{ url: image, alt: p.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${p.name} · ${SITE_NAME}`,
      description: desc,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { slug: string };
}) {
  const p = await getProduct(params.slug);

  return (
    <>
      {p && (
        <>
          <JsonLd
            data={productLd({
              name: p.name,
              slug: p.slug,
              description: p.description,
              image: p.images[0]?.url,
              brand: p.brand?.name,
              category: p.category?.name,
              sku: p.sku,
              priceRs: Math.round(Number(p.sellingPrice) / 100),
              inStock: p.stock.reduce((s, x) => s + x.quantity, 0) > 0,
              rating: p.rating,
              reviewCount: p.reviewCount,
            })}
          />
          <JsonLd
            data={breadcrumbLd([
              { name: "Home", url: "/" },
              { name: "Shop", url: "/shop" },
              ...(p.category ? [{ name: p.category.name, url: `/shop?category=${p.category.slug}` }] : []),
              { name: p.name, url: `/shop/${p.slug}` },
            ])}
          />
        </>
      )}
      {children}
    </>
  );
}
