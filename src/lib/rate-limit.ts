/**
 * Rate limiter with optional Redis backend, in priority order:
 *  1. Upstash Redis (HTTP REST) — set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN.
 *     Best for serverless / Vercel (no TCP sockets). Recommended.
 *  2. Self-hosted / TCP Redis — set REDIS_URL to a valid redis:// or rediss:// URL (ioredis).
 *  3. In-memory sliding window — single-instance fallback (default).
 *
 * All init is defensive: an empty, malformed, or non-redis URL never throws —
 * it just falls through to the next backend. Async API so callers can `await`.
 */
import type Redis from "ioredis";

type UpstashClient = { incr: (k: string) => Promise<number>; pexpire: (k: string, ms: number) => Promise<number>; pttl: (k: string) => Promise<number> };

let ioredisClient: Redis | null = null;
let upstashClient: UpstashClient | null = null;
let tried = false;

/** Only a real redis:// / rediss:// URL is valid for ioredis. Exported for tests. */
export function isValidRedisUrl(url: string | undefined): url is string {
  if (!url || !url.trim()) return false;
  try {
    const u = new URL(url.trim());
    return u.protocol === "redis:" || u.protocol === "rediss:";
  } catch {
    return false;
  }
}

function initBackends() {
  if (tried) return;
  tried = true;

  // 1) Upstash REST (preferred for serverless).
  const upUrl = (process.env.UPSTASH_REDIS_REST_URL || "").trim();
  const upToken = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (upUrl && upToken) {
    try {
      const { Redis: Upstash } = require("@upstash/redis");
      upstashClient = new Upstash({ url: upUrl, token: upToken }) as UpstashClient;
      console.log("[rate-limit] Using Upstash Redis (REST).");
      return;
    } catch (e) {
      console.warn("[rate-limit] Upstash init failed, trying next backend:", String(e).slice(0, 120));
    }
  }

  // 2) TCP Redis via ioredis — only if REDIS_URL is a *valid* redis URL.
  const redisUrl = (process.env.REDIS_URL || "").trim();
  if (isValidRedisUrl(redisUrl)) {
    try {
      const IORedis = require("ioredis");
      ioredisClient = new IORedis(redisUrl, { maxRetriesPerRequest: 2, lazyConnect: false });
      ioredisClient!.on("error", (e: Error) => console.warn("[rate-limit] Redis error:", e.message));
      console.log("[rate-limit] Using TCP Redis (ioredis).");
      return;
    } catch (e) {
      console.warn("[rate-limit] Redis init failed, using in-memory:", String(e).slice(0, 120));
    }
  } else if (redisUrl) {
    // A value was provided but it isn't a redis:// URL (e.g. an Upstash REST URL
    // pasted into the wrong var). Warn clearly instead of crashing.
    console.warn("[rate-limit] REDIS_URL is not a valid redis:// URL — ignoring. For Upstash, set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN instead. Using in-memory.");
  }

  console.log("[rate-limit] Using in-memory store (single instance).");
}

// ---- In-memory fallback ----
type Entry = { count: number; resetAt: number };
const buckets = new Map<string, Entry>();

function memoryLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || now > entry.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0 };
  }
  if (entry.count >= limit) return { ok: false, remaining: 0, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  entry.count++;
  return { ok: true, remaining: limit - entry.count, retryAfter: 0 };
}

export interface RateResult { ok: boolean; remaining: number; retryAfter: number; backend: "redis" | "memory"; }

/** Async rate limit. limit per windowMs for the given key. */
export async function rateLimitAsync(key: string, limit = 10, windowMs = 60_000): Promise<RateResult> {
  initBackends();
  const client = upstashClient || ioredisClient;
  if (client) {
    try {
      const rkey = `rl:${key}`;
      const count = await client.incr(rkey);
      if (count === 1) await client.pexpire(rkey, windowMs);
      if (count > limit) {
        const ttl = await client.pttl(rkey);
        return { ok: false, remaining: 0, retryAfter: Math.ceil((ttl > 0 ? ttl : windowMs) / 1000), backend: "redis" };
      }
      return { ok: true, remaining: Math.max(0, limit - count), retryAfter: 0, backend: "redis" };
    } catch {
      // fall through to memory on any redis hiccup
    }
  }
  return { ...memoryLimit(key, limit, windowMs), backend: "memory" };
}

/** Synchronous in-memory limiter (kept for existing callers). */
export function rateLimit(key: string, limit = 10, windowMs = 60_000) {
  return memoryLimit(key, limit, windowMs);
}

/** Best-effort client IP from request headers. */
export function clientIp(req: Request): string {
  const h = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return h || req.headers.get("x-real-ip") || "local";
}
