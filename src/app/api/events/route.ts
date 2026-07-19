import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { subscribe, type RealtimeEvent } from "@/server/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-Sent Events stream for real-time admin notifications.
 * Pushes ORDER / PAYMENT / LOW_STOCK / SYSTEM events as they happen.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user || (session.user as any).role === "CUSTOMER") {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let unsub: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: string) => {
        try { controller.enqueue(encoder.encode(data)); } catch { /* closed */ }
      };
      // Initial hello
      send(`event: hello\ndata: ${JSON.stringify({ ok: true })}\n\n`);

      unsub = subscribe((event: RealtimeEvent) => {
        send(`event: notify\ndata: ${JSON.stringify(event)}\n\n`);
      });

      // Heartbeat keeps the connection alive through proxies.
      heartbeat = setInterval(() => send(`: ping\n\n`), 25_000);
    },
    cancel() {
      unsub?.();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
