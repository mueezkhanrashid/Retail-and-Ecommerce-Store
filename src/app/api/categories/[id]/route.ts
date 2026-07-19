import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  parentId: z.string().optional().nullable(),
  description: z.string().max(500).optional().or(z.literal("")),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("categories.update");
    if (error) return error;

    const cat = await prisma.category.findUnique({ where: { id: params.id } });
    if (!cat) return fail("Category not found", 404);

    const input = updateSchema.parse(await req.json());

    // Guard against setting a category as its own parent (cycle).
    if (input.parentId) {
      if (input.parentId === params.id) return fail("A category can't be its own parent.", 400);
      const parent = await prisma.category.findUnique({ where: { id: input.parentId }, select: { id: true, parentId: true } });
      if (!parent) return fail("Selected parent category does not exist.", 400);
      if (parent.parentId === params.id) return fail("That would create a circular category tree.", 400);
    }

    const updated = await prisma.category.update({
      where: { id: params.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.parentId !== undefined ? { parentId: input.parentId || null } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
      },
    });
    await prisma.auditLog.create({ data: { action: "CATEGORY_UPDATE", entity: "Category", entityId: updated.id, detail: updated.name } });
    return ok(updated);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("categories.delete");
    if (error) return error;

    const cat = await prisma.category.findUnique({
      where: { id: params.id },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!cat) return fail("Category not found", 404);

    // FK-safe: refuse to delete a category that still has products or sub-categories.
    if (cat._count.products > 0) return fail(`Cannot delete "${cat.name}" — it has ${cat._count.products} product(s). Reassign them first.`, 409);
    if (cat._count.children > 0) return fail(`Cannot delete "${cat.name}" — it has ${cat._count.children} sub-categor${cat._count.children !== 1 ? "ies" : "y"}. Delete or move them first.`, 409);

    await prisma.category.delete({ where: { id: params.id } });
    await prisma.auditLog.create({ data: { action: "CATEGORY_DELETE", entity: "Category", entityId: params.id, detail: cat.name } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
