import { NextRequest } from "next/server";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { saveUploadedImage } from "@/lib/image-upload";

export const dynamic = "force-dynamic";

/**
 * Admin/staff image upload for product images. Requires products.update.
 * Validation + persistence is shared with the customer review uploader via
 * src/lib/image-upload.ts (magic-byte sniffing, size cap, verified extension).
 */
export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("products.update");
    if (error) return error;

    // Throttle uploads (prevents disk-fill / abuse): 30/min per IP.
    const rl = await rateLimitAsync(`upload:${clientIp(req)}`, 30, 60_000);
    if (!rl.ok) return fail("Too many uploads. Please slow down.", 429);

    const form = await req.formData();
    const file = form.get("file") as File | null;
    const result = await saveUploadedImage(file, "uploads");
    if (!result.ok) return fail(result.error, result.status);
    return ok({ url: result.url });
  } catch (e) { return handleError(e); }
}
