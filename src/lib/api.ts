import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, hasPermission } from "./auth";
import { prisma } from "./prisma";
import { ZodError } from "zod";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

export function handleError(e: unknown) {
  if (e instanceof ZodError) {
    return fail("Validation failed", 422, { issues: e.flatten().fieldErrors });
  }
  // Prisma foreign-key / not-found errors usually mean a stale reference
  // (e.g. a JWT that survived a DB re-seed). Surface a clear 401 so the client
  // re-authenticates instead of a confusing 500.
  const code = (e as any)?.code;
  if (code === "P2003" || code === "P2025") {
    console.error("[API ERROR] stale reference (", code, ") — session likely invalid:", (e as any)?.message);
    return fail("Your session is out of date. Please sign in again.", 401, { code: "STALE_SESSION" });
  }
  console.error("[API ERROR]", e);
  const msg = e instanceof Error ? e.message : "Internal server error";
  return fail(msg, 500);
}

/**
 * Require an authenticated session, optionally with a permission.
 *
 * SECURITY: We do not trust the JWT blindly. The user id embedded in the token
 * is re-validated against the database on every request, and permissions +
 * active status are reloaded fresh. This:
 *   - rejects stale tokens whose user was deleted/deactivated or whose DB was
 *     re-seeded (prevents FK crashes AND stale-token access), and
 *   - makes role/permission changes take effect immediately (no re-login).
 */
export async function requireAuth(permission?: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { error: fail("Unauthorized", 401), session: null };
  }

  // Re-validate the account against the live database.
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      isActive: true,
      branchId: true,
      role: { select: { name: true, permissions: { select: { permission: { select: { key: true } } } } } },
    },
  });

  if (!dbUser || !dbUser.isActive) {
    return { error: fail("Your session is no longer valid. Please sign in again.", 401, { code: "STALE_SESSION" }), session: null };
  }

  // Overlay fresh, authoritative values onto the session object.
  const freshPermissions = dbUser.role?.permissions.map((p) => p.permission.key) ?? [];
  session.user.permissions = freshPermissions;
  (session.user as any).role = dbUser.role?.name;
  (session.user as any).branchId = dbUser.branchId;

  if (permission && !hasPermission(freshPermissions, permission)) {
    return { error: fail("Forbidden — missing permission: " + permission, 403), session: null };
  }
  return { error: null, session };
}
