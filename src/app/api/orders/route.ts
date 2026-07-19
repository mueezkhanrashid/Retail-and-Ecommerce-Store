import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("orders.read");
    if (error) return error;
    const status = new URL(req.url).searchParams.get("status") ?? "";
    const orders = await prisma.order.findMany({
      where: status ? { status } : {},
      include: { customer: { select: { name: true, phone: true } }, items: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return ok(orders);
  } catch (e) {
    return handleError(e);
  }
}
