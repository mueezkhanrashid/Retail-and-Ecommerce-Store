import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const itemSchema = z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(999) });
const updateSchema = z.object({
  name: z.string().min(2).max(140).optional(),
  description: z.string().max(1000).optional().or(z.literal("")),
  imageUrl: z.string().max(1000).optional().or(z.literal("")),
  price: z.number().int().min(0).optional(),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).optional(),
  isFeatured: z.boolean().optional(),
  items: z.array(itemSchema).min(2).max(20).optional(),
}).strict();

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("bundles.update");
    if (error) return error;
    const input = updateSchema.parse(await req.json());

    const existing = await prisma.bundle.findUnique({ where: { id: params.id } });
    if (!existing) return fail("Bundle not found", 404);

    const data: any = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.description !== undefined) data.description = input.description || null;
    if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl || null;
    if (input.price !== undefined) data.price = input.price;
    if (input.status !== undefined) data.status = input.status;
    if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;

    if (input.items) {
      const seen = new Set<string>();
      const items = input.items.filter((it) => { if (seen.has(it.productId)) return false; seen.add(it.productId); return true; });
      const found = await prisma.product.findMany({ where: { id: { in: items.map((i) => i.productId) } }, select: { id: true } });
      if (found.length !== items.length) return fail("One or more selected products do not exist.", 400);
      // Replace the item set atomically
      await prisma.bundleItem.deleteMany({ where: { bundleId: params.id } });
      data.items = { create: items.map((it) => ({ productId: it.productId, quantity: it.quantity })) };
    }

    const bundle = await prisma.bundle.update({ where: { id: params.id }, data, include: { items: true } });
    await prisma.auditLog.create({ data: { action: "BUNDLE_UPDATE", entity: "Bundle", entityId: bundle.id, detail: bundle.name } });
    return ok(bundle);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("bundles.delete");
    if (error) return error;
    const existing = await prisma.bundle.findUnique({ where: { id: params.id } });
    if (!existing) return fail("Bundle not found", 404);
    await prisma.bundle.delete({ where: { id: params.id } }); // BundleItem cascades
    await prisma.auditLog.create({ data: { action: "BUNDLE_DELETE", entity: "Bundle", entityId: params.id, detail: existing.name } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
