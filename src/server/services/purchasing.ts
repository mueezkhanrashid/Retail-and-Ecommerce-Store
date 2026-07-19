import { prisma } from "@/lib/prisma";
import { addStock } from "./inventory";

/**
 * Next GRN number, derived from the current maximum so it never collides even
 * when seed data uses a different numbering base. GRN-#### with #### monotonic.
 */
async function nextGrnNumber(): Promise<string> {
  const last = await prisma.goodsReceipt.findFirst({ orderBy: { grnNumber: "desc" }, select: { grnNumber: true } });
  const lastNum = last ? parseInt(last.grnNumber.replace(/[^0-9]/g, ""), 10) : 5000;
  const base = Number.isFinite(lastNum) ? lastNum : 5000;
  return `GRN-${base + 1}`;
}

/** A journal-entry reference that is unique even if a source number was reused. */
async function uniqueJournalRef(base: string): Promise<string> {
  if (!(await prisma.journalEntry.findUnique({ where: { reference: base } }))) return base;
  let n = 2;
  while (await prisma.journalEntry.findUnique({ where: { reference: `${base}-${n}` } })) n++;
  return `${base}-${n}`;
}

/**
 * A purchase-invoice number that is unique even if a GRN number was reused after
 * a deletion. Derives from the current max PINV counter so it never collides.
 */
async function nextPurchaseInvoiceNumber(grnNumber: string): Promise<string> {
  const candidate = `PINV-${grnNumber}`;
  const exists = await prisma.invoice.findUnique({ where: { invoiceNumber: candidate } });
  if (!exists) return candidate;
  // Fallback: append a monotonic suffix so we never fail on a stale duplicate.
  let n = 2;
  while (await prisma.invoice.findUnique({ where: { invoiceNumber: `${candidate}-${n}` } })) n++;
  return `${candidate}-${n}`;
}

export interface POInput {
  supplierId: string;
  items: { productId: string; quantity: number; unitCost: number }[];
  expectedAt?: string | null;
  notes?: string | null;
  /** DRAFT = auto-drafted for review; ORDERED = confirmed/sent. Default ORDERED. */
  status?: "DRAFT" | "ORDERED";
}

export async function createPurchaseOrder(input: POInput) {
  const subtotal = input.items.reduce((s, i) => s + i.unitCost * i.quantity, 0);
  const tax = Math.round(subtotal * 0.17);
  const total = subtotal + tax;
  const count = await prisma.purchaseOrder.count();
  const status = input.status ?? "ORDERED";

  const po = await prisma.purchaseOrder.create({
    data: {
      poNumber: `PO-${700 + count + 1}`,
      supplierId: input.supplierId,
      status,
      subtotal, tax, total,
      expectedAt: input.expectedAt ? new Date(input.expectedAt) : null,
      notes: input.notes,
      items: {
        create: input.items.map((i) => ({ productId: i.productId, quantity: i.quantity, unitCost: i.unitCost, total: i.unitCost * i.quantity })),
      },
    },
    include: { items: true, supplier: true },
  });
  await prisma.auditLog.create({ data: { action: status === "DRAFT" ? "PO_DRAFT" : "PO_CREATE", entity: "PurchaseOrder", entityId: po.id, detail: po.poNumber } });
  return po;
}

/**
 * Auto-draft a purchase order from reorder suggestions. Given a supplier and a
 * set of productIds+quantities, we re-derive the unit cost from the DB (never
 * trust the client) and create a DRAFT PO the admin can review, adjust and
 * confirm. Returns the created draft.
 */
export async function autodraftPurchaseOrder(input: { supplierId: string; items: { productId: string; quantity: number }[]; notes?: string | null }) {
  const ids = [...new Set(input.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, costPrice: true, name: true } });
  const costById = new Map(products.map((p) => [p.id, Number(p.costPrice)]));

  const items = input.items
    .filter((i) => costById.has(i.productId) && i.quantity > 0)
    .map((i) => ({ productId: i.productId, quantity: Math.trunc(i.quantity), unitCost: costById.get(i.productId)! }));

  if (!items.length) throw new Error("No valid products to draft.");

  return createPurchaseOrder({
    supplierId: input.supplierId,
    items,
    status: "DRAFT",
    notes: input.notes ?? "Auto-drafted from low-stock reorder suggestions",
  });
}

