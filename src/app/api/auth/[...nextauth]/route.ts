import NextAuth from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";

const handler = NextAuth(authOptions);

export { handler as GET };

/**
 * POST wrapper that adds **IP-based** brute-force protection to the credentials
 * sign-in endpoint (complements the per-email throttle inside `authorize`).
 * A single IP is limited to 20 credential attempts/minute — this blocks an
 * attacker who rotates through many email addresses from one machine.
 */
export async function POST(req: NextRequest, ctx: any) {
  const isCredentialSignIn = req.nextUrl.pathname.includes("/callback/credentials");
  if (isCredentialSignIn) {
    const rl = await rateLimitAsync(`login-ip:${clientIp(req)}`, 20, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute and try again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
      );
    }
  }
  return handler(req, ctx);
}
