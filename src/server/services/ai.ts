import { prisma } from "@/lib/prisma";
import { getDashboardStats } from "./dashboard";
import { getInventoryValuation } from "./inventory";
import { getOpenRouterKey, chatComplete, type ChatMessage } from "./ai-core";

/** Build a compact business-context snapshot for the AI assistant. */
export async function buildBusinessContext() {
  const stats = await getDashboardStats();
  const valuation = await getInventoryValuation();
  const lowStock = stats.lowStock.slice(0, 8);
  const top = stats.topProducts.slice(0, 6);

  const slow = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    orderBy: { soldCount: "asc" },
    take: 6,
    select: { name: true, soldCount: true },
  });

  return `BUSINESS DATA SNAPSHOT (currency: PKR, amounts in rupees):
- Today's sales: ${stats.todaySales / 100}
- This week sales: ${stats.weekSales / 100}
- This month sales (revenue): ${stats.revenue / 100}
- This month expenses: ${stats.expenses / 100}
- Profit (month): ${stats.profit / 100}
- Total orders: ${stats.orders}, products: ${stats.products}, customers: ${stats.customers}
- Inventory cost value: ${valuation.costValue / 100}, retail value: ${valuation.retailValue / 100}, units: ${valuation.totalUnits}
- Low stock items: ${lowStock.map((l) => `${l.product} (${l.quantity})`).join(", ") || "none"}
- Top sellers: ${top.map((t) => `${t.name} (${t.soldCount} sold)`).join(", ")}
- Slow movers: ${slow.map((s) => `${s.name} (${s.soldCount} sold)`).join(", ")}`;
}

const SYSTEM_PROMPT = `You are the OmniRetail AI Business Analyst — a sharp, experienced retail operations & finance advisor
for a Pakistani retail business (currency PKR / Rs). You advise owners, managers and accountants.

You excel at: sales & revenue analysis, profit/margin insights, inventory & restocking strategy,
identifying fast/slow/dead stock, expense control, cash-flow observations, and clear report summaries.

How to respond:
- Ground EVERY number in the BUSINESS DATA SNAPSHOT provided; never invent figures.
- Be concise and decision-oriented: lead with the answer, then 2-4 bullet insights, then a clear recommendation.
- When asked about restocking, prioritise low-stock + fast-moving items and call out dead stock to clear.
- Quantify impact in Rs where possible. Flag risks (e.g. negative margin, overstock) proactively.
- You may reference prior turns in this conversation for context.
- Stay within retail-business advisory scope; politely decline unrelated requests.`;

export async function askAI(messages: { role: string; content: string }[]) {
  const apiKey = await getOpenRouterKey();
  const context = await buildBusinessContext();
  const lastQuestion = messages.at(-1)?.content ?? "";

  // Graceful fallback when no API key is configured (project still demoable).
  if (!apiKey) {
    return { content: localFallback(lastQuestion, context), model: "local-fallback" };
  }

  const payload: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT + "\n\n" + context },
    ...messages.map((m) => ({ role: m.role as ChatMessage["role"], content: m.content })),
  ];

  // Use the shared, model-fallback-resilient completion. A deprecated/404 model
  // slug no longer breaks the assistant — it retries known-good models and only
  // falls back to the offline analyst if the whole chain fails (auth/rate/etc.).
  const res = await chatComplete(payload, { temperature: 0.4, maxTokens: 700 });
  if (res.ok && res.content) return { content: res.content, model: res.model };

  // The key IS configured but the live call failed. Do NOT tell the user to
  // "add an API key" (that's confusing and wrong) — surface the real reason and
  // still give them the useful offline snapshot so the page is never empty.
  const reason = describeAiError((res as any).status, res.error);
  const offline = localFallback(lastQuestion, context, /* keyPresent */ true);
  return {
    content: `${reason}\n\n${offline}`,
    model: "local-fallback",
    error: res.error,
  };
}

/** Turn a raw OpenRouter failure into a clear, actionable sentence. */
function describeAiError(status?: number, raw?: string): string {
  const r = (raw || "").toLowerCase();
  if (status === 401 || status === 403 || r.includes("invalid api key") || r.includes("no auth")) {
    return "⚠️ Your OpenRouter API key was rejected (401). Please double-check the key in your `.env` (OPENROUTER_API_KEY) or Admin → Settings, then restart the server. Meanwhile, here's an offline snapshot:";
  }
  if (status === 402 || r.includes("credit") || r.includes("insufficient") || r.includes("payment")) {
    return "⚠️ This model needs OpenRouter credits (402). Free models are rate-limited by OpenRouter; try again shortly or add a little credit. Offline snapshot below:";
  }
  if (status === 429 || r.includes("rate") || r.includes("too many")) {
    return "⏳ OpenRouter's free models are rate-limited right now (429). This is temporary — please try again in a minute. Here's an offline snapshot in the meantime:";
  }
  if (r.includes("timeout")) {
    return "⏱️ The AI provider timed out. Please try again. Offline snapshot below:";
  }
  return "⚠️ The AI provider is temporarily unavailable. Please try again shortly. Here's an offline snapshot:";
}

/**
 * Rule-based answer so the AI module is useful even without a live model.
 * `keyPresent` avoids the misleading "add an API key" hint when a key IS set
 * but the provider merely failed transiently (rate limit / provider down).
 */
function localFallback(question: string, context: string, keyPresent = false) {
  const q = question.toLowerCase();
  const lines = context.split("\n");
  const get = (label: string) => lines.find((l) => l.toLowerCase().includes(label))?.split(":").slice(1).join(":").trim();
  const hint = keyPresent ? "" : "\n\n(Add an OPENROUTER_API_KEY in .env or Admin → Settings for full conversational AI.)";

  if (q.includes("restock") || q.includes("low")) {
    return `🔁 Restocking suggestion:\n- Prioritise these low-stock items: ${get("low stock items")}.\n- Reorder based on reorder levels and recent sales velocity.${hint}`;
  }
  if (q.includes("summar") || q.includes("performance") || q.includes("month")) {
    return `📊 This month summary:\n- Revenue: Rs ${get("this month sales (revenue)")}\n- Expenses: Rs ${get("this month expenses")}\n- Profit: Rs ${get("profit (month)")}\n- Top sellers: ${get("top sellers")}${hint}`;
  }
  if (q.includes("low sales") || q.includes("slow")) {
    return `🐌 Low-selling products:\n- ${get("slow movers")}\n\nConsider discounts or bundles to clear slow movers.${hint}`;
  }
  return `Here's your current business snapshot:\n${context}\n\nAsk me about restocking, performance, or slow movers.${hint}`;
}
