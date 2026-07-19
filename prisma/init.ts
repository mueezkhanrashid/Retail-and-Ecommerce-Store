/* eslint-disable no-console */
/**
 * Production first-run initialiser (idempotent).
 *
 * Runs automatically on startup (see `npm run start:prod` and the Docker
 * entrypoint). It seeds the database with base data (roles, permissions, admin
 * user, settings, demo catalogue) ONLY when the database is empty — so restarts
 * and redeploys never wipe live data.
 *
 * Table creation is handled by `prisma migrate deploy` (run just before this),
 * which applies all migrations to a fresh PostgreSQL database.
 */
import { prisma } from "../src/lib/prisma";
import { seedDatabase } from "./seed";

async function main() {
  let alreadySeeded = false;
  try {
    alreadySeeded = (await prisma.role.count()) > 0;
  } catch (e) {
    console.error("[init] Could not query the database. Ensure migrations ran and DATABASE_URL is correct.");
    throw e;
  }

  if (alreadySeeded) {
    console.log("[init] Database already initialised — skipping seed (existing data preserved).");
    return;
  }

  console.log("[init] Empty database detected — running first-run seed...");
  await seedDatabase();
  console.log("[init] First-run initialisation complete.");
}

main()
  .catch(async (e) => {
    console.error("[init] Initialisation failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
