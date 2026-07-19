import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, handleError } from "@/lib/api";
import { autodraftPurchaseOrder, autodraftByPreferredSupplier } from "@/server/services/purchasing";

export const dynamic = "force-dynamic";

const schema = z.object({
  // Manual mode: one supplier for all items.
  supplierId: z.string().min(1).optional(),
  // Auto mode: group items by each product's preferred supplier.
  groupBySupplier: z.boolean().optional(),
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().int().positive(),
  })).min(1).max(200),
  notes: z.string().max(400).optional().nullable(),
});

/**
 * Create DRAFT purchase order(s) from reorder suggestions (unit costs from DB).
 * - groupBySupplier: true → one draft per preferred supplier (returns {drafts, unassigned})
 * - else supplierId → a single draft for all items (returns the PO)
 */
export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("purchasing.create");
    if (error) return error;
    const input = schema.parse(await req.json());

    if (input.groupBySupplier) {
      const result = await autodraftByPreferredSupplier(input.items);
      return ok(result, { status: 201 });
    }
    if (!input.supplierId) return ok({ error: "supplierId required" }, { status: 400 });
    const po = await autodraftPurchaseOrder({ supplierId: input.supplierId, items: input.items, notes: input.notes });
    return ok(po, { status: 201 });
  } catch (e) { return handleError(e); }
}
