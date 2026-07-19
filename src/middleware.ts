import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const STAFF_ROLES = new Set([
  "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "ACCOUNTANT",
  "CASHIER", "INVENTORY_STAFF", "CUSTOMER_SUPPORT",
]);

/** Baseline hardening headers applied to every matched response. */
function harden(res: NextResponse) {
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-DNS-Prefetch-Control", "off");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return res;
}

/**
 * Middleware for the /admin area.
 *
 * IMPORTANT (Vercel reliability): the AUTHORITATIVE auth gate lives in the Node
 * server component `src/app/admin/layout.tsx` (getServerSession), which reads the
 * session cookie reliably on any host. This middleware is intentionally
 * NON-BLOCKING for authentication — it only:
 *   1. adds security headers, and
 *   2. redirects a *positively-identified* CUSTOMER token away from /admin.
 *
 * We do NOT redirect to /login when we simply fail to read a token here. On
 * Edge/serverless, getToken can miss a valid `__Secure-` cookie (secret/cookie
 * -name/URL edge cases) — bouncing on that produced the "Welcome back → back to
 * login" loop. If there's genuinely no session, the Node layout handles it.
 */
export async function middleware(req: NextRequest) {
  // getToken tries both cookie names automatically; secureCookie is derived from
  // the request URL. We read it only to *optionally* bounce a known customer.
  let token: any = null;
  try {
    token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
      // Honour secure cookies whenever the request is HTTPS (Vercel) OR a secure
      // cookie was explicitly configured — matches how NextAuth set the cookie.
      secureCookie: req.nextUrl.protocol === "https:" || process.env.NEXTAUTH_URL?.startsWith("https://"),
    });
  } catch {
    token = null;
  }

  // Only bounce when we are CERTAIN this is a non-staff (customer) session.
  if (token?.role && !STAFF_ROLES.has(token.role as string)) {
    return harden(NextResponse.redirect(new URL("/account", req.url)));
  }

  // Otherwise let it through — the /admin server layout does the real gating.
  return harden(NextResponse.next());
}

export const config = {
  matcher: ["/admin/:path*"],
};
