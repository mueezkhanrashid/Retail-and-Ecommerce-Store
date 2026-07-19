import { prisma } from "../src/lib/prisma";
import { createOrder } from "../src/server/services/order";
import { completeReturn } from "../src/server/services/returns";
import { tierForPoints, recalcMembership } from "../src/server/services/loyalty";
import { submitCreditPayment, confirmCreditPayment, rejectCreditPayment } from "../src/server/services/credit";

let passed = 0, failed = 0;
function check(name: string, cond: boolean, extra?: string) {
  if (cond) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name}${extra ? "  ->  " + extra : ""}`); }
}
async function trialBalance() {
  const lines = await prisma.journalLine.findMany({ select: { debit: true, credit: true } });
  const debit = lines.reduce((s, l) => s + (l.debit || 0), 0);
  const credit = lines.reduce((s, l) => s + (l.credit || 0), 0);
  return { debit, credit, balanced: debit === credit };
}
async function main() {
  console.log("\n=== DATA-FLOW INTEGRATION TEST ===\n");
  const tb0 = await trialBalance();
  check("Trial balance BALANCED at baseline", tb0.balanced, `Dr ${tb0.debit} vs Cr ${tb0.credit}`);
  const firstBranch = await prisma.branch.findFirst({ orderBy: { id: "asc" } });
  const inv = await prisma.stockLevel.findFirst({
    where: { quantity: { gte: 5 }, ...(firstBranch ? { branchId: firstBranch.id } : {}) },
    include: { product: true },
    orderBy: { id: "asc" },
  });
  if (!inv) { console.log("No stocked product"); process.exit(1); }
  const product = inv.product, startQty = inv.quantity;
  console.log(`\n  Product: ${product.name} (qty ${startQty}, price ${product.sellingPrice})`);
  const customer = await prisma.customer.findFirst({ where: { email: "customer@omniretail.pk" } });
  const startPoints = customer?.loyaltyPoints ?? 0, startLevel = customer?.membershipLevel ?? "BRONZE";
  console.log(`  Customer: ${customer?.name} (points ${startPoints}, level ${startLevel})`);
  const qtyToBuy = 3;
  const res = await createOrder({
    items: [{ productId: product.id, quantity: qtyToBuy }],
    customer: { name: customer?.name || "Test", email: customer?.email || "customer@omniretail.pk", phone: customer?.phone || "03001234567", address: "Test", city: "Karachi" },
    paymentMethod: "COD", channel: "ONLINE",
  });
  check("createOrder succeeded", res.ok, res.error);
  const order = res.order;
  check("Order subtotal uses server-side DB price", !!order && order.subtotal === product.sellingPrice * qtyToBuy,
    order ? `got ${order.subtotal}, expected ${product.sellingPrice * qtyToBuy}` : "no order");
  const invAfter = await prisma.stockLevel.findFirst({ where: { id: inv.id } });
  check("Inventory deducted by purchased qty", invAfter?.quantity === startQty - qtyToBuy, `${invAfter?.quantity} vs ${startQty - qtyToBuy}`);
  const moves = await prisma.stockMovement.findMany({ where: { productId: product.id, reference: order?.id } });
  check("Stock movement recorded for the sale", moves.length >= 1);
  const custAfter = await prisma.customer.findUnique({ where: { id: customer!.id } });
  check("Loyalty points increased after order", (custAfter?.loyaltyPoints ?? 0) > startPoints, `${custAfter?.loyaltyPoints} vs ${startPoints}`);
  check("Membership level matches points formula", custAfter?.membershipLevel === tierForPoints(custAfter?.loyaltyPoints ?? 0),
    `level ${custAfter?.membershipLevel} vs ${tierForPoints(custAfter?.loyaltyPoints ?? 0)}`);
  const tb1 = await trialBalance();
  check("Trial balance BALANCED after sale", tb1.balanced, `Dr ${tb1.debit} vs Cr ${tb1.credit}`);
  check("Journal grew after sale", tb1.debit > tb0.debit);
  const ledger = await prisma.customerLedger.findMany({ where: { customerId: customer!.id }, orderBy: { date: "desc" }, take: 1 });
  check("Customer ledger entry exists after sale", ledger.length >= 1);
  const dbOrder = await prisma.order.findUnique({ where: { id: order!.id }, include: { items: true } });
  const ret = await prisma.returnRequest.create({ data: { rmaNumber: "RMA-TEST-" + Date.now(), orderId: order!.id, type: "RETURN", status: "REQUESTED", reason: "test", refundAmount: dbOrder!.total } });
  const cr = await completeReturn(ret.id);
  check("completeReturn succeeded", !!cr && cr.ok, JSON.stringify(cr));
  const invRestocked = await prisma.stockLevel.findFirst({ where: { id: inv.id } });
  check("Inventory restocked after return", invRestocked?.quantity === startQty, `${invRestocked?.quantity} vs ${startQty}`);
  const custFinal = await prisma.customer.findUnique({ where: { id: customer!.id } });
  check("Loyalty points reverted to baseline after return", (custFinal?.loyaltyPoints ?? 0) === startPoints, `${custFinal?.loyaltyPoints} vs ${startPoints}`);
  const tb2 = await trialBalance();
  check("Trial balance BALANCED after return", tb2.balanced, `Dr ${tb2.debit} vs Cr ${tb2.credit}`);
  const orderFinal = await prisma.order.findUnique({ where: { id: order!.id } });
  check("Order marked RETURNED + REFUNDED", orderFinal?.status === "RETURNED" && orderFinal?.paymentStatus === "REFUNDED", `status=${orderFinal?.status}, pay=${orderFinal?.paymentStatus}`);
  await recalcMembership(customer!.id);
  const custRecalc = await prisma.customer.findUnique({ where: { id: customer!.id } });
  check("recalcMembership consistent", custRecalc?.membershipLevel === tierForPoints(custRecalc?.loyaltyPoints ?? 0));
  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  return failed;
}

// ---- Extended coverage appended (POS + procurement) ----
import { posCheckout } from "../src/server/services/pos";
import { createPurchaseOrder, receivePurchaseOrder, payPurchaseOrder, autodraftPurchaseOrder, autodraftByPreferredSupplier, receivePurchaseOrderPartial, getPoReceivingState, requestConfirmPurchaseOrder, approvePurchaseOrder, rejectPurchaseOrder, updatePurchaseOrderLines, setApprovalThreshold, getApprovalThreshold, createSupplierReturn } from "../src/server/services/purchasing";
import { consumeFifo, addLayer, fifoOnHandValue } from "../src/server/services/costing";
import { getSupplierScorecards } from "../src/server/services/supplier-scorecard";
import { sendReorderDigest } from "../src/server/services/reorder-digest";

async function extended() {
  console.log("\n=== EXTENDED: POS + PROCUREMENT ===\n");
  let p = 0, f = 0;
  const c = (n: string, cond: boolean, extra?: string) => {
    if (cond) { p++; console.log(`  PASS  ${n}`); } else { f++; console.log(`  FAIL  ${n}${extra ? "  ->  " + extra : ""}`); }
  };
  const branch = await prisma.branch.findFirst({ orderBy: { id: "asc" } });
  if (!branch) { console.log("missing fixtures"); return { p, f }; }
  // Pick a stock row that belongs to THIS branch so POS/PO operations (which are
  // branch-scoped) affect exactly the row we assert on. Deterministic order so
  // the test behaves identically on PostgreSQL and SQLite.
  const sl = await prisma.stockLevel.findFirst({
    where: { quantity: { gte: 5 }, branchId: branch.id },
    include: { product: true },
    orderBy: { id: "asc" },
  });
  if (!sl) { console.log("missing fixtures"); return { p, f }; }
  const startQty = sl.quantity;

  // POS sale
  const sale = await posCheckout({
    items: [{ productId: sl.productId, quantity: 2, unitPrice: sl.product.sellingPrice, name: sl.product.name }],
    branchId: branch.id, cashier: "Test Cashier", taxRate: 17, paymentMethod: "CASH",
    amountPaid: sl.product.sellingPrice * 2 * 2,
  });
  c("posCheckout returns numeric total", typeof (sale as any).total === "number");
  const slAfterPos = await prisma.stockLevel.findFirst({ where: { id: sl.id } });
  c("POS deducted stock", slAfterPos?.quantity === startQty - 2, `${slAfterPos?.quantity} vs ${startQty - 2}`);

  // Procurement: create PO -> receive -> pay
  const supplier = await prisma.supplier.findFirst();
  const po = await createPurchaseOrder({
    supplierId: supplier!.id,
    items: [{ productId: sl.productId, quantity: 10, unitCost: sl.product.costPrice }],
  } as any);
  c("createPurchaseOrder returns numeric total", typeof (po as any).total === "number");
  const beforeReceive = (await prisma.stockLevel.findFirst({ where: { id: sl.id } }))!.quantity;
  await receivePurchaseOrder((po as any).id);
  const afterReceive = (await prisma.stockLevel.findFirst({ where: { id: sl.id } }))!.quantity;
  c("receivePurchaseOrder restocked inventory", afterReceive === beforeReceive + 10, `${afterReceive} vs ${beforeReceive + 10}`);
  await payPurchaseOrder((po as any).id);
  const poPaid = await prisma.purchaseOrder.findUnique({ where: { id: (po as any).id } });
  c("payPurchaseOrder marks PO paid", (poPaid?.amountPaid ?? 0) > 0 && typeof poPaid?.amountPaid === "number");

  // ---- PO AUTO-DRAFT (from reorder suggestions) ----
  const draft = await autodraftPurchaseOrder({ supplierId: supplier!.id, items: [{ productId: sl.productId, quantity: 8 }] });
  c("autodraft creates a DRAFT PO", draft.status === "DRAFT", draft.status);
  c("autodraft derives unit cost from the DB (ignores client)", Number(draft.items[0].unitCost) === Number(sl.product.costPrice), `${draft.items[0].unitCost} vs ${sl.product.costPrice}`);
  const draftStockBefore = (await prisma.stockLevel.findFirst({ where: { id: sl.id } }))!.quantity;
  c("draft PO does NOT touch stock until received", draftStockBefore === afterReceive, `${draftStockBefore} vs ${afterReceive}`);
  // cleanup the draft
  await prisma.purchaseOrderItem.deleteMany({ where: { poId: draft.id } });
  await prisma.purchaseOrder.delete({ where: { id: draft.id } });

  // ---- PO AUTO-GROUP BY PREFERRED SUPPLIER ----
  // Two products from two different preferred suppliers → two grouped drafts.
  const twoSuppliers = await prisma.supplier.findMany({ take: 2, orderBy: { id: "asc" } });
  if (twoSuppliers.length === 2) {
    const pA = await prisma.product.findFirst({ where: { preferredSupplierId: twoSuppliers[0].id } });
    const pB = await prisma.product.findFirst({ where: { preferredSupplierId: twoSuppliers[1].id } });
    const pNone = await prisma.product.create({ data: { name: "No-Supplier Test", slug: "no-sup-" + Date.now(), sku: "NST-" + Date.now(), barcode: "999" + Date.now(), costPrice: 1000, sellingPrice: 2000 } });
    if (pA && pB) {
      const grp = await autodraftByPreferredSupplier([
        { productId: pA.id, quantity: 3 },
        { productId: pB.id, quantity: 4 },
        { productId: pNone.id, quantity: 2 },
      ]);
      c("auto-group creates one draft per preferred supplier", grp.drafts.length === 2, `${grp.drafts.length}`);
      const supIds = grp.drafts.map((d) => d.supplierId);
      c("grouped drafts have distinct suppliers", new Set(supIds).size === supIds.length);
      c("products without a preferred supplier are reported unassigned", grp.unassigned.some((u) => u.id === pNone.id));
      for (const d of grp.drafts) { await prisma.purchaseOrderItem.deleteMany({ where: { poId: d.id } }); await prisma.purchaseOrder.delete({ where: { id: d.id } }); }
    }
    await prisma.product.delete({ where: { id: pNone.id } });
  }

  // ---- GRN / PARTIAL RECEIPTS ----
  {
    const grnStock = (await prisma.stockLevel.findFirst({ where: { id: sl.id } }))!.quantity;
    const grnPo = await createPurchaseOrder({
      supplierId: supplier!.id,
      items: [{ productId: sl.productId, quantity: 20, unitCost: sl.product.costPrice }],
    } as any);
    const poItemId = (grnPo as any).items[0].id;

    // 1st receipt: partial (short) — 8 of 20
    const r1 = await receivePurchaseOrderPartial((grnPo as any).id, [{ poItemId, quantity: 8 }], "tester");
    c("partial receipt sets PO status PARTIAL", r1.po.status === "PARTIAL", r1.po.status);
    c("partial receipt is not fullyReceived", r1.fullyReceived === false);
    const afterR1 = (await prisma.stockLevel.findFirst({ where: { id: sl.id } }))!.quantity;
    c("partial receipt added 8 to stock", afterR1 === grnStock + 8, `${afterR1} vs ${grnStock + 8}`);
    c("a GRN record was created", !!r1.grn?.grnNumber, r1.grn?.grnNumber);

    const state = await getPoReceivingState((grnPo as any).id);
    c("receiving-state reports 12 outstanding", state.lines[0].outstanding === 12, `${state.lines[0].outstanding}`);

    // 2nd receipt: over-delivery — 15 (12 outstanding + 3 extra)
    const r2 = await receivePurchaseOrderPartial((grnPo as any).id, [{ poItemId, quantity: 15 }], "tester");
    c("over-delivery completes the PO (received >= ordered)", r2.po.status === "RECEIVED", r2.po.status);
    c("over-delivery flagged fullyReceived", r2.fullyReceived === true);
    const afterR2 = (await prisma.stockLevel.findFirst({ where: { id: sl.id } }))!.quantity;
    c("over-delivery added the full 15 to stock", afterR2 === afterR1 + 15, `${afterR2} vs ${afterR1 + 15}`);
    const finalState = await getPoReceivingState((grnPo as any).id);
    c("over-received line reports over qty", finalState.lines[0].over === 3, `${finalState.lines[0].over}`);
    c("PO now has 2 GRNs", finalState.po.receipts.length === 2, `${finalState.po.receipts.length}`);

    // cleanup
    await prisma.goodsReceiptItem.deleteMany({ where: { poItemId } });
    await prisma.goodsReceipt.deleteMany({ where: { poId: (grnPo as any).id } });
    await prisma.purchaseOrderItem.deleteMany({ where: { poId: (grnPo as any).id } });
    await prisma.purchaseOrder.delete({ where: { id: (grnPo as any).id } });
  }

  // ---- SUPPLIER SCORECARD ----
  {
    const cards = await getSupplierScorecards();
    c("scorecard returns a row per supplier", cards.length > 0);
    const anyReceived = cards.find((k) => k.receivedPoCount > 0);
    c("scorecard computes a rating 0-100", cards.every((k) => k.rating >= 0 && k.rating <= 100));
    c("scorecard fill-rate is a percentage or null", cards.every((k) => k.fillRatePct == null || (k.fillRatePct >= 0 && k.fillRatePct <= 100)));
    c("at least one supplier has received POs (from seed)", !!anyReceived, `${cards.map((k) => k.receivedPoCount).join(",")}`);
  }

  // ---- REORDER DIGEST ----
  {
    const digest = await sendReorderDigest({ to: "purchasing@omniretail.pk", force: true });
    c("reorder digest sends (demo mode ok)", digest.sent === true, JSON.stringify(digest));
    c("reorder digest resolves the explicit recipient", digest.to === "purchasing@omniretail.pk", `${digest.to}`);
  }

  // ---- PO EDIT + APPROVAL WORKFLOW ----
  {
    // Use an explicit high threshold so a single-unit PO is always "below".
    const unitCost = sl.product.costPrice;
    const highThreshold = unitCost * 100 + 100000000; // well above a 1-unit PO
    await setApprovalThreshold(highThreshold);
    const t = await getApprovalThreshold();
    c("approval threshold persists", t === highThreshold, `${t}`);

    // A cheap DRAFT (1 unit) confirms straight through (below threshold).
    const cheap = await createPurchaseOrder({ supplierId: supplier!.id, items: [{ productId: sl.productId, quantity: 1, unitCost }], status: "DRAFT" } as any);
    const cheapRes = await requestConfirmPurchaseOrder(cheap.id);
    c("below-threshold PO does NOT need approval", cheapRes.needsApproval === false, JSON.stringify({ needs: cheapRes.needsApproval, total: Number(cheap.total), t }));

    // Now lower the threshold so a big DRAFT routes to PENDING_APPROVAL.
    await setApprovalThreshold(Math.max(1, Math.round(unitCost * 1.17)) + 1); // just above a 1-unit total
    const bigQty = 5;
    const big = await createPurchaseOrder({ supplierId: supplier!.id, items: [{ productId: sl.productId, quantity: bigQty, unitCost }], status: "DRAFT" } as any);
    const bigRes = await requestConfirmPurchaseOrder(big.id);
    c("above-threshold PO needs approval", bigRes.needsApproval === true, JSON.stringify({ total: Number(big.total), needs: bigRes.needsApproval }));
    const pending = await prisma.purchaseOrder.findUnique({ where: { id: big.id } });
    c("pending PO is PENDING_APPROVAL", pending?.status === "PENDING_APPROVAL", pending?.status);

    // Edit the pending PO lines → totals recompute.
    const edited = await updatePurchaseOrderLines(big.id, { items: [{ productId: sl.productId, quantity: 2, unitCost: sl.product.costPrice }] });
    c("edited PO recomputes total", Number(edited?.total) === Math.round(sl.product.costPrice * 2 * 1.17), `${Number(edited?.total)}`);

    // Reject → back to DRAFT.
    const rej = await rejectPurchaseOrder(big.id, { id: null, name: "Test Approver" }, "over budget");
    c("reject returns PO to DRAFT", rej.status === "DRAFT" && rej.approvalStatus === "REJECTED", `${rej.status}/${rej.approvalStatus}`);

    // Re-submit + approve → ORDERED.
    await requestConfirmPurchaseOrder(big.id); // small now (edited to qty 2) — may not need approval, force pending for the approve path
    const po2 = await prisma.purchaseOrder.findUnique({ where: { id: big.id } });
    if (po2?.status !== "PENDING_APPROVAL") {
      await prisma.purchaseOrder.update({ where: { id: big.id }, data: { status: "PENDING_APPROVAL", approvalStatus: "PENDING" } });
    }
    const appr = await approvePurchaseOrder(big.id, { id: null, name: "Test Approver" }, "ok");
    c("approve moves PO to ORDERED", appr.status === "ORDERED" && appr.approvalStatus === "APPROVED", `${appr.status}/${appr.approvalStatus}`);

    // cleanup
    for (const id of [cheap.id, big.id]) {
      await prisma.goodsReceiptItem.deleteMany({ where: { poItem: { poId: id } } });
      await prisma.goodsReceipt.deleteMany({ where: { poId: id } });
      await prisma.purchaseOrderItem.deleteMany({ where: { poId: id } });
      await prisma.purchaseOrder.delete({ where: { id } });
    }
  }

  // ---- LANDED COST + FIFO ----
  {
    // Fresh product to isolate FIFO math.
    const cat = await prisma.category.findFirst();
    const fifoP = await prisma.product.create({ data: { name: "FIFO Test Widget", sku: `FIFO-${Date.now()}`, slug: `fifo-${Date.now()}`, barcode: `FIFOBC-${Date.now()}`, sellingPrice: 100000, costPrice: 40000, categoryId: cat!.id, status: "ACTIVE" } });

    // Two layers: 10 @ 40,000 then 10 @ 50,000.
    await addLayer(prisma, { productId: fifoP.id, unitCost: 40000, quantity: 10, source: "OPENING" });
    await addLayer(prisma, { productId: fifoP.id, unitCost: 50000, quantity: 10, source: "OPENING" });
    const onHand = await fifoOnHandValue(fifoP.id);
    c("FIFO on-hand value = 10×40k + 10×50k", onHand.value === 900000 && onHand.quantity === 20, JSON.stringify(onHand));

    // Consume 12 → 10@40k + 2@50k = 500,000.
    const cogs = await consumeFifo(prisma, fifoP.id, 12);
    c("FIFO COGS consumes oldest first (12 units = 500,000)", cogs === 500000, `${cogs}`);
    const after = await fifoOnHandValue(fifoP.id);
    c("FIFO remaining after consume = 8 units @ 50k = 400,000", after.value === 400000 && after.quantity === 8, JSON.stringify(after));
    const prod = await prisma.product.findUnique({ where: { id: fifoP.id } });
    c("avgCost refreshed to remaining layer cost (50,000)", Number(prod?.avgCost) === 50000, `${Number(prod?.avgCost)}`);

    // Landed cost via a real receipt: PO 10 units @ 40k + 20,000 freight → landed 42k/unit.
    const lpo = await createPurchaseOrder({ supplierId: supplier!.id, items: [{ productId: fifoP.id, quantity: 10, unitCost: 40000 }], status: "ORDERED" } as any);
    const lres = await receivePurchaseOrderPartial(lpo.id, [{ poItemId: (lpo as any).items[0].id, quantity: 10 }], "tester", { freight: 20000 });
    c("landed cost receipt total includes freight+tax", Number(lres.receiptValue) === Math.round((40000 * 10 + 20000) * 1.17), `${Number(lres.receiptValue)}`);
    const grn = await prisma.goodsReceipt.findFirst({ where: { poId: lpo.id }, include: { items: true } });
    c("GRN line landedUnitCost = 42,000 (40k + 2k freight/unit)", Number(grn?.items[0].landedUnitCost) === 42000, `${Number(grn?.items[0].landedUnitCost)}`);
    const layer = await prisma.inventoryLayer.findFirst({ where: { grnId: grn?.id } });
    c("FIFO layer created at landed cost 42,000", Number(layer?.unitCost) === 42000, `${Number(layer?.unitCost)}`);

    // cleanup
    await prisma.inventoryLayer.deleteMany({ where: { productId: fifoP.id } });
    await prisma.goodsReceiptItem.deleteMany({ where: { productId: fifoP.id } });
    { const grns = await prisma.goodsReceipt.findMany({ where: { poId: lpo.id }, select: { grnNumber: true } }); await prisma.invoice.deleteMany({ where: { invoiceNumber: { in: grns.map((g) => `PINV-${g.grnNumber}`) } } }); }
    await prisma.goodsReceipt.deleteMany({ where: { poId: lpo.id } });
    await prisma.purchaseOrderItem.deleteMany({ where: { poId: lpo.id } });
    await prisma.purchaseOrder.delete({ where: { id: lpo.id } });
    await prisma.stockMovement.deleteMany({ where: { productId: fifoP.id } });
    await prisma.stockLevel.deleteMany({ where: { productId: fifoP.id } });
    await prisma.product.delete({ where: { id: fifoP.id } });
  }

  // ---- SUPPLIER RETURN / DEBIT NOTE ----
  {
    const cat = await prisma.category.findFirst();
    const rp = await prisma.product.create({ data: { name: "Return Test Item", sku: `RET-${Date.now()}`, slug: `ret-${Date.now()}`, barcode: `RETBC-${Date.now()}`, sellingPrice: 100000, costPrice: 30000, categoryId: cat!.id, status: "ACTIVE" } });
    const branch = await prisma.branch.findFirst();
    // Receive 20 units so there is stock + a FIFO layer at landed cost.
    const rpo = await createPurchaseOrder({ supplierId: supplier!.id, items: [{ productId: rp.id, quantity: 20, unitCost: 30000 }], status: "ORDERED" } as any);
    await receivePurchaseOrderPartial(rpo.id, [{ poItemId: (rpo as any).items[0].id, quantity: 20 }], "tester");
    const stockBefore = (await prisma.stockLevel.findFirst({ where: { productId: rp.id, branchId: branch!.id } }))?.quantity ?? 0;
    const supBefore = (await prisma.supplier.findUnique({ where: { id: supplier!.id } }))!.balance;

    const ret = await createSupplierReturn({ supplierId: supplier!.id, poId: rpo.id, reason: "Damaged", items: [{ productId: rp.id, quantity: 5 }] });
    c("supplier return creates a debit note (DN-)", ret.returnNumber.startsWith("DN-"), ret.returnNumber);
    c("supplier return value = 5 × 30,000", Number(ret.total) === 150000, `${Number(ret.total)}`);
    const stockAfter = (await prisma.stockLevel.findFirst({ where: { productId: rp.id, branchId: branch!.id } }))?.quantity ?? 0;
    c("supplier return reduced stock by 5", stockAfter === stockBefore - 5, `${stockAfter} vs ${stockBefore - 5}`);
    const supAfter = (await prisma.supplier.findUnique({ where: { id: supplier!.id } }))!.balance;
    c("supplier return debits (reduces) payable balance", Number(supAfter) === Number(supBefore) - 150000, `${Number(supAfter)} vs ${Number(supBefore) - 150000}`);
    const dnLedger = await prisma.supplierLedger.findFirst({ where: { supplierId: supplier!.id, description: { contains: ret.returnNumber } } });
    c("debit note posted to supplier ledger as a debit", Number(dnLedger?.debit) === 150000, `${Number(dnLedger?.debit)}`);

    // cleanup
    await prisma.supplierReturnItem.deleteMany({ where: { returnId: ret.id } });
    await prisma.supplierReturn.delete({ where: { id: ret.id } });
    await prisma.inventoryLayer.deleteMany({ where: { productId: rp.id } });
    await prisma.goodsReceiptItem.deleteMany({ where: { productId: rp.id } });
    { const grns = await prisma.goodsReceipt.findMany({ where: { poId: rpo.id }, select: { grnNumber: true } }); await prisma.invoice.deleteMany({ where: { invoiceNumber: { in: grns.map((g) => `PINV-${g.grnNumber}`) } } }); }
    await prisma.goodsReceipt.deleteMany({ where: { poId: rpo.id } });
    await prisma.purchaseOrderItem.deleteMany({ where: { poId: rpo.id } });
    await prisma.purchaseOrder.delete({ where: { id: rpo.id } });
    await prisma.stockMovement.deleteMany({ where: { productId: rp.id } });
    await prisma.stockLevel.deleteMany({ where: { productId: rp.id } });
    await prisma.product.delete({ where: { id: rp.id } });
  }

  // ---- CREDIT (buy now, pay later) ----
  const creditCustomer = await prisma.customer.create({ data: { name: "Credit Test", creditLimit: 100000, creditBalance: 60000 } });
  // Admin records a partial payment (auto-confirmed) → balance drops by exactly that amount.
  await submitCreditPayment({ customerId: creditCustomer.id, amount: 20000, method: "CASH", source: "ADMIN" });
  let cc = await prisma.customer.findUnique({ where: { id: creditCustomer.id } });
  c("admin credit payment reduces balance", Number(cc?.creditBalance) === 40000, `${cc?.creditBalance} vs 40000`);

  // Customer submits a payment (PENDING) → balance unchanged until confirmed.
  const pending = await submitCreditPayment({ customerId: creditCustomer.id, amount: 15000, method: "EASYPAISA", source: "CUSTOMER" });
  cc = await prisma.customer.findUnique({ where: { id: creditCustomer.id } });
  c("pending customer payment does NOT change balance yet", Number(cc?.creditBalance) === 40000);
  await confirmCreditPayment(pending.id);
  cc = await prisma.customer.findUnique({ where: { id: creditCustomer.id } });
  c("confirming customer payment reduces balance", Number(cc?.creditBalance) === 25000, `${cc?.creditBalance} vs 25000`);

  // Over-payment is capped at the outstanding balance (never goes negative).
  await submitCreditPayment({ customerId: creditCustomer.id, amount: 999999, method: "CASH", source: "ADMIN" });
  cc = await prisma.customer.findUnique({ where: { id: creditCustomer.id } });
  c("over-payment caps balance at zero", Number(cc?.creditBalance) === 0, `${cc?.creditBalance} vs 0`);

  // Rejecting a pending payment leaves the balance untouched.
  const toReject = await submitCreditPayment({ customerId: creditCustomer.id, amount: 5000, method: "JAZZCASH", source: "CUSTOMER" });
  // re-add some balance to make the assert meaningful
  await prisma.customer.update({ where: { id: creditCustomer.id }, data: { creditBalance: 5000 } });
  await rejectCreditPayment(toReject.id, "not received");
  cc = await prisma.customer.findUnique({ where: { id: creditCustomer.id } });
  const rejected = await prisma.creditPayment.findUnique({ where: { id: toReject.id } });
  c("rejected payment stays REJECTED and balance unchanged", rejected?.status === "REJECTED" && Number(cc?.creditBalance) === 5000, `${rejected?.status}/${cc?.creditBalance}`);

  // cleanup the throwaway customer
  await prisma.creditPayment.deleteMany({ where: { customerId: creditCustomer.id } });
  await prisma.customerLedger.deleteMany({ where: { customerId: creditCustomer.id } });
  await prisma.customer.delete({ where: { id: creditCustomer.id } });

  console.log(`\n=== EXTENDED RESULT: ${p} passed, ${f} failed ===\n`);
  return { p, f };
}
(async () => {
  const mf = await main();
  const r = await extended();
  await prisma.$disconnect();
  process.exit((mf + r.f) === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
