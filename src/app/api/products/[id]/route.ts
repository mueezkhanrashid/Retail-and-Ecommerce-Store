import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";

/** Whitelist of editable product fields (partial update — all optional). */
const updateSchema = z.object({
  name: z.string().min(2).optional(),
  sku: z.string().optional(),
  barcode: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  brandId: z.string().optional().nullable(),
  preferredSupplierId: z.string().optional().nullable(),
  costPrice: z.number().int().min(0).optional(),
  sellingPrice: z.number().int().min(0).optional(),
  taxRate: z.number().min(0).max(100).optional(),
  weight: z.number().optional().nullable(),
  dimensions: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED", "DRAFT"]).optional(),
  isFeatured: z.boolean().optional(),
  reorderLevel: z.number().int().min(0).optional(),
  tags: z.string().optional().nullable(),
  // Accepted from the edit form but handled specially (not passed to update):
  imageUrl: z.string().optional().nullable(),
  initialStock: z.number().optional().nullable(),  // ignored on edit
}).strict();
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("products.read");
    if (error) return error;
    const product = await prisma.product.findUnique({
      where: { id: params.id },
      include: { images: true, category: true, brand: true, stock: true, reviews: { take: 10, orderBy: { createdAt: "desc" } } },
    });
    if (!product) return fail("Not found", 404);
    return ok({ ...product, totalStock: product.stock.reduce((s, x) => s + x.quantity, 0) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("products.update");
    if (error) return error;
    // Validate + whitelist fields (prevents mass-assignment / bad types).
    const parsed = updateSchema.parse(await req.json());
    // imageUrl + initialStock are handled separately, not written to Product.
    const { imageUrl, initialStock, ...data } = parsed;
    void initialStock; // initial stock only applies at creation
    // Empty relation ids from the form → null (avoids FK errors).
    if (data.preferredSupplierId === "") data.preferredSupplierId = null;
    if (data.categoryId === "") data.categoryId = null;
    if (data.brandId === "") data.brandId = null;
    if (Object.keys(data).length === 0 && imageUrl === undefined) return fail("No valid fields to update", 400);

    const product = await prisma.product.update({ where: { id: params.id }, data: data as any });

    // Update the primary product image if a new URL was provided.
    if (imageUrl !== undefined && imageUrl !== null && imageUrl !== "") {
      const existing = await prisma.productImage.findFirst({ where: { productId: params.id }, orderBy: { sortOrder: "asc" } });
      if (existing) await prisma.productImage.update({ where: { id: existing.id }, data: { url: imageUrl } });
      else await prisma.productImage.create({ data: { productId: params.id, url: imageUrl } });
    }
    await prisma.auditLog.create({ data: { action: "PRODUCT_UPDATE", entity: "Product", entityId: product.id, detail: product.name } });
    return ok(product);
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("products.delete");
    if (error) return error;
    await prisma.product.update({ where: { id: params.id }, data: { status: "ARCHIVED" } });
    await prisma.auditLog.create({ data: { action: "PRODUCT_DELETE", entity: "Product", entityId: params.id } });
    return ok({ archived: true });
  } catch (e) {
    return handleError(e);
  }
}