/**
 * Auto-draft one DRAFT purchase order PER preferred supplier from a set of
 * products. Products are grouped by their `preferredSupplierId`; any product
 * without one is skipped and reported back so the UI can prompt the admin.
 * Returns the created drafts + the list of unassigned productIds.
 */
export async function autodraftByPreferredSupplier(items: { productId: string; quantity: number }[]) {
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, costPrice: true, preferredSupplierId: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const groups = new Map<string, { productId: string; quantity: number; unitCost: number }[]>();
  const unassigned: { id: string; name: string }[] = [];

  for (const it of items) {
    const p = byId.get(it.productId);
    if (!p || it.quantity <= 0) continue;
    if (!p.preferredSupplierId) { unassigned.push({ id: p.id, name: p.name }); continue; }
    const arr = groups.get(p.preferredSupplierId) ?? [];
    arr.push({ productId: p.id, quantity: Math.trunc(it.quantity), unitCost: Number(p.costPrice) });
    groups.set(p.preferredSupplierId, arr);
  }

  const drafts = [];
  for (const [supplierId, grpItems] of groups) {
    drafts.push(await createPurchaseOrder({
      supplierId,
      items: grpItems,
      status: "DRAFT",
      notes: "Auto-drafted & grouped by preferred supplier from reorder suggestions",
    }));
  }

  return { drafts, unassigned };
}

/**
 * Full receipt — receive every outstanding unit on the PO in one GRN.
 * Convenience wrapper over the line-by-line partial receiver.
 */
export async function receivePurchaseOrder(poId: string, receivedBy?: string | null) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId }, include: { items: true } });
  if (!po) throw new Error("PO not found");
  if (po.status === "RECEIVED" || po.status === "PAID") throw new Error("PO already fully received");
  // Receive all still-outstanding units (ordered − alreadyReceived) for each line.
  const lines = po.items
    .map((i) => ({ poItemId: i.id, quantity: Math.max(0, i.quantity - i.received) }))
    .filter((l) => l.quantity > 0);
  if (!lines.length) throw new Error("Nothing left to receive on this PO");
  return receivePurchaseOrderPartial(poId, lines, receivedBy);
}

export interface ReceiveLine {
  /** PurchaseOrderItem id */
  poItemId: string;
  /** units physically received in THIS receipt (0 = skip this line) */
  quantity: number;
}

/** Extra landed-cost charges applied to a receipt, allocated across lines by value. */
export interface LandedCharges {
  freight?: number;
  duty?: number;
  otherCharges?: number;
}

/**
 * Goods Receipt Note (GRN) — receive a PO line-by-line, supporting PARTIAL
 * deliveries, SHORT deliveries (fewer than ordered) and OVER deliveries (more
 * than ordered). A PurchaseOrder may be received across multiple GRNs.
 *
 * Workflow per receipt:
 *  1. Validate lines & re-derive unit costs from the DB PO items (never trust the client).
 *  2. Add stock for each received line + bump PurchaseOrderItem.received cumulatively.
 *  3. Create the GoodsReceipt (GRN) record with its line items.
 *  4. Purchase invoice (per GRN) + supplier ledger credit for THIS receipt's value.
 *  5. Journal entry (Dr Inventory, Cr Accounts Payable) for the received value.
 *  6. Set PO status → PARTIAL (some outstanding) or RECEIVED (all lines fully met/exceeded).
 */
