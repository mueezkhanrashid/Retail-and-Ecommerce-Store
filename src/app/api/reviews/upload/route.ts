import { NextRequest } from "next/server";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { saveUploadedImage } from "@/lib/image-upload";

export const dynamic = "force-dynamic";

/**
 * Customer-facing image upload for review photos. Any signed-in user may use it
 * (customers included) — unlike /api/upload which requires products.update.
 * Same magic-byte validation, saved under /public/review-uploads.
 */
export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth(); // any authenticated user
    if (error) return error;

    const rl = await rateLimitAsync(`review-upload:${clientIp(req)}`, 15, 60_000);
    if (!rl.ok) return fail("Too many uploads. Please slow down.", 429);

    const form = await req.formData();
    const file = form.get("file") as File | null;
    const result = await saveUploadedImage(file, "review-uploads");
    if (!result.ok) return fail(result.error, result.status);
    return ok({ url: result.url });
  } catch (e) { return handleError(e); }
}
