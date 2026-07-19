import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("users.update");
    if (error) return error;
    const body = await req.json();
    const data: any = {};
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (body.roleId) data.roleId = body.roleId;
    if (body.name) data.name = body.name;
    if (body.phone !== undefined) data.phone = body.phone;
    const user = await prisma.user.update({ where: { id: params.id }, data });
    await prisma.auditLog.create({ data: { action: "USER_UPDATE", entity: "User", entityId: user.id } });
    return ok({ updated: true });
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("users.delete");
    if (error) return error;
    await prisma.user.update({ where: { id: params.id }, data: { isActive: false } });
    await prisma.auditLog.create({ data: { action: "USER_DEACTIVATE", entity: "User", entityId: params.id } });
    return ok({ deactivated: true });
  } catch (e) { return handleError(e); }
}