export async function receivePurchaseOrderPartial(poId: string, lines: ReceiveLine[], receivedBy?: string | null, charges?: LandedCharges) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId }, include: { items: true, supplier: true } });
  if (!po) throw new Error("PO not found");
  if (po.status === "RECEIVED" || po.status === "PAID") throw new Error("PO already fully received");
  if (po.status === "CANCELLED") throw new Error("PO is cancelled");
  if (po.status === "DRAFT" || po.status === "PENDING_APPROVAL") throw new Error("Confirm the PO before receiving goods");

  const itemById = new Map(po.items.map((i) => [i.id, i]));
  const clean = lines
    .map((l) => ({ poItem: itemById.get(l.poItemId), quantity: Math.max(0, Math.trunc(Number(l.quantity) || 0)) }))
    .filter((l) => l.poItem && l.quantity > 0) as { poItem: (typeof po.items)[number]; quantity: number }[];

  if (!clean.length) throw new Error("No valid quantities to receive");

  const branch = await prisma.branch.findFirst();
  const grnNumber = await nextGrnNumber();

  // Landed cost: freight/duty/other charges are capitalised into inventory and
  // allocated across the received lines *by value* so each unit's landed cost is
  // accurate. goodsValue = Σ(unitCost × qty); landedTotal adds the charges.
  const freight = Math.max(0, Math.trunc(Number(charges?.freight) || 0));
  const duty = Math.max(0, Math.trunc(Number(charges?.duty) || 0));
  const otherCharges = Math.max(0, Math.trunc(Number(charges?.otherCharges) || 0));
  const landedCharges = freight + duty + otherCharges;

  const goodsValue = clean.reduce((s, l) => s + Number(l.poItem.unitCost) * l.quantity, 0);
  const receiptValue = goodsValue + landedCharges;

  // Pre-compute per-line landed allocation (largest-remainder so the pennies add up).
  const alloc = clean.map((l) => {
    const lineValue = Number(l.poItem.unitCost) * l.quantity;
    const share = goodsValue > 0 ? Math.floor((landedCharges * lineValue) / goodsValue) : 0;
    return { ...l, lineValue, landed: share };
  });
  // Distribute the rounding remainder to the highest-value lines.
  let remainder = landedCharges - alloc.reduce((s, a) => s + a.landed, 0);
  const byValueDesc = [...alloc].sort((a, b) => b.lineValue - a.lineValue);
  for (let i = 0; i < remainder && i < byValueDesc.length; i++) byValueDesc[i].landed += 1;

  // 1+2. Stock in + cumulative received counter + FIFO layer with landed unit cost
  const { addLayer } = await import("./costing");
  for (const l of alloc) {
    if (branch) await addStock(l.poItem.productId, branch.id, l.quantity, "RECEIVE", grnNumber);
    await prisma.purchaseOrderItem.update({
      where: { id: l.poItem.id },
      data: { received: { increment: l.quantity } },
    });
  }

  // 3. GRN record (with landed charges + per-line landed unit cost)
  const grn = await prisma.goodsReceipt.create({
    data: {
      grnNumber,
      poId: po.id,
      receivedBy: receivedBy ?? null,
      freight, duty, otherCharges,
      goodsValue,
      total: receiptValue,
      items: {
        create: alloc.map((l) => {
          const landedUnitCost = Number(l.poItem.unitCost) + Math.round(l.landed / l.quantity);
          return {
            poItemId: l.poItem.id,
            productId: l.poItem.productId,
            quantity: l.quantity,
            unitCost: l.poItem.unitCost,
            landedUnitCost,
          };
        }),
      },
    },
    include: { items: true },
  });

  // 3b. FIFO layers keyed to this GRN (one per line, at landed unit cost)
  for (const gi of grn.items) {
    await addLayer(prisma, { productId: gi.productId, grnId: grn.id, unitCost: Number(gi.landedUnitCost), quantity: gi.quantity, source: "GRN" });
  }

  // 4. Purchase invoice for this receipt (17% tax on the received value incl. landed cost)
  const tax = Math.round(receiptValue * 0.17);
  const total = receiptValue + tax;
  await prisma.invoice.create({
    data: { invoiceNumber: await nextPurchaseInvoiceNumber(grnNumber), type: "PURCHASE", subtotal: receiptValue, tax, total, status: "ISSUED" },
  });

  // 4b. Supplier ledger — we now owe the supplier for the received goods (credit)
  const lastLedger = await prisma.supplierLedger.findFirst({ where: { supplierId: po.supplierId }, orderBy: { date: "desc" } });
  const balance = (lastLedger?.balance ?? 0) + total;
  await prisma.supplierLedger.create({
    data: { supplierId: po.supplierId, description: `Goods received — ${grnNumber} (${po.poNumber})`, credit: total, balance },
  });
  await prisma.supplier.update({ where: { id: po.supplierId }, data: { balance } });

  // 5. Journal entry (Dr Inventory, Cr Accounts Payable) for received value
  const [inv, ap] = await Promise.all([
    prisma.account.findUnique({ where: { code: "1300" } }),
    prisma.account.findUnique({ where: { code: "2000" } }),
  ]);
  if (inv && ap) {
    await prisma.journalEntry.create({
      data: {
        reference: await uniqueJournalRef(`JE-${grnNumber}`), description: `Purchase receipt — ${grnNumber}`,
        lines: { create: [{ accountId: inv.id, debit: total }, { accountId: ap.id, credit: total }] },
      },
    });
  }

  // 6. Re-evaluate PO status from cumulative received across all lines
  const fresh = await prisma.purchaseOrder.findUnique({ where: { id: poId }, include: { items: true } });
  const fullyReceived = (fresh?.items ?? []).every((i) => i.received >= i.quantity);
  const newStatus = fullyReceived ? "RECEIVED" : "PARTIAL";
  const updated = await prisma.purchaseOrder.update({
    where: { id: poId },
    data: { status: newStatus, receivedAt: fullyReceived ? new Date() : po.receivedAt },
    include: { items: true, supplier: true },
  });

  await prisma.notification.create({
    data: {
      type: "SYSTEM",
      title: fullyReceived ? "Goods received (complete)" : "Goods received (partial)",
      body: `${grnNumber}: ${clean.reduce((s, l) => s + l.quantity, 0)} unit(s) added to inventory for ${po.poNumber}.`,
      link: "/admin/purchase-orders",
    },
  });
  await prisma.auditLog.create({ data: { action: "PO_GRN", entity: "PurchaseOrder", entityId: poId, detail: `${grnNumber} · ${newStatus}` } });

  return { po: updated, grn, fullyReceived, receiptValue: total };
}

