import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("returns.read");
    if (error) return error;
    const returns = await prisma.returnRequest.findMany({ include: { order: { select: { orderNumber: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
    return ok(returns);
  } catch (e) { return handleError(e); }
}

const schema = z.object({ orderId: z.string().optional(), type: z.string().default("RETURN"), reason: z.string().optional(), refundAmount: z.number().int().default(0) });

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("returns.process");
    if (error) return error;
    const input = schema.parse(await req.json());
    const count = await prisma.returnRequest.count();
    const r = await prisma.returnRequest.create({ data: { ...input, rmaNumber: `RMA-${2000 + count + 1}` } });
    return ok(r, { status: 201 });
  } catch (e) { return handleError(e); }
}
