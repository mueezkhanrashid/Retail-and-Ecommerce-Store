import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AppShell } from "@/components/admin/app-shell";

// The admin area is gated in the Node runtime here (NOT only in Edge middleware).
// getServerSession reads the session cookie reliably on any host — this is what
// makes /admin work identically on localhost AND Vercel/serverless, where Edge
// getToken cookie/secret handling can be flaky. This layout is the AUTHORITATIVE
// gate; middleware only adds security headers now.
export const dynamic = "force-dynamic";

const STAFF_ROLES = new Set([
  "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "ACCOUNTANT",
  "CASHIER", "INVENTORY_STAFF", "CUSTOMER_SUPPORT",
]);

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role as string | undefined;

  if (!session?.user) redirect("/login?callbackUrl=/admin");
  if (!role || !STAFF_ROLES.has(role)) redirect("/account");

  return <AppShell>{children}</AppShell>;
}
