import { NextRequest } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { sendEmail, resetPasswordEmail } from "@/server/services/email";

const schema = z.object({ email: z.string().email() });

export async function POST(req: NextRequest) {
  try {
    const rl = rateLimit(`forgot:${clientIp(req)}`, 5, 60_000);
    if (!rl.ok) return fail(`Too many attempts. Try again in ${rl.retryAfter}s.`, 429);
    const { email } = schema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user) {
      const token = crypto.randomBytes(24).toString("hex");
      const exp = new Date(Date.now() + 1000 * 60 * 30);
      await prisma.user.update({ where: { id: user.id }, data: { resetToken: token, resetTokenExp: exp } });

      const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
      const resetUrl = `${base}/reset-password?token=${token}`;
      const sent = await sendEmail({ to: user.email, subject: "Reset your OmniRetail password", html: resetPasswordEmail(user.name, resetUrl) });

      // When SMTP isn't configured (demo), return the token so the flow is testable.
      return ok({
        message: sent.ok ? "A reset link has been sent to your email." : "Reset link generated (demo — configure SMTP to email it).",
        ...(sent.ok ? {} : { resetToken: token }),
      });
    }
    return ok({ message: "If the email exists, a reset link has been sent." });
  } catch (e) { return handleError(e); }
}
