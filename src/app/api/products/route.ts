import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { slugify, genCode } from "@/lib/utils";
import { addStock } from "@/server/services/inventory";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("products.read");
    if (error) return error;
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? "";
    const category = searchParams.get("category") ?? "";
    const status = searchParams.get("status") ?? "";
    const take = Number(searchParams.get("take") ?? 100);

    const products = await prisma.product.findMany({
      where: {
        AND: [
          q ? { OR: [{ name: { contains: q } }, { sku: { contains: q } }, { barcode: { contains: q } }] } : {},
          category ? { category: { slug: category } } : {},
          status ? { status } : {},
        ],
      },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        category: { select: { name: true, slug: true } },
        brand: { select: { name: true } },
        stock: { select: { quantity: true, branchId: true } },
      },
      orderBy: { createdAt: "desc" },
      take,
    });

    const data = products.map((p) => ({
      ...p,
      totalStock: p.stock.reduce((s, x) => s + x.quantity, 0),
      primaryImage: p.images.find((i) => i.isPrimary)?.url ?? p.images[0]?.url ?? null,
    }));
    return ok(data);
  } catch (e) {
    return handleError(e);
  }
}

const productSchema = z.object({
  name: z.string().min(2),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  description: z.string().optional(),
  categoryId: z.string().optional().nullable(),
  brandId: z.string().optional().nullable(),
  preferredSupplierId: z.string().optional().nullable(),
  costPrice: z.number().int().min(0),
  sellingPrice: z.number().int().min(0),
  taxRate: z.number().min(0).default(17),
  weight: z.number().optional().nullable(),
  dimensions: z.string().optional().nullable(),
  status: z.string().default("ACTIVE"),
  isFeatured: z.boolean().default(false),
  reorderLevel: z.number().int().default(10),
  tags: z.string().optional().nullable(),
  initialStock: z.number().int().default(0),
  imageUrl: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("products.create");
    if (error) return error;
    const body = await req.json();
    const input = productSchema.parse(body);

    const count = await prisma.product.count();
    const sku = input.sku || genCode("SKU", count + 1);
    const barcode = input.barcode || `200${String(1000000 + count + 1).padStart(10, "0")}`;

    const branch = await prisma.branch.findFirst();
    const product = await prisma.product.create({
      data: {
        name: input.name,
        slug: slugify(input.name) + "-" + (count + 1),
        sku, barcode,
        description: input.description,
        categoryId: input.categoryId || null,
        brandId: input.brandId || null,
        preferredSupplierId: input.preferredSupplierId || null,
        costPrice: input.costPrice,
        sellingPrice: input.sellingPrice,
        taxRate: input.taxRate,
        weight: input.weight ?? null,
        dimensions: input.dimensions ?? null,
        status: input.status,
        isFeatured: input.isFeatured,
        reorderLevel: input.reorderLevel,
        tags: input.tags ?? null,
        images: input.imageUrl ? { create: [{ url: input.imageUrl, isPrimary: true }] } : undefined,
      },
    });

    if (input.initialStock > 0 && branch) {
      await addStock(product.id, branch.id, input.initialStock, "IN", "INITIAL");
    }
    await prisma.auditLog.create({ data: { action: "PRODUCT_CREATE", entity: "Product", entityId: product.id, detail: product.name } });
    return ok(product, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
