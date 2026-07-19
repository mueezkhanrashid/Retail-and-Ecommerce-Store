import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  code: z.string().min(1).max(40).transform((s) => s.trim().toUpperCase()).optional(),
  address: z.string().max(300).optional().or(z.literal("")),
  phone: z.string().max(40).optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("branches.read");
    if (error) return error;
    const branch = await prisma.branch.findUnique({
      where: { id: params.id },
      include: { warehouses: true, _count: { select: { orders: true, posSales: true, users: true, stock: true } } },
    });
    if (!branch) return fail("Branch not found", 404);
    return ok(branch);
  } catch (e) { return handleError(e); }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("branches.update");
    if (error) return error;

    const branch = await prisma.branch.findUnique({ where: { id: params.id } });
    if (!branch) return fail("Branch not found", 404);

    const input = updateSchema.parse(await req.json());

    // If the code is changing, keep it unique.
    if (input.code && input.code !== branch.code) {
      const clash = await prisma.branch.findUnique({ where: { code: input.code } });
      if (clash) return fail(`A branch with code "${input.code}" already exists.`, 409);
    }

    const updated = await prisma.branch.update({
      where: { id: params.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.address !== undefined ? { address: input.address || null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
    await prisma.auditLog.create({ data: { action: "BRANCH_UPDATE", entity: "Branch", entityId: updated.id, detail: `${updated.name} (${updated.code})` } });
    return ok(updated);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("branches.delete");
    if (error) return error;

    const branch = await prisma.branch.findUnique({
      where: { id: params.id },
      include: { _count: { select: { orders: true, posSales: true, users: true, stock: true, warehouses: true } } },
    });
    if (!branch) return fail("Branch not found", 404);

    // Prevent deletion when the branch is still referenced (would cause an FK
    // violation and orphan financial/inventory history). Guide the admin to
    // deactivate instead.
    const c = branch._count;
    const blockers: string[] = [];
    if (c.orders) blockers.push(`${c.orders} order${c.orders !== 1 ? "s" : ""}`);
    if (c.posSales) blockers.push(`${c.posSales} POS sale${c.posSales !== 1 ? "s" : ""}`);
    if (c.users) blockers.push(`${c.users} staff member${c.users !== 1 ? "s" : ""}`);
    if (c.stock) blockers.push(`${c.stock} stock record${c.stock !== 1 ? "s" : ""}`);
    if (c.warehouses) blockers.push(`${c.warehouses} warehouse${c.warehouses !== 1 ? "s" : ""}`);
    if (blockers.length) {
      return fail(
        `Cannot delete "${branch.name}" — it still has ${blockers.join(", ")}. Deactivate it instead to preserve history.`,
        409
      );
    }

    // Don't allow deleting the very last branch (the app needs at least one).
    const total = await prisma.branch.count();
    if (total <= 1) return fail("You can't delete the only remaining branch.", 409);

    await prisma.branch.delete({ where: { id: params.id } });
    await prisma.auditLog.create({ data: { action: "BRANCH_DELETE", entity: "Branch", entityId: params.id, detail: `${branch.name} (${branch.code})` } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