/** Ordered / received / outstanding rollup for a PO's receiving UI. */
export async function getPoReceivingState(poId: string) {
  const po = await prisma.purchaseOrder.findUnique({
    where: { id: poId },
    include: {
      items: { include: { product: { select: { name: true, sku: true } } } },
      receipts: { include: { items: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!po) throw new Error("PO not found");
  const lines = po.items.map((i) => ({
    poItemId: i.id,
    productId: i.productId,
    name: i.product?.name ?? "Item",
    sku: i.product?.sku ?? "",
    ordered: i.quantity,
    received: i.received,
    outstanding: Math.max(0, i.quantity - i.received),
    over: Math.max(0, i.received - i.quantity),
    unitCost: Number(i.unitCost),
  }));
  return { po, lines };
}

export async function payPurchaseOrder(poId: string) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
  if (!po) throw new Error("PO not found");
  const lastLedger = await prisma.supplierLedger.findFirst({ where: { supplierId: po.supplierId }, orderBy: { date: "desc" } });
  const balance = (lastLedger?.balance ?? 0) - po.total;
  await prisma.supplierLedger.create({ data: { supplierId: po.supplierId, description: `Payment — ${po.poNumber}`, debit: po.total, balance } });
  await prisma.supplier.update({ where: { id: po.supplierId }, data: { balance } });
  await prisma.purchaseOrder.update({ where: { id: poId }, data: { status: "PAID", amountPaid: po.total } });
  await prisma.auditLog.create({ data: { action: "PO_PAY", entity: "PurchaseOrder", entityId: poId, detail: po.poNumber } });
  return { paid: true };
}

// ── PO edit + approval workflow ───────────────────────────────────────

const APPROVAL_THRESHOLD_KEY = "po_approval_threshold";
const DEFAULT_APPROVAL_THRESHOLD = 50000000; // Rs 500,000 (paisa) — POs over this need approval

/** The spend threshold above which a PO requires manager approval (paisa). */
export async function getApprovalThreshold(): Promise<number> {
  const s = await prisma.setting.findUnique({ where: { key: APPROVAL_THRESHOLD_KEY } });
  const v = s ? Number(s.value) : NaN;
  return Number.isFinite(v) && v >= 0 ? v : DEFAULT_APPROVAL_THRESHOLD;
}

export async function setApprovalThreshold(paisa: number) {
  const value = String(Math.max(0, Math.trunc(paisa)));
  await prisma.setting.upsert({ where: { key: APPROVAL_THRESHOLD_KEY }, update: { value }, create: { key: APPROVAL_THRESHOLD_KEY, value } });
  return getApprovalThreshold();
}

/** Recompute subtotal/tax/total from a set of {productId, quantity, unitCost} lines. */
function recalcTotals(items: { unitCost: number; quantity: number }[]) {
  const subtotal = items.reduce((s, i) => s + i.unitCost * i.quantity, 0);
  const tax = Math.round(subtotal * 0.17);
  return { subtotal, tax, total: subtotal + tax };
}

/**
 * Edit a DRAFT (or PENDING_APPROVAL) PO's lines. Replaces the line set and
 * recomputes totals. Only editable before the PO is confirmed/received.
 */
export async function updatePurchaseOrderLines(poId: string, input: {
  items: { productId: string; quantity: number; unitCost: number }[];
  expectedAt?: string | null;
  notes?: string | null;
}) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId }, include: { items: true } });
  if (!po) throw new Error("PO not found");
  if (!["DRAFT", "PENDING_APPROVAL", "REJECTED"].includes(po.approvalStatus === "REJECTED" ? "REJECTED" : po.status)) {
    if (!["DRAFT", "PENDING_APPROVAL"].includes(po.status)) throw new Error(`Cannot edit a ${po.status} PO`);
  }

  const items = input.items
    .map((i) => ({ productId: i.productId, quantity: Math.max(1, Math.trunc(Number(i.quantity) || 0)), unitCost: Math.max(0, Math.trunc(Number(i.unitCost) || 0)) }))
    .filter((i) => i.productId);
  if (!items.length) throw new Error("A PO needs at least one line");

  const { subtotal, tax, total } = recalcTotals(items);

  // Replace lines (none received yet on a DRAFT/PENDING PO).
  await prisma.purchaseOrderItem.deleteMany({ where: { poId } });
  await prisma.purchaseOrder.update({
    where: { id: poId },
    data: {
      subtotal, tax, total,
      expectedAt: input.expectedAt !== undefined ? (input.expectedAt ? new Date(input.expectedAt) : null) : po.expectedAt,
      notes: input.notes !== undefined ? input.notes : po.notes,
      // Editing a rejected/pending PO resets approval so it's re-evaluated.
      approvalStatus: po.approvalStatus === "APPROVED" ? "NONE" : po.approvalStatus,
      items: { create: items.map((i) => ({ productId: i.productId, quantity: i.quantity, unitCost: i.unitCost, total: i.unitCost * i.quantity })) },
    },
  });
  await prisma.auditLog.create({ data: { action: "PO_EDIT", entity: "PurchaseOrder", entityId: poId, detail: po.poNumber } });
  return prisma.purchaseOrder.findUnique({ where: { id: poId }, include: { items: true, supplier: true } });
}

