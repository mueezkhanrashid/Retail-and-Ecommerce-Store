import { prisma } from "@/lib/prisma";
import { chatComplete, getOrCreateConversation, addMessage, getRecentMessages, type ChatMessage } from "./ai-core";
import { getCatalogForAgent, getCustomerInsight, buildSalesSystemPrompt, type AgentContext } from "./sales-agent";

export interface SalesChatInput {
  message: string;
  conversationKey: string;       // phone number or session id
  ctx?: AgentContext;
  channel?: "WEB" | "WHATSAPP";
}

/**
 * Core customer-facing sales conversation.
 * - Loads last 10 messages (memory)
 * - Grounds on live in-stock catalog
 * - Tailors by customer potential + gift mode
 * - Persists the exchange
 */
export async function salesChat(input: SalesChatInput) {
  const businessNameSetting = await prisma.setting.findUnique({ where: { key: "business_name" } });
  const businessName = businessNameSetting?.value || "OmniRetail";

  const budgetMaxPaisa = input.ctx?.budgetMax ? input.ctx.budgetMax * 100 : null;
  const [catalog, insight] = await Promise.all([
    getCatalogForAgent({ budgetMaxPaisa }),
    getCustomerInsight(input.ctx?.customerId),
  ]);

  const convo = await getOrCreateConversation(input.conversationKey, null, "Sales chat");
  const history = await getRecentMessages(convo.id, 10);
  await addMessage(convo.id, "user", input.message);

  const system = buildSalesSystemPrompt(catalog, insight, input.ctx ?? {}, businessName);
  const messages: ChatMessage[] = [
    { role: "system", content: system },
    ...history,
    { role: "user", content: input.message },
  ];

  const res = await chatComplete(messages, { temperature: 0.7, maxTokens: 500 });
  const reply = res.ok && res.content ? res.content : salesFallback(input.message, catalog, insight, input.ctx);

  await addMessage(convo.id, "assistant", reply);

  // Detect order intent for the draft-order flow + surface product cards.
  const intent = detectOrderIntent(input.message, reply, catalog);

  return { reply, model: res.model, conversationId: convo.id, orderIntent: intent, products: intent.recommended };
}

/**
 * Heuristic order-intent detector. Surfaces:
 *  - `matchedProducts`: products the AI explicitly named in its reply (for the
 *    "Add to order" chips), and
 *  - `recommended`: rich product cards (with image + price) to show in the chat
 *    so the customer SEES the suggested items — matched-by-name first, then the
 *    most relevant in-stock picks for the conversation so cards always appear
 *    when the assistant is recommending.
 */
export function detectOrderIntent(userMsg: string, aiReply: string, catalog: any[]) {
  const replyLc = aiReply.toLowerCase();
  const combined = (userMsg + " " + aiReply).toLowerCase();
  const buyish = /\b(buy|order|purchase|checkout|i'?ll take|i want|place( the)? order|confirm)\b/.test(userMsg.toLowerCase());

  const card = (p: any) => ({ id: p.id, name: p.name, price: p.price, slug: p.slug, image: p.image ?? null, rating: p.rating, category: p.category });

  // Products the AI named in its reply.
  const namedInReply = catalog.filter((p) => replyLc.includes(p.name.toLowerCase()));
  const matched = catalog.filter((p) => combined.includes(p.name.toLowerCase())).slice(0, 5);

  // Relevance scoring against the whole exchange so we can always show cards.
  const stop = new Set(["the","a","for","to","and","i","want","need","looking","some","me","my","is","of","in","on","with","buy","order","gift","please","you","it","that","this","show","more","other","dont","don't","like","these","one"]);
  const words = combined.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !stop.has(w));
  const scored = [...catalog].map((p) => {
    const hay = `${p.name} ${p.category} ${p.brand} ${p.tags}`.toLowerCase();
    let s = 0;
    for (const w of words) if (hay.includes(w)) s += 3;
    s += Math.min(2, (p.rating || 0) / 2.5);
    return { p, s };
  }).sort((a, b) => b.s - a.s);

  // Prefer AI-named products; top up with best relevance matches (dedup).
  const seen = new Set<string>();
  const recommended: any[] = [];
  for (const p of [...namedInReply, ...scored.filter((x) => x.s > 0).map((x) => x.p), ...scored.map((x) => x.p)]) {
    if (recommended.length >= 4) break;
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    recommended.push(card(p));
  }

  return {
    wantsToOrder: buyish,
    matchedProducts: matched.map(card),
    recommended,
  };
}

