/**
 * Pure, dependency-free permission helpers. Safe to import from BOTH server and
 * client components (contains NO Prisma / server-only imports), which prevents
 * PrismaClient from being bundled into the browser.
 */
export function hasPermission(permissions: string[] | undefined, key: string): boolean {
  if (!permissions) return false;
  if (permissions.includes("*")) return true;
  return permissions.includes(key);
}
