import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2, "Name is required").max(120),
  code: z.string().min(1, "Code is required").max(40).transform((s) => s.trim().toUpperCase()),
  address: z.string().max(300).optional().or(z.literal("")),
  phone: z.string().max(40).optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const { error } = await requireAuth("branches.read");
    if (error) return error;
    const branches = await prisma.branch.findMany({
      orderBy: { createdAt: "asc" },
      include: { warehouses: true, _count: { select: { orders: true, posSales: true, users: true } } },
    });
    return ok(branches);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("branches.create");
    if (error) return error;
    const input = createSchema.parse(await req.json());

    // Enforce the unique branch code with a friendly message (vs. a raw P2002).
    const existing = await prisma.branch.findUnique({ where: { code: input.code } });
    if (existing) return fail(`A branch with code "${input.code}" already exists.`, 409);

    const branch = await prisma.branch.create({
      data: {
        name: input.name,
        code: input.code,
        address: input.address || null,
        phone: input.phone || null,
        isActive: input.isActive ?? true,
      },
    });
    await prisma.auditLog.create({ data: { action: "BRANCH_CREATE", entity: "Branch", entityId: branch.id, detail: `${branch.name} (${branch.code})` } });
    return ok(branch, { status: 201 });
  } catch (e) { return handleError(e); }
}
