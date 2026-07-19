import { prisma } from "@/lib/prisma";

/**
 * Agent long-term memory. Durable facts/preferences the agent recalls across
 * sessions. Scoped per-user (private) by default. Values are plain text the
 * agent chose to remember (e.g. "prefers concise answers", "reorder threshold 15").
 */

export async function rememberFact(userId: string, key: string, value: string, kind: "FACT" | "PREFERENCE" | "GOAL" = "FACT") {
  const k = key.slice(0, 80);
  const existing = await prisma.agentMemory.findFirst({ where: { userId, key: k, scope: "USER" } });
  if (existing) {
    return prisma.agentMemory.update({ where: { id: existing.id }, data: { value: value.slice(0, 500), kind } });
  }
  return prisma.agentMemory.create({ data: { userId, scope: "USER", kind, key: k, value: value.slice(0, 500) } });
}

export async function getMemories(userId: string, limit = 30) {
  return prisma.agentMemory.findMany({
    where: { OR: [{ userId, scope: "USER" }, { scope: "GLOBAL" }] },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });
}

export async function forgetMemory(userId: string, id: string) {
  // Only allow deleting the caller's own memories.
  const mem = await prisma.agentMemory.findUnique({ where: { id } });
  if (!mem || (mem.userId && mem.userId !== userId)) return { ok: false };
  await prisma.agentMemory.delete({ where: { id } });
  return { ok: true };
}

/** Compact memory block for the system prompt. */
export async function memoryContext(userId: string): Promise<string> {
  const mems = await getMemories(userId, 20);
  if (mems.length === 0) return "";
  return "THINGS I REMEMBER ABOUT THIS USER / BUSINESS:\n" +
    mems.map((m) => `- [${m.kind}] ${m.key}: ${m.value}`).join("\n");
}
