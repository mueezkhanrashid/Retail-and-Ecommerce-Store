import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Staff activity feed — a compact, human-readable stream of recent team actions
 * (from the audit log) for the dashboard. Requires audit.read.
 * Query: ?limit=15
 */
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("audit.read");
    if (error) return error;
    const limit = Math.min(50, Math.max(5, parseInt(new URL(req.url).searchParams.get("limit") || "15", 10) || 15));

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { user: { select: { name: true, role: { select: { name: true } } } } },
    });

    const items = logs.map((l) => ({
      id: l.id,
      action: l.action,
      entity: l.entity,
      detail: l.detail,
      createdAt: l.createdAt,
      actor: l.user?.name ?? "System",
      role: l.user?.role?.name ?? null,
    }));

    // Small headline stat: actions in the last 24h.
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const last24h = await prisma.auditLog.count({ where: { createdAt: { gte: since } } });

    return ok({ items, last24h });
  } catch (e) { return handleError(e); }
}
