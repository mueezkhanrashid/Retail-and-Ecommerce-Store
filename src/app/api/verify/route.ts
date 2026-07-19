import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";

/**
 * Public invoice/bill verification (no auth).
 * Given ?inv=INV-XXXX or ?order=ORD-XXXX, confirms the document is genuine and
 * returns the full invoice so it can be downloaded. Used by the QR code on the
 * customer bill and the tax invoice.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const inv = url.searchParams.get("inv")?.trim();
    const orderNo = url.searchParams.get("order")?.trim();
    if (!inv && !orderNo) return fail("Provide an invoice or order number", 400);

    const include = {
      customer: { select: { name: true, phone: true, email: true, address: true } },
      order: {
        select: {
          orderNumber: true, status: true, paymentStatus: true, paymentMethod: true, createdAt: true,
          shippingName: true, shippingCity: true, shippingAddress: true,
          items: { select: { name: true, quantity: true, unitPrice: true, total: true } },
        },
      },
      posSale: {
        select: {
          receiptNumber: true, createdAt: true,
          items: { select: { name: true, quantity: true, unitPrice: true, total: true } },
        },
      },
    } as const;

    let invoice = null as any;
    if (inv) {
      invoice = await prisma.invoice.findUnique({ where: { invoiceNumber: inv }, include });
    }
    if (!invoice && orderNo) {
      // Look up by order number → its invoice.
      const order = await prisma.order.findFirst({ where: { orderNumber: orderNo }, select: { id: true } });
      if (order) invoice = await prisma.invoice.findFirst({ where: { orderId: order.id }, include });
    }

    if (!invoice) {
      return ok({ verified: false, message: "No matching invoice found. This document could not be verified." });
    }

    const items = invoice.order?.items ?? invoice.posSale?.items ?? [];
    return ok({
      verified: true,
      message: "This is a genuine OmniRetail invoice.",
      invoice: {
        invoiceNumber: invoice.invoiceNumber,
        type: invoice.type,
        status: invoice.status,
        createdAt: invoice.createdAt,
        subtotal: invoice.subtotal,
        discount: invoice.discount,
        tax: invoice.tax,
        total: invoice.total,
        customer: invoice.customer,
        orderNumber: invoice.order?.orderNumber ?? invoice.posSale?.receiptNumber ?? null,
        paymentMethod: invoice.order?.paymentMethod ?? null,
        items,
      },
    });
  } catch (e) { return handleError(e); }
}
