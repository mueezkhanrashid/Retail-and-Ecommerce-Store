import { prisma } from "@/lib/prisma";
import { chatComplete, type ChatMessage } from "@/server/services/ai-core";
import { TOOLS, allowedTools, type Tool } from "./tools";
import { memoryContext, rememberFact } from "./memory";
import { formatMoney } from "@/lib/utils";

/**
 * ============================================================
 *  AGENTIC ORCHESTRATOR (secure, memory-enabled)
 * ------------------------------------------------------------
 *  Flow: build system prompt (tools the user MAY use + long-term memory) ->
 *  LLM plans (may call read tools + remember facts + PROPOSE write actions) ->
 *  we execute READ tools automatically (permission re-checked), and turn WRITE
 *  tool calls into PENDING AgentActions requiring explicit human confirmation.
 *  Never executes a mutation without confirmation. Works offline via a
 *  rule-based fallback so the project is always demoable.
 * ============================================================
 */

export interface AgentTurnResult {
  reply: string;
  usedTools: { name: string; args: any; result?: any }[];
  proposedActions: { id: string; tool: string; summary: string; permission: string }[];
  model: string;
}

interface Ctx { userId: string; permissions: string[]; }

const MAX_TOOL_HOPS = 4;

function toolCatalog(tools: Tool[]): string {
  return tools.map((t) => {
    const args = t.args.map((a) => `${a.name}${a.required ? "*" : ""}:${a.type}`).join(", ");
    return `- ${t.name}(${args}) [${t.readOnly ? "READ" : "WRITE-needs-confirm"}]: ${t.description}`;
  }).join("\n");
}

const SYSTEM = (toolsBlock: string, memBlock: string) => `You are ARIA-OPS, the OmniRetail autonomous business agent for a Pakistani retail company (currency PKR/Rs).
You help staff by REASONING and using TOOLS. You have memory of this user across sessions.

You can ONLY act through the tools listed below. You cannot access anything else.
READ tools are executed automatically. WRITE tools are PROPOSED and require the human to confirm before running.

TOOLS AVAILABLE TO THIS USER:
${toolsBlock}

${memBlock ? memBlock + "\n\n" : ""}HOW TO RESPOND — output STRICT JSON only, no prose outside JSON:
{
  "thought": "brief reasoning",
  "tool_calls": [ { "name": "tool_name", "args": { ... } } ],   // optional; read tools you want run now
  "remember": [ { "key": "...", "value": "...", "kind": "FACT|PREFERENCE|GOAL" } ], // optional durable memory
  "reply": "your helpful answer to the user (use data from tool results when provided back to you)"
}
Rules:
- Ground every number in tool results; never invent figures. Amounts are in Rs.
- To perform a WRITE/CREATE tool (adjust_stock, update_price, create_notification, create_product,
  create_customer, create_category, create_supplier, record_expense), include it in tool_calls; the system
  will create a confirmation card for the human to approve — do NOT claim it is already done.
- When the user asks to ADD/CREATE/INSERT a product/customer/category/supplier/expense, map it to the matching
  create_* tool and fill its args from the request (prices are in rupees). If a required field (e.g. a product's
  price) is missing, ask one short clarifying question instead of guessing.
- Keep replies concise and decision-oriented. If you already have enough info, return a final "reply" with no tool_calls.`;

function tryParseJson(text: string): any | null {
  if (!text) return null;
  // Extract the first {...} block (handles models that add stray prose).
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}