/**
 * Rule-based SALES-EXPERT reply used when no LLM key is configured. It still
 * follows the consultative flow: greet → discover → recommend the CLOSEST
 * in-stock match → always close. It never leaves the customer without something
 * to buy (finds the closest alternative even when there's no exact match).
 */
export function salesFallback(message: string, catalog: any[], insight: any, ctx?: AgentContext) {
  const m = message.toLowerCase().trim();
  if (!catalog.length) return "I'm so sorry — we're briefly sold out across the board. Drop your number here and I'll personally message you the moment we restock so you don't miss out! 🙏";

  const rs = (p: any) => `Rs ${p.priceRs.toLocaleString()}`;

  // --- "I don't like these / show me something else / other options" ---
  // Rejection signal → acknowledge, then pivot to DIFFERENT categories/ideas.
  if (/\b(don'?t|do not|not)\b.*\b(like|want|it|these|them|this)\b|something else|other option|anything else|show me more|different|else\??$/.test(m)) {
    // Suggest a spread across DIFFERENT categories so it feels like fresh ideas.
    const byCat = new Map<string, any>();
    for (const p of catalog) if (!byCat.has(p.category)) byCat.set(p.category, p);
    const spread = [...byCat.values()].slice(0, 4);
    const lines = spread.map((p, i) => `${i === 0 ? "✨ " : "• "}${p.name} — ${rs(p)} (${p.category})`).join("\n");
    return `No problem at all — let's find something that clicks! 🙌 Here are some different ideas across our range:\n${lines}\nTell me a bit more about their taste or your budget and I'll zero in on the perfect one. Prefer tech, fashion, fragrance, or something for the home?`;
  }

  // --- Budget parsing e.g. "under 5000", "below 20k", "around 10k" ---
  const budgetMatch = m.match(/(?:under|below|less than|upto|up to|around|budget|max)\s*(?:rs\.?|pkr)?\s*(\d+)\s*(k)?/);
  let budgetPaisa: number | null = ctx?.budgetMax ? ctx.budgetMax * 100 : null;
  if (budgetMatch) budgetPaisa = parseInt(budgetMatch[1]) * (budgetMatch[2] ? 1000 : 1) * 100;

  // --- Score catalog by relevance to the customer's words (keyword + category) ---
  const stop = new Set(["the","a","for","to","and","i","want","need","looking","some","me","my","is","of","in","on","with","under","below","around","budget","buy","order","gift","please","hi","hello","hey"]);
  const words = m.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !stop.has(w));
  // Map common shopper terms → catalog category/keywords so the offline scorer
  // understands intent even when the exact word isn't in a product name.
  const SYN: Record<string, string[]> = {
    headphone: ["audio","headphone","earbud","sony"], headphones: ["audio","headphone","sony"],
    earphone: ["audio","earbud"], earbuds: ["audio","earbud","airpods"], speaker: ["audio","speaker","bluetooth"],
    bag: ["bag","backpack","tote","accessories"], watch: ["watch","smart watch","accessories"],
    phone: ["mobile","iphone","galaxy","phone"], mobile: ["mobile","iphone","galaxy"], laptop: ["macbook","laptop"],
    shoe: ["footwear","nike","shoe","sneaker"], shoes: ["footwear","nike","sneaker"], dress: ["dress","fashion","women"],
    perfume: ["fragrance","perfume"], fragrance: ["fragrance","perfume"], jewelry: ["jewelry","accessories"],
    keyboard: ["keyboard","mechanical"], snack: ["snacks","nuts"], tea: ["tea","green"], home: ["home","kitchen","pan"],
  };
  const expanded = new Set<string>(words);
  for (const w of words) for (const syn of SYN[w] ?? []) expanded.add(syn);
  function score(p: any) {
    const hay = `${p.name} ${p.category} ${p.brand} ${p.tags}`.toLowerCase();
    let s = 0;
    for (const w of words) if (hay.includes(w)) s += 3;
    for (const w of expanded) if (!words.includes(w) && hay.includes(w)) s += 2; // synonym match
    s += Math.min(2, (p.rating || 0) / 2.5);           // prefer well-rated
    if (budgetPaisa && p.price <= budgetPaisa) s += 4;  // in budget
    if (budgetPaisa && p.price > budgetPaisa) s -= 3;   // over budget (still eligible as closest)
    return s;
  }
  const ranked = [...catalog].sort((a, b) => score(b) - score(a));
  const hasKeywordMatch = (words.length > 0 || expanded.size > 0) && ranked.some((p) => {
    const hay = `${p.name} ${p.category} ${p.brand} ${p.tags}`.toLowerCase();
    return [...expanded].some((w) => hay.includes(w));
  });

  // --- Strong COMMITMENT signal → move to collecting order details (close).
  // Note: we deliberately DON'T treat an exploratory "I want to buy a bag for
  // my girlfriend" as commitment — that should trigger discovery/clarification
  // below. Only firm commitments ("I'll take it", "confirm", "place order",
  // "add to cart", "checkout") jump to collecting details. ---
  const commitment = /\b(i'?ll take (it|this|that)|take it|confirm|place( the)? order|checkout|add (it|this|that) to|proceed|order now|i'?ll buy (it|this|that))\b/.test(m);
  if (commitment) {
    const pick = ranked[0];
    return `Excellent choice! 🛍️ To lock in the ${pick ? `${pick.name} (${rs(pick)})` : "order"} for you, just share: your name, phone, delivery address, city, and payment method (COD / Easypaisa / JazzCash / Bank). I'll prepare your order for a quick confirmation.`;
  }

  // --- Gift flow ---
  if (/gift|present|girlfriend|boyfriend|wife|husband|friend|birthday|anniversary|parent|mom|dad|kid/.test(m) || ctx?.giftMode) {
    const recipient = /girlfriend|wife/.test(m) ? "she" : /boyfriend|husband/.test(m) ? "he" : "they";
    const recipientObj = recipient === "she" ? "her" : recipient === "he" ? "him" : "them";
    // If they named a product type (e.g. "bag"), CLARIFY the kind first, then show matches.
    if (hasKeywordMatch && words.length) {
      const picks = ranked.slice(0, 3);
      const lines = picks.map((p, i) => `${i === 0 ? "⭐ " : "• "}${p.name} — ${rs(p)} (${p.category})`).join("\n");
      const kw = words[0];
      return `Great choice for ${recipientObj}! 🎁 What kind of ${kw} are you thinking — a specific style, colour, or brand? Here are some lovely ones we have right now:\n${lines}\nTell me the vibe and your budget and I'll pick the perfect one, or say "add the first one" to get started.`;
    }
    // Vague gift request → discover, but still show inspiration so they see options.
    const picks = ranked.slice(0, 3);
    const lines = picks.map((p, i) => `${i === 0 ? "⭐ " : "• "}${p.name} — ${rs(p)} (${p.category})`).join("\n");
    return `Aww, lovely idea! 🎁 To find something ${recipientObj}'ll love, tell me: what ${recipient === "they" ? "are they" : "is " + recipient} into (fashion, fragrance, tech, jewelry?) and roughly your budget? Meanwhile, here are a few crowd-pleasers:\n${lines}`;
  }

  // --- Very short / greeting only → discover their needs first ---
  if (words.length === 0 && /^(hi|hello|hey|salam|assalam|start|help)?[.! ]*$/.test(m)) {
    const top = ranked.slice(0, 3);
    const lines = top.map((p) => `• ${p.name} — ${rs(p)} ⭐${p.rating}`).join("\n");
    return `Hi, I'm Aria — happy to help you find exactly what you need! 😊 What are you shopping for today, and is it for yourself or a gift? Meanwhile, a few of our most-loved picks:\n${lines}`;
  }

  // --- We understood a need: recommend the closest match(es) and close ---
  const picks = ranked.slice(0, 3);
  const lead = picks[0];
  const overBudget = budgetPaisa && lead && lead.price > budgetPaisa;
  const lines = picks.map((p, i) => `${i === 0 ? "⭐ " : "• "}${p.name} — ${rs(p)}${p.rating ? ` ⭐${p.rating}` : ""}`).join("\n");

  if (!hasKeywordMatch && words.length) {
    // No exact match → pitch the CLOSEST alternative confidently (never lose the sale).
    return `We don't have that exact item right now, but honestly, this is a fantastic match for what you're after:\n${lines}\nThe ${lead.name} (${rs(lead)}) is one of our best in that space. Want me to add it to your order, or shall I show a cheaper option? 😊`;
  }

  const closer = overBudget
    ? `The ${lead.name} is a touch above budget at ${rs(lead)} but it's genuinely worth it — want me to add it, or find something a bit lighter on the wallet?`
    : `My top pick is the ${lead.name} at ${rs(lead)} — shall I add it to your order? 🛍️`;
  return `Great — here's what I'd recommend for that:\n${lines}\n${closer}`;
}
