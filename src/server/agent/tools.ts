import { prisma } from "@/lib/prisma";
import { getDashboardStats, getSalesChart } from "@/server/services/dashboard";
import { getInventoryValuation, adjustStock, addStock } from "@/server/services/inventory";
import { formatMoney, slugify, genCode } from "@/lib/utils";

/**
 * ============================================================
 * AGENT TOOL REGISTRY  —  security-first design
 * ------------------------------------------------------------
 * Every capability the agent has is a declared Tool. Each tool has:
 *   - permission: RBAC permission required (checked against the ACTING USER)
 *   - readOnly:   read tools run automatically; write tools are NEVER
 *                 auto-executed — they are proposed and require explicit human
 *                 confirmation, and permission is RE-CHECKED at execution time.
 *   - args:       a small JSON-schema-ish spec used to guide the LLM.
 *   - run:        the handler (reuses existing, already-secured services).
 * The agent can ONLY do what a tool exposes — no arbitrary DB/SQL access.
 * ============================================================
 */

export interface ToolArg { name: string; type: "string" | "number" | "boolean"; required?: boolean; description: string; }
export interface Tool {
  name: string;
  description: string;
  permission: string;
  readOnly: boolean;
  args: ToolArg[];
  /** Human-readable summary of a proposed action (write tools). */
  summarize?: (args: any) => Promise<string> | string;
  run: (args: any, ctx: ToolContext) => Promise<any>;
}
export interface ToolContext { userId: string; permissions: string[]; }

// Guard: clamp/validate common numeric args to avoid abuse.
function toInt(v: any, def = 0) { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : def; }