export async function runAgentTurn(userMessage: string, history: ChatMessage[], ctx: Ctx): Promise<AgentTurnResult> {
  const tools = allowedTools(ctx.permissions);
  const toolMap = new Map(tools.map((t) => [t.name, t]));
  const memBlock = await memoryContext(ctx.userId);
  const usedTools: AgentTurnResult["usedTools"] = [];
  const proposedActions: AgentTurnResult["proposedActions"] = [];

  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM(toolCatalog(tools), memBlock) },
    ...history.slice(-8),
    { role: "user", content: userMessage },
  ];

  let finalReply = "";
  let model = "offline";

  for (let hop = 0; hop < MAX_TOOL_HOPS; hop++) {
    const res = await chatComplete(messages, { temperature: 0.3, maxTokens: 700 });
    model = res.model;

    if (!res.ok || !res.content) {
      // ---- Rule-based fallback (no key OR the model call failed) ----
      // The fallback understands the common intents (including CREATE/INSERT),
      // so the agent stays useful even when OpenRouter is rate-limiting the free
      // models. If a key IS configured, we prepend a short, honest note about the
      // provider hiccup instead of silently pretending nothing happened.
      const fb = await offlineFallback(userMessage, ctx, tools);
      usedTools.push(...fb.usedTools);
      proposedActions.push(...fb.proposedActions);
      const keyPresent = res.model !== "no-key";
      const note = keyPresent && (res as any).error
        ? aiHiccupNote((res as any).status, (res as any).error)
        : "";
      finalReply = note ? `${note}\n\n${fb.reply}` : fb.reply;
      break;
    }

    const parsed = tryParseJson(res.content);
    if (!parsed) { finalReply = res.content.slice(0, 1500); break; }

    // Durable memory the model chose to keep.
    if (Array.isArray(parsed.remember)) {
      for (const m of parsed.remember.slice(0, 5)) {
        if (m?.key && m?.value) await rememberFact(ctx.userId, String(m.key), String(m.value), m.kind === "PREFERENCE" || m.kind === "GOAL" ? m.kind : "FACT");
      }
    }

    const calls = Array.isArray(parsed.tool_calls) ? parsed.tool_calls.slice(0, 4) : [];
    if (calls.length === 0) { finalReply = String(parsed.reply || res.content).slice(0, 1800); break; }

    // Execute the requested tools.
    const toolResults: any[] = [];
    for (const call of calls) {
      const tool = toolMap.get(call?.name);
      if (!tool) { toolResults.push({ name: call?.name, error: "unknown or not permitted tool" }); continue; }
      // Defence in depth: re-check permission.
      if (!(ctx.permissions.includes("*") || ctx.permissions.includes(tool.permission))) {
        toolResults.push({ name: tool.name, error: "forbidden: missing " + tool.permission }); continue;
      }
      if (tool.readOnly) {
        try {
          const result = await tool.run(call.args || {}, ctx);
          usedTools.push({ name: tool.name, args: call.args || {}, result });
          toolResults.push({ name: tool.name, result });
        } catch (e: any) {
          toolResults.push({ name: tool.name, error: String(e?.message || e).slice(0, 160) });
        }
      } else {
        // WRITE tool -> propose a pending action (human confirms later).
        const action = await proposeAction(tool, call.args || {}, ctx);
        proposedActions.push(action);
        toolResults.push({ name: tool.name, proposed: true, summary: action.summary });
      }
    }

    // If only write actions were proposed (no reads to feed back), finish now.
    const anyRead = toolResults.some((r) => r.result !== undefined);
    if (!anyRead) { finalReply = String(parsed.reply || "I've prepared the action(s) below for your confirmation.").slice(0, 1800); break; }

    // Feed tool results back for the next reasoning hop.
    messages.push({ role: "assistant", content: JSON.stringify({ tool_calls: calls }) });
    messages.push({ role: "user", content: "TOOL RESULTS:\n" + JSON.stringify(toolResults).slice(0, 3000) + "\n\nNow give your final JSON with a helpful \"reply\" (and any WRITE tool_calls to propose)." });
    if (parsed.reply) finalReply = String(parsed.reply).slice(0, 1800);
  }

  if (!finalReply) finalReply = "I couldn't complete that. Please rephrase or try a more specific request.";
  return { reply: finalReply, usedTools, proposedActions, model };
}

