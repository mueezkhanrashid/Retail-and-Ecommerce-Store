import { authenticator } from "otplib";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";

/** Generate a TOTP secret + provisioning QR (not enabled until verified). */

export const dynamic = "force-dynamic";
export async function POST() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const secret = authenticator.generateSecret();
    const email = session!.user.email ?? "user";
    const otpauth = authenticator.keyuri(email, "OmniRetail ERP", secret);
    const qrDataUrl = await QRCode.toDataURL(otpauth);

    // Store the pending secret (enabled only after /verify succeeds)
    await prisma.user.update({ where: { id: session!.user.id }, data: { twoFactorSecret: secret } });
    return ok({ secret, qrDataUrl });
  } catch (e) { return handleError(e); }
}
