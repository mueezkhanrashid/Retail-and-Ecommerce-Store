import { prisma } from "@/lib/prisma";

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string; }

/**
 * Ordered fallback list of currently-valid FREE OpenRouter models. OpenRouter
 * returns 404 for deprecated/renamed slugs, so we try the configured model
 * first, then walk this list until one responds. Update slugs here if OpenRouter
 * retires any of them.
 */
export const FALLBACK_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemini-2.0-flash-exp:free",
  "deepseek/deepseek-chat-v3-0324:free",
  "deepseek/deepseek-r1-0528:free",
  "meta-llama/llama-3.2-3b-instruct:free",
  "mistralai/mistral-small-3.2-24b-instruct:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "qwen/qwq-32b:free",
  "google/gemma-2-9b-it:free",
  "meta-llama/llama-3.1-8b-instruct", // paid slug (no :free) — last resort if account has credit
];

/** Resolve the configured model (Settings overrides env; defaults to a free model). */
export async function getAiModel() {
  const setting = await prisma.setting.findUnique({ where: { key: "ai_model" } });
  return setting?.value || process.env.OPENROUTER_MODEL || "meta-llama/llama-3.1-8b-instruct:free";
}

/** Strip whitespace + accidental surrounding quotes from an env/setting value. */
function clean(v?: string | null): string {
  return (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

let _keyLogged = false;

/**
 * Resolve the OpenRouter API key.
 *
 * Priority: your `.env` `OPENROUTER_API_KEY` is used automatically. The admin
 * Settings field is an OPTIONAL override (handy if you can't edit `.env`), so
 * you do NOT need to paste the key twice — `.env` alone is enough. Remember
 * that Next.js only reads `.env` at server start, so restart after editing it.
 */
export async function getOpenRouterKey(): Promise<string> {
  const fromEnv = clean(process.env.OPENROUTER_API_KEY || (process.env as any).OPEN_ROUTER_API_KEY);
  let fromDb = "";
  try {
    const setting = await prisma.setting.findUnique({ where: { key: "openrouter_api_key" } });
    fromDb = clean(setting?.value);
  } catch { /* settings table may be unavailable during early boot */ }

  // `.env` wins if present; otherwise fall back to the Settings override.
  const key = fromEnv || fromDb;

  if (!_keyLogged) {
    _keyLogged = true;
    console.log(
      key
        ? `[ai] OpenRouter key detected (source: ${fromEnv ? ".env" : "settings"}). Live AI enabled.`
        : "[ai] No OpenRouter key found in .env or Settings — using offline fallback. Add OPENROUTER_API_KEY to .env (then restart) or paste it in Admin → Settings."
    );
  }
  return key;
}

/**
 * Low-level OpenRouter chat completion. Returns { content, model, ok }.
 * Caller supplies a fully-built message array (system + history).
 */
export async function chatComplete(messages: ChatMessage[], opts?: { temperature?: number; maxTokens?: number }) {
  const apiKey = await getOpenRouterKey();
  if (!apiKey) return { content: "", model: "no-key", ok: false as const };

  const configured = await getAiModel();
  // Try the configured model first, then the resilient fallback chain. This
  // means a deprecated/404 model slug never breaks the AI — it silently retries
  // with a known-good model.
  const tryModels = [configured, ...FALLBACK_MODELS].filter((m, i, arr) => m && arr.indexOf(m) === i);

  let lastError = "";
  let lastStatus = 0;
  // A truly fatal auth error (bad/expired key) is the ONLY thing that switching
  // models can't fix. Everything else (404 bad slug, 429 rate limit, 402 needs
  // credit, 5xx provider hiccup, empty response, timeout) is per-model, so we
  // keep walking the fallback chain — this is why the Business Assistant used to
  // fall back to "add an API key": one free model rate-limited (429) and the old
  // code stopped instead of trying the next known-good model.
  for (const model of tryModels) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30_000);
      let res: Response;
      try {
        res = await fetch((process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1") + "/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.NEXTAUTH_URL || "http://localhost:3000",
            "X-Title": "OmniRetail ERP",
          },
          body: JSON.stringify({ model, messages, temperature: opts?.temperature ?? 0.6, max_tokens: opts?.maxTokens ?? 600 }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (res.ok) {
        const json = await res.json();
        const content = json.choices?.[0]?.message?.content ?? "";
        // Some providers stream an error object with 200 OK; treat as retryable.
        if (content) return { content, model, ok: true as const };
        lastError = json?.error?.message ? `empty (${json.error.message})` : "empty response";
        continue;
      }
      lastStatus = res.status;
      lastError = `${res.status}: ${(await res.text()).slice(0, 200)}`;
      // 401/403 = the API KEY itself is invalid/blocked → no model will help.
      // Stop and report clearly. Every other status is per-model → try next.
      if (res.status === 401 || res.status === 403) break;
    } catch (e) {
      lastError = (e instanceof Error && e.name === "AbortError") ? "timeout after 30s" : String(e).slice(0, 200);
    }
  }
  return { content: "", model: configured, ok: false as const, error: lastError, status: lastStatus };
}

// --------- Conversation memory (last N messages, persisted) ---------

/** Get or create a conversation. Keyed by a stable key (e.g. phone or session). */
export async function getOrCreateConversation(key: string, userId?: string | null, title = "Sales chat") {
  const existing = await prisma.aIConversation.findFirst({ where: { title: `key:${key}` } });
  if (existing) return existing;
  // FK safety: only attach a userId that actually exists (a stale JWT id after a
  // DB re-seed would otherwise trigger a P2003 foreign-key violation).
  let safeUserId: string | null = null;
  if (userId) {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    safeUserId = u?.id ?? null;
  }
  return prisma.aIConversation.create({ data: { title: `key:${key}`, userId: safeUserId } });
}

/** Append a message to a conversation. */
export async function addMessage(conversationId: string, role: string, content: string) {
  return prisma.aIMessage.create({ data: { conversationId, role, content } });
}

/** Last N messages (chronological) for memory. */
export async function getRecentMessages(conversationId: string, n = 10): Promise<ChatMessage[]> {
  const msgs = await prisma.aIMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: n,
  });
  return msgs.reverse().map((m) => ({ role: m.role as ChatMessage["role"], content: m.content }));
}