/**
 * Attempt to confirm a DRAFT PO. If its total is at/above the approval
 * threshold it is routed to PENDING_APPROVAL instead of ORDERED, and no supplier
 * email is sent until approved. Returns {needsApproval} so the API/UI can react.
 */
export async function requestConfirmPurchaseOrder(poId: string) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
  if (!po) throw new Error("PO not found");
  if (po.status !== "DRAFT") throw new Error(`Can only confirm a DRAFT (this is ${po.status}).`);
  const threshold = await getApprovalThreshold();
  const needsApproval = Number(po.total) >= threshold && po.approvalStatus !== "APPROVED";
  if (needsApproval) {
    const updated = await prisma.purchaseOrder.update({ where: { id: poId }, data: { status: "PENDING_APPROVAL", approvalStatus: "PENDING" } });
    await prisma.auditLog.create({ data: { action: "PO_SUBMIT_APPROVAL", entity: "PurchaseOrder", entityId: poId, detail: `${po.poNumber} · ${formatMoneyPaisa(Number(po.total))}` } });
    await prisma.notification.create({ data: { type: "SYSTEM", title: "PO awaiting approval", body: `${po.poNumber} (${formatMoneyPaisa(Number(po.total))}) needs approval.`, link: "/admin/purchase-orders" } });
    return { needsApproval: true, po: updated, threshold };
  }
  return { needsApproval: false, po, threshold };
}

