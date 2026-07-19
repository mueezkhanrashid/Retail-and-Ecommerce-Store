import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authenticator } from "otplib";
import { prisma } from "./prisma";
import { rateLimitAsync } from "./rate-limit";

/**
 * Resolve a role's permission keys from the DB (short in-memory cache).
 * Used by the session callback so the JWT itself can stay small (role only).
 */
const _permCache = new Map<string, { keys: string[]; at: number }>();
async function getPermissionsForRole(role?: string | null): Promise<string[]> {
  if (!role) return [];
  const cached = _permCache.get(role);
  if (cached && Date.now() - cached.at < 30_000) return cached.keys;
  try {
    const dbRole = await prisma.role.findUnique({
      where: { name: role },
      select: { permissions: { select: { permission: { select: { key: true } } } } },
    });
    const keys = dbRole?.permissions.map((p) => p.permission.key) ?? [];
    _permCache.set(role, { keys, at: Date.now() });
    return keys;
  } catch {
    return cached?.keys ?? [];
  }
}

/** Sentinel error thrown when a valid password is given but a 2FA code is required/invalid. */
export const TWO_FACTOR_REQUIRED = "2FA_REQUIRED";
/** Sentinel error thrown when too many failed login attempts are made. */
export const TOO_MANY_ATTEMPTS = "TOO_MANY_ATTEMPTS";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  secret: process.env.NEXTAUTH_SECRET,
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totp: { label: "2FA Code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email.toLowerCase();

        // Brute-force protection: throttle failed attempts per account
        // (5 per minute). Successful logins reset the counter.
        const rl = await rateLimitAsync(`login:${email}`, 5, 60_000);
        if (!rl.ok) throw new Error(TOO_MANY_ATTEMPTS);

        let user;
        try {
          user = await prisma.user.findUnique({
            where: { email },
            include: { role: { include: { permissions: { include: { permission: true } } } } },
          });
        } catch (e) {
          // A DB connection/migration problem (common right after a fresh deploy)
          // must not look like "wrong password" — surface it clearly in the logs.
          console.error("[auth] Database error during login — is DATABASE_URL set and migrated?", String(e).slice(0, 200));
          return null;
        }

        // Helpful hint when the database has no users at all (not seeded yet).
        if (!user) {
          const total = await prisma.user.count().catch(() => -1);
          if (total === 0) {
            console.error("[auth] Login failed: the database has NO users. Run `npm run db:init` (or set the Vercel build command to `vercel-build`) to seed demo accounts.");
          }
        }

        // Compare against a dummy hash even when the user is missing to keep the
        // response time constant (avoids user-enumeration via timing).
        const hash = user?.passwordHash ?? "$2a$10$0000000000000000000000000000000000000000000000000000";
        const ok = await bcrypt.compare(credentials.password, hash);
        if (!user || !user.isActive || !ok) return null;

        // Two-factor challenge: if enabled, require a valid TOTP code.
        if (user.twoFactorEnabled && user.twoFactorSecret) {
          const code = credentials.totp?.trim();
          if (!code) throw new Error(TWO_FACTOR_REQUIRED);
          const valid = authenticator.verify({ token: code, secret: user.twoFactorSecret });
          if (!valid) throw new Error(TWO_FACTOR_REQUIRED);
        }

        await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        await prisma.auditLog.create({
          data: { userId: user.id, action: "LOGIN", entity: "User", entityId: user.id },
        });

        const permissions = user.role.permissions.map((p) => p.permission.key);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role.name,
          roleLabel: user.role.label,
          permissions,
          branchId: user.branchId,
        } as any;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Keep the JWT SMALL — only role + id + branch go in the token. The
        // full permissions list is deliberately NOT stored here: a large
        // permissions array bloats the encrypted session cookie past the ~4KB
        // browser limit, which forces cookie CHUNKING. On some hosts (notably
        // Vercel edge middleware) chunked `__Secure-` cookies aren't reliably
        // reassembled, so `withAuth` sees no token and bounces protected /admin
        // requests back to /login (the "Welcome back → back to login" loop).
        // Permissions are re-loaded from the DB on demand in `requireAuth`.
        token.role = (user as any).role;
        token.branchId = (user as any).branchId;
        token.uid = (user as any).id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.uid;
        (session.user as any).role = token.role;
        (session.user as any).branchId = token.branchId;
        // Permissions for the CURRENT role are fetched fresh here (keeps the
        // JWT tiny while the client still sees an up-to-date permission set).
        (session.user as any).permissions = await getPermissionsForRole(token.role as string | undefined);
      }
      return session;
    },
  },
};

// Re-export the client-safe permission helper for back-compat with existing
// server-side imports. Client components must import from "@/lib/permissions"
// directly to avoid pulling Prisma into the browser bundle.
export { hasPermission } from "./permissions";
