import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Audit log viewer with server-side filtering.
 * Query params: action, entity, q (user/detail search), from, to (ISO dates),
 * page, pageSize. Also returns the distinct action list for the filter dropdown.
 */
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("audit.read");
    if (error) return error;

    const sp = new URL(req.url).searchParams;
    const action = sp.get("action")?.trim() || "";
    const entity = sp.get("entity")?.trim() || "";
    const q = sp.get("q")?.trim() || "";
    const from = sp.get("from");
    const to = sp.get("to");
    const page = Math.max(1, parseInt(sp.get("page") || "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(5, parseInt(sp.get("pageSize") || "25", 10) || 25));

    const where: any = {};
    if (action) where.action = action;
    if (entity) where.entity = { contains: entity, mode: "insensitive" };
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999); // inclusive end-of-day
        where.createdAt.lte = end;
      }
    }
    if (q) {
      where.OR = [
        { detail: { contains: q, mode: "insensitive" } },
        { entityId: { contains: q, mode: "insensitive" } },
        { user: { is: { name: { contains: q, mode: "insensitive" } } } },
      ];
    }

    const [logs, total, actionsRaw] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    ]);

    return ok({
      logs,
      total,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
      actions: actionsRaw.map((a) => a.action),
    });
  } catch (e) { return handleError(e); }
}
