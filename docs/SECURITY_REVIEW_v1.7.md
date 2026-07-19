# 🔒 Deep Security Review — OmniRetail ERP v1.7.0

_Date: 2026-07-02 · Scope: full-stack (auth, API, data-flow, config)._

This review was triggered by two reported problems:
1. Foreign-key crashes (`P2003`) on `POSSale.create` and `AIConversation.create`.
2. Reported "direct access to /admin by typing the URL — no login page."

Both were investigated, fixed, and every fix was verified live. A broader audit of
weak points was also performed.

---

## 1. Root-cause: stale JWT after a database re-seed

The single root cause behind **both** reported issues is a **stale session token**:

- The app uses stateless **JWT sessions**. The token embeds `userId` and `branchId`.
- When the database is rebuilt / re-seeded, every row gets a **new `cuid`**, but the
  browser still holds a cookie with the **old IDs**.
- Old code trusted those IDs blindly:
  - `POSSale.create({ branchId: session.user.branchId })` → branch no longer exists → **P2003**.
  - `AIConversation.create({ userId: session.user.id })` → user no longer exists → **P2003**.
- The same stale-but-decodable token also let the holder **pass the middleware's
  `!!token` check**, which is likely what looked like "direct admin access."

### Fixes
| Area | Fix |
|---|---|
| **`requireAuth()`** (`src/lib/api.ts`) | Now **re-validates the user against the DB on every request**: rejects tokens whose user was deleted/deactivated or whose DB was re-seeded (401 `STALE_SESSION`). Reloads **fresh permissions + role + branchId** (so changes take effect without re-login). |
| **`posCheckout()`** (`services/pos.ts`) | Validates `branchId` exists (falls back to a real branch), drops an invalid `customerId` instead of crashing, and verifies **all product IDs exist** before insert. |
| **`getOrCreateConversation()`** (`services/ai-core.ts`) | Only attaches a `userId` that actually exists; otherwise stores `null`. |
| **`handleError()`** | Maps Prisma `P2003`/`P2025` to a clean **401 "session out of date"** instead of a confusing 500. |

**Verified:** POS sale with a bogus `customerId` → 201 OK (customer dropped); agent
call → 200 OK; **zero `P2003` in the server log**.

---

## 2. Access control (the "no login page" report)

The middleware *was* present, but only checked that *a* token existed. Hardened to a
**role-based gate** with defence-in-depth at three layers:

1. **Middleware** (`src/middleware.ts`) — `/admin/*` now requires a token whose role is
   in an explicit **staff-role allow-list**. Non-staff/absent → redirect to `/staff`.
   Runs *before* render, so there is **no flash of admin UI**.
2. **`requireAuth()`** — every admin API re-checks the live user + permission (server-side).
3. **`AppShell`** (client) — refuses to render the admin shell unless the session is a
   confirmed staff role (belt-and-suspenders).

**Verified live (no cookie):** `/admin`, `/admin/products`, `/admin/pos`, `/admin/users`,
`/admin/accounting` → **307 → /staff**; all admin APIs → **401**. Authenticated admin → 200.

---

## 3. Additional hardening in this pass

| Weak point | Mitigation |
|---|---|
| **No brute-force limit on login** | Added per-account throttle (5 failed attempts / min) in NextAuth `authorize`; surfaced as a friendly "too many attempts" message. **Verified:** attempts 6–7 blocked with `TOO_MANY_ATTEMPTS`. |
| **User enumeration via timing** | `authorize` now always runs a bcrypt compare (dummy hash when user missing) → constant-time response. |
| **Weak `NEXTAUTH_SECRET`** (forgeable JWTs) | Loud runtime warning; **opt-in hard-fail** (`REQUIRE_STRONG_SECRET=1`) refuses to boot in production on a weak/default secret. Documented in `.env.example`. |
| **Missing security headers** | Global headers via `next.config.mjs` + middleware: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `X-DNS-Prefetch-Control`. **Verified** on responses. |

---

## 4. Things audited and found already-secure ✅

- **Price tampering** — `createOrder()` / POS resolve prices **server-side** from the DB;
  client-supplied `unitPrice`/`name` are ignored (locked by unit tests).
- **IDOR** — customer order endpoints (`/api/account/orders/*`) verify
  `order.customerId === session customer.id` before acting.
- **SQL injection** — no `queryRaw`/`executeRaw` with user input anywhere; all access is
  through Prisma's parameterised query builder.
- **Public write surfaces** (`register`, `reset-password`, `forgot-password`,
  `sales-chat/draft-order`, `reviews`, `checkout`) — all rate-limited + Zod-validated.
- **2FA (TOTP)** — enforced in `authorize` when enabled per user.
- **Webhooks** — payment/WhatsApp webhooks verify signatures / are rate-limited.
- **RBAC** — 8 roles, per-permission `module.action` checks via `requireAuth(permission)`.

---

## 5. Accepted residual risk (documented, needs major upgrades)

- `npm audit` reports a few moderate/high advisories in transitive deps (Next.js, xlsx,
  nodemailer) that require **major** version bumps; tracked, not auto-applied to avoid
  breaking changes. Not exploitable in the self-hosted demo configuration.
- Rate limiting defaults to an **in-memory** store; set `REDIS_URL` for multi-instance
  deployments so limits are shared across nodes.

---

## 6. Production checklist

- [ ] Set a strong `NEXTAUTH_SECRET` (`openssl rand -base64 32`) and `REQUIRE_STRONG_SECRET=1`.
- [ ] Set `NEXTAUTH_URL` to the real HTTPS origin.
- [ ] Configure `REDIS_URL` for shared rate limiting.
- [ ] Serve behind HTTPS/TLS (enables `Secure` cookies) and consider an HSTS header at the proxy.
- [ ] Rotate the seeded demo passwords (`password123`).
