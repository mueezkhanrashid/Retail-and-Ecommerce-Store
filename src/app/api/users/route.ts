import { NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("users.read");
    if (error) return error;
    const users = await prisma.user.findMany({
      where: { role: { name: { not: "CUSTOMER" } } },
      include: { role: { select: { name: true, label: true } }, branch: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });
    return ok(users.map((u) => ({
      id: u.id, name: u.name, email: u.email, phone: u.phone, isActive: u.isActive,
      role: u.role.label, roleName: u.role.name, branch: u.branch?.name ?? null,
      lastLoginAt: u.lastLoginAt, twoFactorEnabled: u.twoFactorEnabled,
    })));
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  name: z.string().min(2), email: z.string().email(), password: z.string().min(6),
  roleId: z.string(), phone: z.string().optional(), branchId: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("users.create");
    if (error) return error;
    const input = schema.parse(await req.json());
    const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) return fail("Email already in use", 409);
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email.toLowerCase(), passwordHash, roleId: input.roleId, phone: input.phone, branchId: input.branchId || null },
    });
    await prisma.auditLog.create({ data: { action: "USER_CREATE", entity: "User", entityId: user.id, detail: user.email } });
    return ok({ id: user.id }, { status: 201 });
  } catch (e) { return handleError(e); }
}