export const TOOLS: Record<string, Tool> = {
  // ---------------- READ TOOLS (auto-run) ----------------
  get_business_summary: {
    name: "get_business_summary",
    description: "Get a snapshot of today's/weekly/monthly sales, revenue, expenses, profit, order/product/customer counts, low-stock items and top sellers.",
    permission: "dashboard.read",
    readOnly: true,
    args: [],
    run: async () => {
      const s = await getDashboardStats();
      return {
        todaySales: s.todaySales / 100, weekSales: s.weekSales / 100, monthRevenue: s.revenue / 100,
        monthExpenses: s.expenses / 100, monthProfit: s.profit / 100,
        orders: s.orders, products: s.products, customers: s.customers,
        lowStock: s.lowStock.slice(0, 8).map((l: any) => ({ product: l.product, qty: l.quantity })),
        topProducts: s.topProducts.slice(0, 6).map((t: any) => ({ name: t.name, sold: t.soldCount })),
      };
    },
  },

  get_sales_trend: {
    name: "get_sales_trend",
    description: "Get daily sales revenue for the last N days (default 14) to analyse trends.",
    permission: "analytics.read",
    readOnly: true,
    args: [{ name: "days", type: "number", description: "Number of days (1-90)" }],
    run: async (a) => {
      const days = Math.min(90, Math.max(1, toInt(a.days, 14)));
      const chart = await getSalesChart(days);
      return chart.map((c: any) => ({ date: c.date, sales: c.sales }));
    },
  },

  search_products: {
    name: "search_products",
    description: "Search the product catalogue by name/SKU. Returns price, cost, stock and category.",
    permission: "products.read",
    readOnly: true,
    args: [{ name: "query", type: "string", required: true, description: "Search text" }],
    run: async (a) => {
      const q = String(a.query || "").slice(0, 60);
      const products = await prisma.product.findMany({
        where: { OR: [{ name: { contains: q } }, { sku: { contains: q } }] },
        include: { category: { select: { name: true } }, stock: { select: { quantity: true } } },
        take: 10,
      });
      return products.map((p) => ({
        id: p.id, name: p.name, sku: p.sku, category: p.category?.name,
        price: Number(p.sellingPrice) / 100, cost: Number(p.costPrice) / 100,
        stock: p.stock.reduce((s, x) => s + x.quantity, 0), reorderLevel: p.reorderLevel,
      }));
    },
  },

  get_low_stock: {
    name: "get_low_stock",
    description: "List products at or below their reorder level (need restocking).",
    permission: "inventory.read",
    readOnly: true,
    args: [],
    run: async () => {
      const products = await prisma.product.findMany({
        where: { status: "ACTIVE" },
        include: { stock: { select: { quantity: true } } },
        take: 200,
      });
      return products
        .map((p) => ({ id: p.id, name: p.name, stock: p.stock.reduce((s, x) => s + x.quantity, 0), reorderLevel: p.reorderLevel, soldCount: p.soldCount }))
        .filter((p) => p.stock <= p.reorderLevel)
        .sort((a, b) => b.soldCount - a.soldCount)
        .slice(0, 20);
    },
  },

  get_inventory_valuation: {
    name: "get_inventory_valuation",
    description: "Total inventory cost value, retail value and unit count.",
    permission: "inventory.read",
    readOnly: true,
    args: [],
    run: async () => {
      const v = await getInventoryValuation();
      return { costValue: v.costValue / 100, retailValue: v.retailValue / 100, units: v.totalUnits };
    },
  },

  find_order: {
    name: "find_order",
    description: "Look up an order by order number or tracking code. Returns status, total, items.",
    permission: "orders.read",
    readOnly: true,
    args: [{ name: "code", type: "string", required: true, description: "Order number or tracking code" }],
    run: async (a) => {
      const code = String(a.code || "").slice(0, 40);
      const o = await prisma.order.findFirst({
        where: { OR: [{ orderNumber: code }, { trackingCode: code }] },
        include: { items: { select: { name: true, quantity: true, total: true } }, customer: { select: { name: true } } },
      });
      if (!o) return { found: false };
      return {
        found: true, orderNumber: o.orderNumber, status: o.status, paymentStatus: o.paymentStatus,
        total: Number(o.total) / 100, customer: o.customer?.name, trackingCode: o.trackingCode,
        items: o.items.map((i) => ({ name: i.name, qty: i.quantity, total: Number(i.total) / 100 })),
      };
    },
  },

  get_top_customers: {
    name: "get_top_customers",
    description: "Top customers by total spend, with loyalty tier & points.",
    permission: "customers.read",
    readOnly: true,
    args: [{ name: "limit", type: "number", description: "How many (max 20)" }],
    run: async (a) => {
      const limit = Math.min(20, Math.max(1, toInt(a.limit, 8)));
      const customers = await prisma.customer.findMany({ orderBy: { totalSpent: "desc" }, take: limit });
      return customers.map((c) => ({ name: c.name, spent: Number(c.totalSpent) / 100, tier: c.membershipLevel, points: c.loyaltyPoints }));
    },
  },

  // ---------------- WRITE TOOLS (require confirmation) ----------------
  adjust_stock: {
    name: "adjust_stock",
    description: "Set a product's stock level to an exact quantity at the main branch (inventory correction).",
    permission: "inventory.adjust",
    readOnly: false,
    args: [
      { name: "productId", type: "string", required: true, description: "Product id (from search_products)" },
      { name: "newQuantity", type: "number", required: true, description: "The corrected stock quantity" },
      { name: "note", type: "string", description: "Reason for the adjustment" },
    ],
    summarize: async (a) => {
      const p = await prisma.product.findUnique({ where: { id: String(a.productId) }, select: { name: true } });
      return `Set stock of “${p?.name ?? a.productId}” to ${toInt(a.newQuantity)} units${a.note ? ` (${a.note})` : ""}.`;
    },
    run: async (a, ctx) => {
      const branch = await prisma.branch.findFirst();
      if (!branch) throw new Error("No branch configured");
      await adjustStock(String(a.productId), branch.id, Math.max(0, toInt(a.newQuantity)), a.note ? String(a.note).slice(0, 120) : `Agent adjustment by ${ctx.userId}`);
      return { ok: true, productId: a.productId, newQuantity: Math.max(0, toInt(a.newQuantity)) };
    },
  },

  update_price: {
    name: "update_price",
    description: "Change a product's selling price (in rupees).",
    permission: "products.update",
    readOnly: false,
    args: [
      { name: "productId", type: "string", required: true, description: "Product id" },
      { name: "priceRs", type: "number", required: true, description: "New selling price in rupees" },
    ],
    summarize: async (a) => {
      const p = await prisma.product.findUnique({ where: { id: String(a.productId) }, select: { name: true, sellingPrice: true } });
      return `Change price of “${p?.name ?? a.productId}” from ${p ? formatMoney(Number(p.sellingPrice)) : "?"} to ${formatMoney(Math.round(Number(a.priceRs) * 100))}.`;
    },
    run: async (a) => {
      const priceRs = Number(a.priceRs);
      if (!Number.isFinite(priceRs) || priceRs < 0) throw new Error("Invalid price");
      const updated = await prisma.product.update({ where: { id: String(a.productId) }, data: { sellingPrice: Math.round(priceRs * 100) } });
      return { ok: true, productId: updated.id, newPrice: Number(updated.sellingPrice) / 100 };
    },
  },

  create_notification: {
    name: "create_notification",
    description: "Post an internal staff notification (e.g. a reminder or alert).",
    permission: "notifications.read",
    readOnly: false,
    args: [
      { name: "title", type: "string", required: true, description: "Short title" },
      { name: "body", type: "string", required: true, description: "Message body" },
    ],
    summarize: (a) => `Post a staff notification: “${String(a.title).slice(0, 80)}”.`,
    run: async (a) => {
      const n = await prisma.notification.create({
        data: { type: "SYSTEM", title: String(a.title).slice(0, 120), body: String(a.body).slice(0, 400), link: "/admin" },
      });
      return { ok: true, id: n.id };
    },
  },

  // ---------------- MORE READ TOOLS ----------------
  get_financial_summary: {
    name: "get_financial_summary",
    description: "Profit & loss snapshot: total revenue, estimated COGS, gross profit, total expenses and net profit (all-time). Amounts in Rs.",
    permission: "accounting.read",
    readOnly: true,
    args: [],
    run: async () => {
      const [orderRev, posRev, expenses] = await Promise.all([
        prisma.order.aggregate({ _sum: { total: true }, where: { status: { not: "CANCELLED" } } }),
        prisma.pOSSale.aggregate({ _sum: { total: true } }),
        prisma.expense.aggregate({ _sum: { amount: true } }),
      ]);
      const revenue = (Number(orderRev._sum.total) || 0) + (Number(posRev._sum.total) || 0);
      const totalExpenses = Number(expenses._sum.amount) || 0;
      const cogs = Math.round(revenue * 0.6);
      const gross = revenue - cogs;
      return {
        revenue: revenue / 100, estCogs: cogs / 100, grossProfit: gross / 100,
        expenses: totalExpenses / 100, netProfit: (gross - totalExpenses) / 100,
      };
    },
  },

  get_expense_breakdown: {
    name: "get_expense_breakdown",
    description: "Total expenses grouped by category (RENT, SALARIES, UTILITIES, MARKETING, MISC). Amounts in Rs.",
    permission: "expenses.read",
    readOnly: true,
    args: [],
    run: async () => {
      const groups = await prisma.expense.groupBy({ by: ["category"], _sum: { amount: true } });
      return groups
        .map((g) => ({ category: g.category, total: Number(g._sum.amount || 0) / 100 }))
        .sort((a, b) => b.total - a.total);
    },
  },

  get_dead_stock: {
    name: "get_dead_stock",
    description: "Products with stock on hand but zero or very low sales (dead/slow stock to clear). Ranked by tied-up capital.",
    permission: "inventory.read",
    readOnly: true,
    args: [{ name: "limit", type: "number", description: "How many (max 20)" }],
    run: async (a) => {
      const limit = Math.min(20, Math.max(1, toInt(a.limit, 10)));
      const products = await prisma.product.findMany({
        where: { status: "ACTIVE" },
        include: { stock: { select: { quantity: true } } },
        orderBy: { soldCount: "asc" },
        take: 100,
      });
      return products
        .map((p) => {
          const stock = p.stock.reduce((s, x) => s + x.quantity, 0);
          return { name: p.name, stock, sold: p.soldCount, tiedCapital: (stock * Number(p.costPrice)) / 100 };
        })
        .filter((p) => p.stock > 0 && p.sold <= 2)
        .sort((a, b) => b.tiedCapital - a.tiedCapital)
        .slice(0, limit);
    },
  },

  find_customer: {
    name: "find_customer",
    description: "Look up a customer by name/email/phone. Returns spend, tier, loyalty points and order count.",
    permission: "customers.read",
    readOnly: true,
    args: [{ name: "query", type: "string", required: true, description: "Name, email or phone" }],
    run: async (a) => {
      const q = String(a.query || "").slice(0, 60);
      const customers = await prisma.customer.findMany({
        where: { OR: [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] },
        include: { _count: { select: { orders: true } } },
        take: 5,
      });
      return customers.map((c) => ({
        name: c.name, email: c.email, phone: c.phone, city: c.city,
        spent: Number(c.totalSpent) / 100, tier: c.membershipLevel, points: c.loyaltyPoints, orders: c._count.orders,
      }));
    },
  },

  list_suppliers: {
    name: "list_suppliers",
    description: "List suppliers with their outstanding balance (payable) in Rs.",
    permission: "suppliers.read",
    readOnly: true,
    args: [],
    run: async () => {
      const suppliers = await prisma.supplier.findMany({ orderBy: { balance: "desc" }, take: 20 });
      return suppliers.map((s) => ({ name: s.name, contact: s.contactName, balanceDue: Number(s.balance) / 100 }));
    },
  },

  get_pending_orders: {
    name: "get_pending_orders",
    description: "Orders that still need action (PENDING/CONFIRMED/PROCESSING), oldest first.",
    permission: "orders.read",
    readOnly: true,
    args: [{ name: "limit", type: "number", description: "How many (max 25)" }],
    run: async (a) => {
      const limit = Math.min(25, Math.max(1, toInt(a.limit, 12)));
      const orders = await prisma.order.findMany({
        where: { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } },
        orderBy: { createdAt: "asc" },
        include: { customer: { select: { name: true } } },
        take: limit,
      });
      return orders.map((o) => ({ orderNumber: o.orderNumber, status: o.status, total: Number(o.total) / 100, customer: o.customer?.name, placed: o.createdAt.toISOString().slice(0, 10) }));
    },
  },

  // ---------------- MORE WRITE TOOLS (require confirmation) ----------------
  record_expense: {
    name: "record_expense",
    description: "Record a business expense (posts to accounting). Amount in rupees.",
    permission: "expenses.create",
    readOnly: false,
    args: [
      { name: "category", type: "string", required: true, description: "RENT, SALARIES, UTILITIES, MARKETING or MISC" },
      { name: "description", type: "string", required: true, description: "What the expense is for" },
      { name: "amountRs", type: "number", required: true, description: "Amount in rupees" },
      { name: "paidTo", type: "string", description: "Who it was paid to" },
    ],
    summarize: (a) => `Record a ${String(a.category).toUpperCase()} expense of ${formatMoney(Math.round(Number(a.amountRs) * 100))} — “${String(a.description).slice(0, 60)}”.`,
    run: async (a) => {
      const amountRs = Number(a.amountRs);
      if (!Number.isFinite(amountRs) || amountRs <= 0) throw new Error("Invalid amount");
      const cats = ["RENT", "SALARIES", "UTILITIES", "MARKETING", "MISC"];
      const category = cats.includes(String(a.category).toUpperCase()) ? String(a.category).toUpperCase() : "MISC";
      const amount = Math.round(amountRs * 100);
      const exp = await prisma.expense.create({
        data: { category, description: String(a.description).slice(0, 200), amount, paidTo: a.paidTo ? String(a.paidTo).slice(0, 120) : null, method: "CASH" },
      });
      // Post to the ledger so accounting stays consistent.
      try { const { postExpenseJournal } = await import("@/server/services/accounting"); await postExpenseJournal(`EXP-${exp.id.slice(-6)}`, amount, false); } catch { /* non-fatal */ }
      return { ok: true, id: exp.id, category, amount: amount / 100 };
    },
  },

  // ---------------- CREATE / INSERT TOOLS (require confirmation) ----------------
  create_product: {
    name: "create_product",
    description: "Create a NEW product in the catalogue. Prices are in rupees. SKU/barcode/slug are auto-generated. Optionally set an opening stock quantity at the main branch and a category by name.",
    permission: "products.create",
    readOnly: false,
    args: [
      { name: "name", type: "string", required: true, description: "Product name" },
      { name: "sellingPriceRs", type: "number", required: true, description: "Selling price in rupees" },
      { name: "costPriceRs", type: "number", description: "Cost/purchase price in rupees (default 0)" },
      { name: "category", type: "string", description: "Category name (created if it doesn't exist)" },
      { name: "initialStock", type: "number", description: "Opening stock quantity (default 0)" },
      { name: "reorderLevel", type: "number", description: "Low-stock reorder threshold (default 10)" },
      { name: "description", type: "string", description: "Short description" },
    ],
    summarize: (a) => `Create product “${String(a.name).slice(0, 80)}” at ${formatMoney(Math.round(Number(a.sellingPriceRs) * 100))}${a.initialStock ? `, opening stock ${toInt(a.initialStock)}` : ""}${a.category ? `, category ${a.category}` : ""}.`,
    run: async (a) => {
      const name = String(a.name || "").trim().slice(0, 120);
      if (!name) throw new Error("Product name is required");
      const sellingRs = Number(a.sellingPriceRs);
      if (!Number.isFinite(sellingRs) || sellingRs < 0) throw new Error("Invalid selling price");
      const costRs = Number.isFinite(Number(a.costPriceRs)) ? Number(a.costPriceRs) : 0;

      // Resolve or create the category by name (case-insensitive).
      let categoryId: string | null = null;
      if (a.category) {
        const catName = String(a.category).trim().slice(0, 60);
        const existing = await prisma.category.findFirst({ where: { name: { equals: catName, mode: "insensitive" } } });
        if (existing) categoryId = existing.id;
        else {
          const created = await prisma.category.create({ data: { name: catName, slug: slugify(catName) + "-" + Date.now().toString(36) } });
          categoryId = created.id;
        }
      }

      const count = await prisma.product.count();
      const product = await prisma.product.create({
        data: {
          name,
          slug: slugify(name) + "-" + (count + 1),
          sku: genCode("SKU", count + 1),
          barcode: `200${String(1000000 + count + 1).padStart(10, "0")}`,
          description: a.description ? String(a.description).slice(0, 500) : null,
          categoryId,
          costPrice: Math.round(costRs * 100),
          sellingPrice: Math.round(sellingRs * 100),
          reorderLevel: Math.max(0, toInt(a.reorderLevel, 10)),
          status: "ACTIVE",
        },
      });

      const opening = Math.max(0, toInt(a.initialStock, 0));
      if (opening > 0) {
        const branch = await prisma.branch.findFirst();
        if (branch) await addStock(product.id, branch.id, opening, "IN", "AGENT_OPENING");
      }
      await prisma.auditLog.create({ data: { action: "PRODUCT_CREATE", entity: "Product", entityId: product.id, detail: `Agent created ${product.name}` } });
      return { ok: true, id: product.id, name: product.name, sku: product.sku, price: Number(product.sellingPrice) / 100, openingStock: opening };
    },
  },

  create_customer: {
    name: "create_customer",
    description: "Create a NEW customer record (name required; email/phone/city optional).",
    permission: "customers.create",
    readOnly: false,
    args: [
      { name: "name", type: "string", required: true, description: "Customer full name" },
      { name: "email", type: "string", description: "Email address" },
      { name: "phone", type: "string", description: "Phone number" },
      { name: "city", type: "string", description: "City" },
      { name: "segment", type: "string", description: "REGULAR, VIP, WHOLESALE or NEW (default REGULAR)" },
    ],
    summarize: (a) => `Create customer “${String(a.name).slice(0, 80)}”${a.phone ? ` (${a.phone})` : a.email ? ` (${a.email})` : ""}.`,
    run: async (a) => {
      const name = String(a.name || "").trim().slice(0, 120);
      if (!name) throw new Error("Customer name is required");
      const email = a.email ? String(a.email).trim().slice(0, 160) : null;
      if (email) {
        const dup = await prisma.customer.findFirst({ where: { email } });
        if (dup) throw new Error(`A customer with email ${email} already exists`);
      }
      const segs = ["REGULAR", "VIP", "WHOLESALE", "NEW"];
      const segment = segs.includes(String(a.segment).toUpperCase()) ? String(a.segment).toUpperCase() : "REGULAR";
      const c = await prisma.customer.create({
        data: { name, email, phone: a.phone ? String(a.phone).slice(0, 40) : null, city: a.city ? String(a.city).slice(0, 60) : null, segment },
      });
      await prisma.auditLog.create({ data: { action: "CUSTOMER_CREATE", entity: "Customer", entityId: c.id, detail: `Agent created ${c.name}` } });
      return { ok: true, id: c.id, name: c.name, email: c.email, phone: c.phone };
    },
  },

  create_category: {
    name: "create_category",
    description: "Create a NEW product category.",
    permission: "products.create",
    readOnly: false,
    args: [
      { name: "name", type: "string", required: true, description: "Category name" },
      { name: "description", type: "string", description: "Optional description" },
    ],
    summarize: (a) => `Create category “${String(a.name).slice(0, 60)}”.`,
    run: async (a) => {
      const name = String(a.name || "").trim().slice(0, 60);
      if (!name) throw new Error("Category name is required");
      const dup = await prisma.category.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
      if (dup) throw new Error(`Category “${name}” already exists`);
      const cat = await prisma.category.create({ data: { name, slug: slugify(name) + "-" + Date.now().toString(36), description: a.description ? String(a.description).slice(0, 300) : null } });
      return { ok: true, id: cat.id, name: cat.name };
    },
  },

  create_supplier: {
    name: "create_supplier",
    description: "Create a NEW supplier/vendor record.",
    permission: "suppliers.create",
    readOnly: false,
    args: [
      { name: "name", type: "string", required: true, description: "Supplier/company name" },
      { name: "contactName", type: "string", description: "Contact person" },
      { name: "email", type: "string", description: "Email" },
      { name: "phone", type: "string", description: "Phone" },
      { name: "products", type: "string", description: "What they supply" },
    ],
    summarize: (a) => `Create supplier “${String(a.name).slice(0, 80)}”.`,
    run: async (a) => {
      const name = String(a.name || "").trim().slice(0, 120);
      if (!name) throw new Error("Supplier name is required");
      const s = await prisma.supplier.create({
        data: {
          name,
          contactName: a.contactName ? String(a.contactName).slice(0, 80) : null,
          email: a.email ? String(a.email).slice(0, 160) : null,
          phone: a.phone ? String(a.phone).slice(0, 40) : null,
          products: a.products ? String(a.products).slice(0, 300) : null,
        },
      });
      await prisma.auditLog.create({ data: { action: "SUPPLIER_CREATE", entity: "Supplier", entityId: s.id, detail: `Agent created ${s.name}` } });
      return { ok: true, id: s.id, name: s.name };
    },
  },
};

export function getToolList() {
  return Object.values(TOOLS).map((t) => ({
    name: t.name, description: t.description, readOnly: t.readOnly, permission: t.permission,
    args: t.args,
  }));
}

/** Tools the acting user is ALLOWED to use, given their permissions. */
export function allowedTools(permissions: string[]) {
  const has = (p: string) => permissions.includes("*") || permissions.includes(p);
  return Object.values(TOOLS).filter((t) => has(t.permission));
}