/** Approve a PENDING_APPROVAL PO → moves it to ORDERED (caller then emails supplier). */
export async function approvePurchaseOrder(poId: string, approver: { id?: string | null; name?: string | null }, note?: string | null) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
  if (!po) throw new Error("PO not found");
  if (po.status !== "PENDING_APPROVAL") throw new Error(`Only a PENDING_APPROVAL PO can be approved (this is ${po.status}).`);
  const updated = await prisma.purchaseOrder.update({
    where: { id: poId },
    data: { status: "ORDERED", approvalStatus: "APPROVED", approvedById: approver.id ?? null, approvedByName: approver.name ?? null, approvedAt: new Date(), approvalNote: note ?? null },
    include: { supplier: true, items: { include: { product: { select: { name: true } } } } },
  });
  await prisma.auditLog.create({ data: { action: "PO_APPROVE", entity: "PurchaseOrder", entityId: poId, detail: `${po.poNumber} by ${approver.name ?? "?"}` } });
  return updated;
}

/** Reject a PENDING_APPROVAL PO → back to DRAFT so the buyer can revise. */
export async function rejectPurchaseOrder(poId: string, approver: { id?: string | null; name?: string | null }, note?: string | null) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
  if (!po) throw new Error("PO not found");
  if (po.status !== "PENDING_APPROVAL") throw new Error(`Only a PENDING_APPROVAL PO can be rejected (this is ${po.status}).`);
  const updated = await prisma.purchaseOrder.update({
    where: { id: poId },
    data: { status: "DRAFT", approvalStatus: "REJECTED", approvedById: approver.id ?? null, approvedByName: approver.name ?? null, approvedAt: new Date(), approvalNote: note ?? null },
  });
  await prisma.auditLog.create({ data: { action: "PO_REJECT", entity: "PurchaseOrder", entityId: poId, detail: `${po.poNumber} by ${approver.name ?? "?"}` } });
  return updated;
}

function formatMoneyPaisa(paisa: number) {
  return `Rs ${Math.round(paisa / 100).toLocaleString("en-PK")}`;
}

// ── Supplier returns / debit notes ────────────────────────────────────

export interface SupplierReturnLine { productId: string; quantity: number }

/**
 * Return received goods to a supplier and raise a DEBIT NOTE.
 *  1. Reduce stock + FIFO layers (cost credited back = landed cost of returned units).
 *  2. Create SupplierReturn (DN-####) with its lines.
 *  3. Supplier ledger DEBIT (they owe us / reduces our payable) + supplier balance down.
 *  4. Journal: Dr Accounts Payable (2000), Cr Inventory (1300) for the returned cost.
 */
