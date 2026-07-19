// ============================================================
// In-process real-time event bus for Server-Sent Events (SSE).
// Self-hosted single-instance friendly (no extra server/port/Redis).
// For multi-instance, swap this for a Redis pub/sub adapter.
// ============================================================

export type RealtimeEvent = {
  type: "ORDER" | "PAYMENT" | "LOW_STOCK" | "SYSTEM" | "SALE";
  title: string;
  body?: string;
  link?: string;
  at: string;
};

type Client = (event: RealtimeEvent) => void;

// Use a global so the bus survives Next.js module reloads in dev.
const g = globalThis as unknown as { __rtClients?: Set<Client> };
if (!g.__rtClients) g.__rtClients = new Set();
const clients = g.__rtClients;

export function subscribe(fn: Client): () => void {
  clients.add(fn);
  return () => clients.delete(fn);
}

/** Broadcast an event to all connected SSE clients. */
export function broadcast(event: Omit<RealtimeEvent, "at">) {
  const full: RealtimeEvent = { ...event, at: new Date().toISOString() };
  for (const fn of clients) {
    try { fn(full); } catch { /* ignore broken client */ }
  }
}

export function clientCount() {
  return clients.size;
}
