/* eslint-disable no-console */
/**
 * Standalone abandoned-cart reminder job (for cron).
 *
 *   npm run cart:remind
 *
 * Cron example (hourly):
 *   0 * * * * cd /path/to/erp && npm run cart:remind >> /var/log/omni-cart.log 2>&1
 */
import { processAbandonedCarts } from "../src/server/services/abandoned-cart";
import { prisma } from "../src/lib/prisma";

async function main() {
  const res = await processAbandonedCarts();
  console.log(`[abandoned-cart] candidates=${res.candidates} sent=${res.sent}`);
}

main()
  .catch((e) => { console.error("[abandoned-cart] failed:", e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
