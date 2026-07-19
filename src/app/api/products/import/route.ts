import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { slugify } from "@/lib/utils";
import { addStock } from "@/server/services/inventory";


export const dynamic = "force-dynamic";
const rowSchema = z.object({
  name: z.string().min(1),
  costPrice: z.coerce.number().nonnegative().default(0),
  sellingPrice: z.coerce.number().nonnegative().default(0),
  stock: z.coerce.number().int().default(0),
  category: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("products.import");
    if (error) return error;
    const body = await req.json() as { rows: any[]; mode?: "create" | "upsert" };
    const rows = body.rows;
    const mode = body.mode === "upsert" ? "upsert" : "create";
    if (!Array.isArray(rows) || rows.length === 0) return ok({ created: 0, updated: 0, failed: 0 });

    const branch = await prisma.branch.findFirst();
    let created = 0, updated = 0, failed = 0;
    let baseCount = await prisma.product.count();
    // Cache resolved/created categories by lower-cased name to avoid dupes + repeat lookups.
    const categoryCache = new Map<string, string>();

    async function resolveCategory(name?: string): Promise<string | null> {
      const clean = (name ?? "").trim();
      if (!clean) return null;
      const key = clean.toLowerCase();
      if (categoryCache.has(key)) return categoryCache.get(key)!;
      let cat = await prisma.category.findFirst({ where: { name: { equals: clean, mode: "insensitive" } } });
      if (!cat) {
        cat = await prisma.category.create({ data: { name: clean, slug: slugify(clean) + "-" + Date.now().toString(36) + "-" + categoryCache.size } });
      }
      categoryCache.set(key, cat.id);
      return cat.id;
    }

    for (const raw of rows) {
      try {
        const r = rowSchema.parse(raw);
        const categoryId = await resolveCategory(r.category);

        // Upsert mode: if a product with the given SKU exists, UPDATE it
        // (price / cost / category) and SET its stock to the given quantity.
        if (mode === "upsert" && r.sku && r.sku.trim()) {
          const existing = await prisma.product.findUnique({ where: { sku: r.sku.trim() }, select: { id: true } });
          if (existing) {
            await prisma.product.update({
              where: { id: existing.id },
              data: {
                sellingPrice: Math.round(r.sellingPrice * 100),
                costPrice: Math.round(r.costPrice * 100),
                ...(categoryId ? { categoryId } : {}),
              },
            });
            if (branch) {
              const level = await prisma.stockLevel.findUnique({ where: { productId_branchId: { productId: existing.id, branchId: branch.id } }, select: { quantity: true } });
              const current = level?.quantity ?? 0;
              const delta = r.stock - current;
              if (delta !== 0) await addStock(existing.id, branch.id, delta, "IN", "IMPORT_UPDATE");
            }
            updated++;
            continue;
          }
        }

        baseCount++;
        const sku = (r.sku && r.sku.trim()) || `SKU-${String(baseCount).padStart(4, "0")}`;
        const barcode = (r.barcode && r.barcode.trim()) || `200${String(1000000 + baseCount).padStart(10, "0")}`;
        const p = await prisma.product.create({
          data: {
            name: r.name.trim(),
            slug: slugify(r.name) + "-" + baseCount,
            sku, barcode, categoryId,
            costPrice: Math.round(r.costPrice * 100),
            sellingPrice: Math.round(r.sellingPrice * 100),
            taxRate: 17, status: "ACTIVE",
          },
        });
        if (r.stock > 0 && branch) await addStock(p.id, branch.id, r.stock, "IN", "IMPORT");
        created++;
      } catch { failed++; }
    }
    await prisma.auditLog.create({ data: { action: "PRODUCT_IMPORT", entity: "Product", detail: `${created} created, ${updated} updated, ${failed} failed (${mode})` } });
    return ok({ created, updated, failed });
  } catch (e) { return handleError(e); }
}
