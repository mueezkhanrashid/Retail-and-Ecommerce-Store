import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { allPermissionKeys } from "@/config/rbac";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("roles.read");
    if (error) return error;
    const roles = await prisma.role.findMany({
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
      orderBy: { name: "asc" },
    });
    const allPerms = allPermissionKeys();
    // group permissions by module for the editor UI
    const grouped: Record<string, { key: string; label: string }[]> = {};
    for (const p of allPerms) {
      (grouped[p.module] ??= []).push({ key: p.key, label: p.action });
    }
    return ok({
      roles: roles.map((r) => ({
        id: r.id, name: r.name, label: r.label, description: r.description, isSystem: r.isSystem,
        users: r._count.users,
        permissions: r.permissions.map((p) => p.permission.key),
      })),
      modules: grouped,
    });
  } catch (e) { return handleError(e); }
}

const schema = z.object({ roleId: z.string(), permissions: z.array(z.string()) });

export async function PATCH(req: NextRequest) {
  try {
    const { error } = await requireAuth("roles.update");
    if (error) return error;
    const { roleId, permissions } = schema.parse(await req.json());
    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) return handleError(new Error("Role not found"));
    if (role.name === "SUPER_ADMIN") return handleError(new Error("Super Admin permissions cannot be edited"));

    const allPerms = await prisma.permission.findMany({ where: { key: { in: permissions } } });
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId } }),
      prisma.rolePermission.createMany({ data: allPerms.map((p) => ({ roleId, permissionId: p.id })) }),
    ]);
    await prisma.auditLog.create({ data: { action: "ROLE_UPDATE", entity: "Role", entityId: roleId, detail: `${permissions.length} permissions` } });
    return ok({ updated: true });
  } catch (e) { return handleError(e); }
}
