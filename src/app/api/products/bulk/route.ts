import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(500),
  action: z.enum(["delete", "activate", "archive", "draft"]),
});

/**
 * Bulk operations on products. `delete` needs products.delete; status changes
 * need products.update. Note: "delete" is a SOFT delete (→ ARCHIVED), matching
 * the single-row delete, so products referenced by orders/POS never break FK
 * constraints. The action is audit-logged.
 */
export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const perm = body.action === "delete" ? "products.delete" : "products.update";
    const { error } = await requireAuth(perm);
    if (error) return error;

    const status =
      body.action === "activate" ? "ACTIVE" :
      body.action === "draft" ? "DRAFT" :
      "ARCHIVED"; // both "archive" and "delete" archive

    const res = await prisma.product.updateMany({ where: { id: { in: body.ids } }, data: { status } });
    const affected = res.count;
    await prisma.auditLog.create({
      data: { action: body.action === "delete" ? "PRODUCT_BULK_DELETE" : "PRODUCT_BULK_STATUS", entity: "Product", detail: `${affected} → ${status}` },
    });

    return ok({ affected });
  } catch (e) { return handleError(e); }
}