/** Persist a proposed write action (PENDING) for human confirmation. */
async function proposeAction(tool: Tool, args: any, ctx: Ctx) {
  let summary = `Run ${tool.name}`;
  try { summary = tool.summarize ? await tool.summarize(args) : summary; } catch { /* keep default */ }
  const action = await prisma.agentAction.create({
    data: { userId: ctx.userId, tool: tool.name, args: JSON.stringify(args), summary, permission: tool.permission, status: "PENDING" },
  });
  return { id: action.id, tool: tool.name, summary, permission: tool.permission };
}

/**
 * Execute a previously-proposed action AFTER human confirmation.
 * Re-checks: ownership, PENDING status, and permission — then runs the tool.
 */
export async function executeAction(actionId: string, ctx: Ctx) {
  const action = await prisma.agentAction.findUnique({ where: { id: actionId } });
  if (!action) return { ok: false, error: "Action not found" };
  if (action.userId && action.userId !== ctx.userId) return { ok: false, error: "Not your action" };
  if (action.status !== "PENDING") return { ok: false, error: `Action already ${action.status}` };
  const tool = TOOLS[action.tool];
  if (!tool || tool.readOnly) return { ok: false, error: "Invalid tool" };
  if (!(ctx.permissions.includes("*") || ctx.permissions.includes(tool.permission))) {
    return { ok: false, error: "Forbidden — missing " + tool.permission };
  }
  try {
    const args = JSON.parse(action.args);
    const result = await tool.run(args, ctx);
    await prisma.agentAction.update({ where: { id: actionId }, data: { status: "EXECUTED", result: JSON.stringify(result).slice(0, 1000), executedAt: new Date() } });
    await prisma.auditLog.create({ data: { userId: ctx.userId, action: "AGENT_EXECUTE", entity: "AgentAction", entityId: actionId, detail: `${action.tool}: ${action.summary}`.slice(0, 250) } });
    return { ok: true, result };
  } catch (e: any) {
    await prisma.agentAction.update({ where: { id: actionId }, data: { status: "FAILED", result: String(e?.message || e).slice(0, 500) } });
    return { ok: false, error: String(e?.message || e).slice(0, 200) };
  }
}

export async function rejectAction(actionId: string, ctx: Ctx) {
  const action = await prisma.agentAction.findUnique({ where: { id: actionId } });
  if (!action || (action.userId && action.userId !== ctx.userId)) return { ok: false, error: "Not found" };
  if (action.status !== "PENDING") return { ok: false, error: "Already " + action.status };
  await prisma.agentAction.update({ where: { id: actionId }, data: { status: "REJECTED" } });
  return { ok: true };
}

/** Honest one-line note when a live model call failed but a key IS configured. */
function aiHiccupNote(status?: number, raw?: string): string {
  const r = (raw || "").toLowerCase();
  if (status === 401 || status === 403 || r.includes("invalid api key") || r.includes("no auth"))
    return "⚠️ Your OpenRouter API key was rejected (401) — check OPENROUTER_API_KEY in .env / Settings and restart. I handled your request with built-in logic below:";
  if (status === 402 || r.includes("credit") || r.includes("insufficient"))
    return "⚠️ This model needs OpenRouter credits (402). I used built-in logic instead:";
  if (status === 429 || r.includes("rate") || r.includes("too many"))
    return "⏳ OpenRouter's free models are rate-limited right now — I answered with built-in logic (try again in a minute for full reasoning):";
  if (r.includes("timeout"))
    return "⏱️ The AI provider timed out — here's a built-in answer:";
  return "⚠️ The AI provider was briefly unavailable — I used built-in logic:";
}

/**
 * Rule-based fallback so the agent is useful even without an OpenRouter key.
 * Recognises common intents (reads AND create/write proposals) and calls the
 * relevant tools directly.
 */
