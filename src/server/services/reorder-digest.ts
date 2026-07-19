import { prisma } from "@/lib/prisma";
import { getInventoryForecast } from "./advanced-analytics";
import { sendEmail, reorderDigestEmail } from "./email";
import { formatMoney } from "@/lib/utils";

/**
 * Build and send the daily low-stock / reorder digest to the purchasing team.
 *
 * Recipient resolution (first hit wins):
 *   1. explicit `to` argument
 *   2. Setting key `purchasing_email`
 *   3. Setting key `business_email`
 *   4. the first SUPER_ADMIN / OWNER user's email
 *
 * Returns a small summary; safe to call from cron or an admin "Send now" button.
 * With no SMTP configured, the email logs to the console (demo mode).
 */
export async function sendReorderDigest(opts?: { to?: string | null; force?: boolean }) {
  const forecast = await getInventoryForecast();
  const items = forecast.suggestions;

  if (!items.length && !opts?.force) {
    return { sent: false, reason: "no-reorder-needed", count: 0 };
  }

  // Resolve recipient
  let to = opts?.to?.trim() || null;
  if (!to) {
    const setting = await prisma.setting.findFirst({ where: { key: { in: ["purchasing_email", "business_email"] } } });
    to = setting?.value?.trim() || null;
  }
  if (!to) {
    const admin = await prisma.user.findFirst({
      where: { role: { name: { in: ["SUPER_ADMIN", "BUSINESS_OWNER", "OWNER"] } } },
      select: { email: true },
      orderBy: { createdAt: "asc" },
    });
    to = admin?.email ?? null;
  }
  if (!to) return { sent: false, reason: "no-recipient", count: items.length };

  const base = process.env.NEXTAUTH_URL || "";
  const html = reorderDigestEmail({
    generatedAt: new Date().toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }),
    criticalCount: forecast.counts.critical,
    totalCount: items.length,
    totalReorderCost: formatMoney(forecast.totalReorderCost),
    actionUrl: base ? `${base}/admin/analytics` : undefined,
    items: items.slice(0, 40).map((r) => ({
      name: r.name,
      category: r.category,
      stock: r.stock,
      daysOfCover: r.daysOfCover,
      suggestedQty: r.suggestedQty,
      supplierName: r.supplierName,
      urgency: r.urgency,
      reorderCost: formatMoney(r.reorderCost),
    })),
  });

  const res = await sendEmail({
    to,
    subject: `Reorder digest — ${items.length} product(s) low${forecast.counts.critical ? ` (${forecast.counts.critical} critical)` : ""}`,
    html,
  });

  await prisma.auditLog.create({
    data: { action: "REORDER_DIGEST", entity: "System", entityId: "reorder-digest", detail: `${items.length} items → ${to}${res.ok ? "" : " (demo)"}` },
  }).catch(() => {});

  return { sent: true, emailed: !!res.ok, demo: !!(res as any).demo, to, count: items.length, critical: forecast.counts.critical };
}
