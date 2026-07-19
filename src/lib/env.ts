/**
 * Lightweight environment validation. Warns about missing/insecure config at
 * runtime without crashing the app (so the project always boots for demos).
 */
let validated = false;

export function validateEnv() {
  if (validated) return;
  validated = true;

  const warn = (msg: string) => console.warn(`[env] ${msg}`);
  // Never hard-fail during `next build` (static analysis) — only at runtime.
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  // Opt-in strict mode for real production deployments: refuses to boot on a
  // weak secret (which would let attackers forge admin sessions). Demos/local
  // runs keep booting with a loud warning so nothing breaks unexpectedly.
  const strict = process.env.REQUIRE_STRONG_SECRET === "1" && !isBuildPhase;

  if (!process.env.DATABASE_URL) warn("DATABASE_URL is not set — set a PostgreSQL connection string in .env");

  const secret = process.env.NEXTAUTH_SECRET;
  const weak = !secret || secret.includes("change") || secret.length < 16;
  if (weak) {
    const msg = !secret
      ? "NEXTAUTH_SECRET is missing — set a strong secret: openssl rand -base64 32"
      : "NEXTAUTH_SECRET looks weak/default — replace it: openssl rand -base64 32";
    if (strict) {
      throw new Error(
        `[env] REFUSING TO START: ${msg}\n` +
        `A weak NextAuth secret lets attackers forge admin sessions. ` +
        `Set a strong NEXTAUTH_SECRET (or unset REQUIRE_STRONG_SECRET for a local/demo run).`
      );
    }
    warn("⚠️  " + msg + " — DO NOT deploy to production with this secret.");
  }
  if (!process.env.OPENROUTER_API_KEY) warn("OPENROUTER_API_KEY not set — AI assistant uses offline fallback.");
  if (!process.env.Ultra_Instance || !process.env.WA_Ultra_token) warn("UltraMsg not configured — WhatsApp messages will queue in demo mode.");
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) warn("SMTP not configured — emails will log to console in demo mode.");
  if (!process.env.REDIS_URL) warn("REDIS_URL not set — rate limiting uses in-memory (single-instance) store.");

  return {
    databaseUrl: process.env.DATABASE_URL || "",
    hasAI: !!process.env.OPENROUTER_API_KEY,
    hasWhatsApp: !!(process.env.Ultra_Instance && process.env.WA_Ultra_token),
    hasEmail: !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    hasRedis: !!process.env.REDIS_URL,
  };
}