export async function createSupplierReturn(input: {
  supplierId: string;
  poId?: string | null;
  reason?: string | null;
  createdByName?: string | null;
  items: SupplierReturnLine[];
}) {
  const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId } });
  if (!supplier) throw new Error("Supplier not found");

  const lines = input.items
    .map((i) => ({ productId: i.productId, quantity: Math.max(0, Math.trunc(Number(i.quantity) || 0)) }))
    .filter((i) => i.productId && i.quantity > 0);
  if (!lines.length) throw new Error("Nothing to return");

  const branch = await prisma.branch.findFirst();
  const lastRet = await prisma.supplierReturn.findFirst({ orderBy: { returnNumber: "desc" }, select: { returnNumber: true } });
  const lastRetNum = lastRet ? parseInt(lastRet.returnNumber.replace(/[^0-9]/g, ""), 10) : 9000;
  const returnNumber = `DN-${(Number.isFinite(lastRetNum) ? lastRetNum : 9000) + 1}`;

  const { reverseLayers } = await import("./costing");

  // 1. Reduce stock + FIFO layers; capture cost per line
  const returnItems: { productId: string; quantity: number; unitCost: number }[] = [];
  let totalCost = 0;
  for (const l of lines) {
    const cost = await reverseLayers(prisma, l.productId, l.quantity); // total landed cost of returned units
    const unitCost = Math.round(cost / l.quantity);
    totalCost += cost;
    returnItems.push({ productId: l.productId, quantity: l.quantity, unitCost });
    if (branch) {
      await prisma.stockLevel.upsert({
        where: { productId_branchId: { productId: l.productId, branchId: branch.id } },
        update: { quantity: { decrement: l.quantity } },
        create: { productId: l.productId, branchId: branch.id, quantity: 0 },
      });
      await prisma.stockMovement.create({ data: { productId: l.productId, type: "OUT", quantity: l.quantity, reference: returnNumber, note: "Supplier return" } });
    }
  }

  // 2. Debit note record
  const ret = await prisma.supplierReturn.create({
    data: {
      returnNumber,
      supplierId: input.supplierId,
      poId: input.poId ?? null,
      reason: input.reason ?? null,
      createdByName: input.createdByName ?? null,
      total: totalCost,
      items: { create: returnItems },
    },
    include: { items: true, supplier: true },
  });

  // 3. Supplier ledger DEBIT (reduces what we owe them) + balance down
  const lastLedger = await prisma.supplierLedger.findFirst({ where: { supplierId: input.supplierId }, orderBy: { date: "desc" } });
  const balance = (lastLedger?.balance ?? 0) - totalCost;
  await prisma.supplierLedger.create({ data: { supplierId: input.supplierId, description: `Debit note — ${returnNumber} (goods returned)`, debit: totalCost, balance } });
  await prisma.supplier.update({ where: { id: input.supplierId }, data: { balance } });

  // 4. Journal: Dr A/P (2000), Cr Inventory (1300)
  const [invAcc, apAcc] = await Promise.all([
    prisma.account.findUnique({ where: { code: "1300" } }),
    prisma.account.findUnique({ where: { code: "2000" } }),
  ]);
  if (invAcc && apAcc && totalCost > 0) {
    await prisma.journalEntry.create({
      data: {
        reference: await uniqueJournalRef(`JE-${returnNumber}`), description: `Supplier return — ${returnNumber}`,
        lines: { create: [{ accountId: apAcc.id, debit: totalCost }, { accountId: invAcc.id, credit: totalCost }] },
      },
    });
  }

  await prisma.notification.create({ data: { type: "SYSTEM", title: "Supplier return raised", body: `${returnNumber}: ${lines.reduce((s, l) => s + l.quantity, 0)} unit(s) returned to ${supplier.name}.`, link: "/admin/suppliers" } });
  await prisma.auditLog.create({ data: { action: "SUPPLIER_RETURN", entity: "SupplierReturn", entityId: ret.id, detail: `${returnNumber} · ${formatMoneyPaisa(totalCost)}` } });

  return ret;
}
