import { NextRequest } from "next/server";
import { ok, handleError } from "@/lib/api";
import { rateLimitAsync } from "@/lib/rate-limit";
import { handleInboundWhatsApp } from "@/server/services/whatsapp-agent";

/**
 * UltraMsg inbound webhook. Configure this URL in your UltraMsg instance settings.
 * UltraMsg posts JSON like: { event_type, data: { from, body, ... } }.
 * We extract the sender + text, run the AI sales agent, and reply.
 */
export async function POST(req: NextRequest) {
  try {
    // Optional shared-secret check (set WA_WEBHOOK_TOKEN to enable)
    const token = process.env.WA_WEBHOOK_TOKEN;
    if (token) {
      const provided = req.nextUrl.searchParams.get("token") || req.headers.get("x-webhook-token");
      if (provided !== token) return ok({ ignored: true });
    }

    const payload = await req.json().catch(() => ({}));
    const data = payload?.data ?? payload;
    const from: string = data?.from || data?.author || data?.chatId || "";
    const body: string = data?.body || data?.message || data?.text || "";
    const fromMe: boolean = data?.fromMe === true || data?.self === true;

    // Ignore our own outbound echoes and empty/non-text events
    if (fromMe || !from || !body) return ok({ ignored: true });

    const rl = await rateLimitAsync(`wa-in:${from}`, 15, 60_000);
    if (!rl.ok) return ok({ throttled: true });

    const result = await handleInboundWhatsApp(from, body);
    return ok({ replied: true, reply: result.reply });
  } catch (e) { return handleError(e); }
}

// Some providers verify webhooks with a GET challenge.
export async function GET() {
  return ok({ status: "OmniRetail WhatsApp webhook ready" });
}
