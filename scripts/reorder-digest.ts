/* eslint-disable no-console */
/**
 * Standalone daily reorder-digest job (for cron).
 *
 *   npm run reorder:digest
 *
 * Cron example (every day at 08:00):
 *   0 8 * * * cd /path/to/erp && npm run reorder:digest >> /var/log/omni-reorder.log 2>&1
 *
 * Recipient: Setting `purchasing_email` → `business_email` → first admin/owner.
 * With no SMTP configured the digest logs to the console (demo mode).
 */
import { sendReorderDigest } from "../src/server/services/reorder-digest";
import { prisma } from "../src/lib/prisma";

async function main() {
  const res = await sendReorderDigest();
  console.log(`[reorder-digest] ${JSON.stringify(res)}`);
}

main()
  .catch((e) => { console.error("[reorder-digest] failed:", e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