async function offlineFallback(msg: string, ctx: Ctx, tools: Tool[]): Promise<AgentTurnResult> {
  const q = msg.toLowerCase();
  const has = (name: string) => tools.find((t) => t.name === name);
  const used: AgentTurnResult["usedTools"] = [];
  const run = async (name: string, args: any = {}) => {
    const t = has(name); if (!t) return null;
    try { const r = await t.run(args, ctx); used.push({ name, args, result: r }); return r; } catch { return null; }
  };
  const propose = async (name: string, args: any) => {
    const tool = TOOLS[name];
    if (!tool) return null;
    if (!(ctx.permissions.includes("*") || ctx.permissions.includes(tool.permission))) return null;
    return proposeAction(tool, args, ctx);
  };

  // ---- CREATE / INSERT intents (propose a confirmable write action) ----
  // "add/create/insert a product <Name> [price 4999] [cost 3000] [stock 20] [category Shoes]"
  const createProduct = msg.match(/\b(?:add|create|insert|new)\b.{0,20}?\bproduct\b\s*(?:called|named|:)?\s*["“]?([^"”,\n]+?)["”]?(?=\s*(?:,|\bprice\b|\bcost\b|\bstock\b|\bcategory\b|\bfor\b|\bat\b|\bwith\b|$))/i);
  if (createProduct && (has("create_product"))) {
    const name = createProduct[1].trim().replace(/\s+/g, " ");
    const priceM = msg.match(/(?:price|sell(?:ing)?(?:\s*price)?|for|at)\s*(?:rs\.?|pkr)?\s*([\d,]+(?:\.\d+)?)/i);
    const costM = msg.match(/cost\s*(?:price)?\s*(?:rs\.?|pkr)?\s*([\d,]+(?:\.\d+)?)/i);
    const stockM = msg.match(/(?:stock|qty|quantity)\s*(?:of\s*)?([\d,]+)/i);
    const catM = msg.match(/categor(?:y|ies)\s*(?:of|:)?\s*["“]?([^"”,\n]+?)["”]?(?=\s*(?:,|\bprice\b|\bcost\b|\bstock\b|\bfor\b|\bat\b|\bwith\b|$))/i);
    const num = (s?: string) => s ? Number(s.replace(/,/g, "")) : undefined;
    const args: any = { name, sellingPriceRs: num(priceM?.[1]) ?? 0 };
    if (costM) args.costPriceRs = num(costM[1]);
    if (stockM) args.initialStock = num(stockM[1]);
    if (catM) args.category = catM[1].trim();
    const action = await propose("create_product", args);
    if (action) return { reply: `I've prepared a new product “${name}”${args.sellingPriceRs ? ` at ${formatMoney(Math.round(args.sellingPriceRs * 100))}` : ""}. Review and confirm below to add it to your catalogue.${args.sellingPriceRs ? "" : "\n\n(Tip: include a price, e.g. \"add product Blue Mug price 499 stock 30\".)"}`, usedTools: used, proposedActions: [action], model: "offline" };
  }

  // "add/create customer <Name> [phone ...] [email ...] [city ...]"
  const createCust = msg.match(/\b(?:add|create|insert|new)\b.{0,20}?\bcustomer\b\s*(?:called|named|:)?\s*["“]?([^"”,\n]+?)["”]?(?=\s*(?:,|\bphone\b|\bemail\b|\bcity\b|\bwith\b|$))/i);
  if (createCust && has("create_customer")) {
    const name = createCust[1].trim().replace(/\s+/g, " ");
    const phoneM = msg.match(/phone\s*(?::|is|=)?\s*([+\d][\d\s-]{6,})/i);
    const emailM = msg.match(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i);
    const cityM = msg.match(/city\s*(?::|is|=)?\s*["“]?([a-z\s]+?)["”]?(?=\s*(?:,|$))/i);
    const args: any = { name };
    if (phoneM) args.phone = phoneM[1].trim();
    if (emailM) args.email = emailM[1];
    if (cityM) args.city = cityM[1].trim();
    const action = await propose("create_customer", args);
    if (action) return { reply: `I've prepared a new customer “${name}”. Confirm below to save it.`, usedTools: used, proposedActions: [action], model: "offline" };
  }

  // "add/create supplier <Name>"
  const createSup = msg.match(/\b(?:add|create|insert|new)\b.{0,20}?\bsupplier\b\s*(?:called|named|:)?\s*["“]?([^"”,\n]+?)["”]?(?=\s*(?:,|contact|phone|email|$))/i);
  if (createSup && has("create_supplier")) {
    const name = createSup[1].trim().replace(/\s+/g, " ");
    const action = await propose("create_supplier", { name });
    if (action) return { reply: `I've prepared a new supplier “${name}”. Confirm below to save it.`, usedTools: used, proposedActions: [action], model: "offline" };
  }

  // "add/create category <Name>"
  const createCat = msg.match(/\b(?:add|create|insert|new)\b.{0,20}?\bcategor(?:y|ies)\b\s*(?:called|named|:)?\s*["“]?([^"”,\n]+?)["”]?(?=\s*(?:,|$))/i);
  if (createCat && has("create_category")) {
    const name = createCat[1].trim().replace(/\s+/g, " ");
    const action = await propose("create_category", { name });
    if (action) return { reply: `I've prepared a new category “${name}”. Confirm below to add it.`, usedTools: used, proposedActions: [action], model: "offline" };
  }

  // "record/add expense <amount> for <desc> [category ...]"
  const expM = msg.match(/\b(?:record|add|log|create)\b.{0,15}?\bexpense\b/i);
  if (expM && has("record_expense")) {
    const amtM = msg.match(/(?:rs\.?|pkr)?\s*([\d,]+(?:\.\d+)?)/i);
    const descM = msg.match(/for\s+([^,\n]+?)(?=\s*(?:,|category|$))/i);
    const catM = msg.match(/categor(?:y|ies)\s*(?::|of)?\s*(rent|salaries|utilities|marketing|misc)/i);
    if (amtM) {
      const args: any = { amountRs: Number(amtM[1].replace(/,/g, "")), description: descM?.[1]?.trim() || "Expense", category: (catM?.[1] || "MISC").toUpperCase() };
      const action = await propose("record_expense", args);
      if (action) return { reply: `I've prepared a ${args.category} expense of ${formatMoney(Math.round(args.amountRs * 100))}. Confirm below to record it.`, usedTools: used, proposedActions: [action], model: "offline" };
    }
  }

  // WRITE intent: "set stock of <product> to <N>" / "set <product> stock to <N>"
  const stockMatch = msg.match(/set\s+(?:the\s+)?(?:stock\s+(?:of\s+|for\s+)?)?(.+?)\s+(?:stock\s+)?to\s+(\d+)/i);
  if (stockMatch && has("adjust_stock") && has("search_products")) {
    const term = stockMatch[1].replace(/\bstock\b/gi, "").trim();
    const qty = parseInt(stockMatch[2], 10);
    const found: any[] = (await run("search_products", { query: term })) || [];
    const match = found[0];
    if (match) {
      const tool = TOOLS["adjust_stock"];
      const action = await proposeAction(tool, { productId: match.id, newQuantity: qty, note: "Requested via agent" }, ctx);
      return { reply: `I've prepared a stock adjustment for “${match.name}” → ${qty} units. Confirm below to apply it.`, usedTools: used, proposedActions: [action], model: "offline" };
    }
    return { reply: `I couldn't find a product matching “${term}”. Try the exact product name.`, usedTools: used, proposedActions: [], model: "offline" };
  }

  if (/(restock|reorder|low stock|out of stock)/.test(q)) {
    const low = await run("get_low_stock");
    const list = (low || []).slice(0, 8).map((l: any) => `• ${l.name} — ${l.stock} left (reorder at ${l.reorderLevel})`).join("\n");
    return { reply: low?.length ? `These items need restocking (fast-movers first):\n${list}\n\nWant me to draft a stock adjustment? Just say e.g. "set <product> stock to 50".` : "Good news — nothing is at or below its reorder level right now.", usedTools: used, proposedActions: [], model: "offline" };
  }
  if (/(sales|revenue|profit|how.*business|summary|today|performance)/.test(q)) {
    const s = await run("get_business_summary");
    if (s) return { reply: `Business snapshot:\n• Today's sales: ${formatMoney(Math.round(s.todaySales * 100))}\n• Month revenue: ${formatMoney(Math.round(s.monthRevenue * 100))}\n• Month profit: ${formatMoney(Math.round(s.monthProfit * 100))}\n• Orders: ${s.orders} · Products: ${s.products} · Customers: ${s.customers}\n• Low stock: ${s.lowStock.map((l: any) => l.product).slice(0,4).join(", ") || "none"}`, usedTools: used, proposedActions: [], model: "offline" };
  }
  if (/(top|best).*(customer|buyer)/.test(q)) {
    const c = await run("get_top_customers", { limit: 6 });
    if (c) return { reply: "Top customers:\n" + c.map((x: any) => `• ${x.name} — ${formatMoney(Math.round(x.spent * 100))} (${x.tier})`).join("\n"), usedTools: used, proposedActions: [], model: "offline" };
  }
  if (/(dead stock|slow.*mov|not selling|clear.*stock|overstock)/.test(q)) {
    const d = await run("get_dead_stock", { limit: 8 });
    if (d?.length) return { reply: "Dead/slow stock tying up capital:\n" + d.map((x: any) => `• ${x.name} — ${x.stock} in stock, ${x.sold} sold (${formatMoney(Math.round(x.tiedCapital * 100))} tied up)`).join("\n") + "\n\nConsider a clearance discount on these.", usedTools: used, proposedActions: [], model: "offline" };
    return { reply: "No significant dead stock right now — inventory is moving well.", usedTools: used, proposedActions: [], model: "offline" };
  }
  if (/(expense|spending|cost breakdown|where.*money)/.test(q)) {
    const e = await run("get_expense_breakdown");
    if (e?.length) return { reply: "Expenses by category:\n" + e.map((x: any) => `• ${x.category}: ${formatMoney(Math.round(x.total * 100))}`).join("\n"), usedTools: used, proposedActions: [], model: "offline" };
  }
  if (/(p&l|pnl|profit.*loss|financial|net profit|gross)/.test(q)) {
    const f = await run("get_financial_summary");
    if (f) return { reply: `Financial snapshot (all-time):\n• Revenue: ${formatMoney(Math.round(f.revenue * 100))}\n• Est. COGS: ${formatMoney(Math.round(f.estCogs * 100))}\n• Gross profit: ${formatMoney(Math.round(f.grossProfit * 100))}\n• Expenses: ${formatMoney(Math.round(f.expenses * 100))}\n• Net profit: ${formatMoney(Math.round(f.netProfit * 100))}`, usedTools: used, proposedActions: [], model: "offline" };
  }
  if (/(pending order|orders.*action|unfulfilled|to ship|process.*order)/.test(q)) {
    const o = await run("get_pending_orders", { limit: 8 });
    if (o?.length) return { reply: `${o.length} order(s) need action:\n` + o.map((x: any) => `• ${x.orderNumber} — ${x.status}, ${formatMoney(Math.round(x.total * 100))} (${x.customer || "guest"})`).join("\n"), usedTools: used, proposedActions: [], model: "offline" };
    return { reply: "No pending orders — everything is fulfilled. 🎉", usedTools: used, proposedActions: [], model: "offline" };
  }
  if (/(order|track|ORD-|TRK)/i.test(msg)) {
    const m = msg.match(/(ORD-\d+|TRK\w+)/i);
    if (m) { const o = await run("find_order", { code: m[1] }); if (o?.found) return { reply: `Order ${o.orderNumber}: ${o.status} / ${o.paymentStatus}, total ${formatMoney(Math.round(o.total*100))}, ${o.items.length} item(s).`, usedTools: used, proposedActions: [], model: "offline" }; }
  }
  return {
    reply: "I'm your operations agent. I can check sales, profit & P&L, expense breakdowns, low-stock & dead stock, pending orders, look up orders/customers/suppliers, and — with your confirmation — adjust stock, update prices, record expenses or post staff alerts. What would you like?",
    usedTools: used, proposedActions: [], model: "offline",
  };
}
