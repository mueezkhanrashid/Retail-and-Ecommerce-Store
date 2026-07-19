"use client";

import { formatMoney, formatDate } from "./utils";

/** Public base URL used inside QR verification links. */
const SITE_URL =
  (typeof window !== "undefined" && window.location?.origin) ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://www.omniretail.pk";

/** Generate a QR code as a PNG data-URI. `qrcode` is lazy-loaded so it never
 *  bloats the main bundle and only loads when a document is actually printed. */
async function qrDataUrl(text: string): Promise<string> {
  try {
    const { default: QRCode } = await import("qrcode");
    return await QRCode.toDataURL(text, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 220,
      color: { dark: "#0f172a", light: "#ffffff" },
    });
  } catch {
    return "";
  }
}

/**
 * Professional, self-contained print/PDF documents.
 *
 * We render a fully inline-styled HTML document into a hidden iframe and call
 * print() — the browser's "Save as PDF" produces a crisp, vector, selectable PDF
 * with zero external dependencies (no jsPDF/pdfmake binary). All styling is
 * inline so it works even where external CSS/fonts are blocked.
 */

const BRAND = {
  name: "OmniRetail Pakistan",
  tagline: "Omnichannel Retail · POS · E-commerce",
  address: "Liberty Market, Gulberg III, Lahore, Pakistan",
  email: "hello@omniretail.pk",
  phone: "+92 42 111 222 333",
  web: "www.omniretail.pk",
  primary: "#059669",
  primaryDark: "#047857",
  accent: "#14B8A6",
  ink: "#0f172a",
  muted: "#64748b",
  line: "#e2e8f0",
  soft: "#f8fafc",
};

/** Inline SVG logo mark (bag + spark) as a data-safe string. */
function logoMark(size = 34) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="48" height="48" rx="12" fill="url(#g)"/>
    <path d="M16 18h16l-1.4 14.5a3 3 0 0 1-3 2.7H20.4a3 3 0 0 1-3-2.7L16 18Z" fill="#fff" opacity="0.95"/>
    <path d="M19.5 18a4.5 4.5 0 0 1 9 0" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <defs><linearGradient id="g" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
      <stop stop-color="${BRAND.primary}"/><stop offset="1" stop-color="${BRAND.accent}"/></linearGradient></defs>
  </svg>`;
}

/**
 * Base document chrome — CLASSIC PROFESSIONAL style.
 * Formal, corporate, mostly monochrome (deep navy ink on white) with fine ruled
 * lines, a restrained navy title bar, a subtle watermark, and a signature block.
 * Deliberately understated — no gradients — for a credible business document.
 */
function docShell(title: string, body: { __header?: string; __body: string }, opts?: { accent?: string; watermark?: string }) {
  const accent = opts?.accent || BRAND.ink;
  const watermark = opts?.watermark || "";
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:#e9edf2}
    body{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:${BRAND.ink};-webkit-font-smoothing:antialiased}
    .page{position:relative;max-width:820px;margin:24px auto;background:#fff;overflow:hidden;
      border:1px solid ${BRAND.line};box-shadow:0 18px 50px -26px rgba(15,23,42,.4)}
    /* thin top rule in navy for a formal letterhead feel */
    .topbar{height:6px;background:${BRAND.ink}}
    /* faint diagonal watermark */
    .watermark{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0}
    .watermark span{font-size:120px;font-weight:800;letter-spacing:.08em;color:${BRAND.ink};opacity:.035;transform:rotate(-24deg);white-space:nowrap;text-transform:uppercase}
    .band{padding:28px 44px 22px;position:relative;z-index:1;border-bottom:2px solid ${BRAND.ink}}
    .brandrow{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
    .brand{display:flex;align-items:center;gap:13px}
    .brand h1{font-size:21px;font-weight:800;letter-spacing:-.01em;color:${BRAND.ink}}
    .brand .tag{font-size:10.5px;color:${BRAND.muted};font-weight:500;margin-top:2px;letter-spacing:.02em}
    .brand .addr{font-size:10.5px;color:${BRAND.muted};margin-top:5px;line-height:1.5}
    .doctype{text-align:right}
    .doctype .pill{display:inline-block;color:${BRAND.ink};padding:0 0 6px;font-size:19px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;border-bottom:2px solid ${BRAND.ink}}
    .doctype .num{margin-top:10px;font-size:13px;font-weight:700;color:${BRAND.ink}}
    .doctype .num small{color:${BRAND.muted};font-weight:600}
    .doctype .date{font-size:11px;color:${BRAND.muted};margin-top:2px}
    .content{position:relative;z-index:1;padding:26px 44px 12px}
    .meta{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;margin-bottom:22px}
    .meta .box{flex:1;min-width:220px;border:1px solid ${BRAND.line};padding:12px 14px}
    .meta .box.right{text-align:right}
    .label{font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:${BRAND.muted};font-weight:700;margin-bottom:6px}
    .val{font-size:12.5px;line-height:1.55;color:${BRAND.ink}}
    .val strong{font-weight:700}
    table{width:100%;border-collapse:collapse;margin-top:4px;border:1px solid ${BRAND.ink}}
    thead th{background:${BRAND.ink};color:#fff;font-size:10px;letter-spacing:.07em;text-transform:uppercase;
      text-align:left;padding:10px 14px;font-weight:700}
    tbody td{padding:11px 14px;font-size:12.5px;border-bottom:1px solid ${BRAND.line};vertical-align:top}
    tbody tr:last-child td{border-bottom:none}
    .r{text-align:right} .c{text-align:center}
    .itemname{font-weight:600}
    .totals{margin-top:16px;margin-left:auto;width:310px;border:1px solid ${BRAND.line}}
    .totals .row{display:flex;justify-content:space-between;padding:8px 14px;font-size:12.5px;color:${BRAND.muted};border-bottom:1px solid ${BRAND.line}}
    .totals .row span:last-child{color:${BRAND.ink};font-weight:600;font-variant-numeric:tabular-nums}
    .totals .grand{border-bottom:none;background:${BRAND.ink};color:#fff;font-size:15px;font-weight:800;padding:12px 14px}
    .totals .grand span{color:#fff!important}
    .chip{display:inline-block;padding:3px 12px;border:1px solid;border-radius:3px;font-size:10.5px;font-weight:700;letter-spacing:.04em}
    .chip.paid{border-color:#16a34a;color:#16a34a} .chip.unpaid{border-color:#b45309;color:#b45309}
    .signrow{display:flex;justify-content:space-between;gap:40px;margin-top:38px}
    .signrow .sig{flex:1;text-align:center}
    .signrow .line{border-top:1px solid ${BRAND.ink};margin-top:34px;padding-top:6px;font-size:10.5px;color:${BRAND.muted};letter-spacing:.04em}
    .note{margin-top:22px;padding:13px 16px;border-left:3px solid ${BRAND.ink};background:${BRAND.soft};
      font-size:11.5px;color:${BRAND.muted};line-height:1.6}
    .footer{position:relative;z-index:1;margin-top:20px;padding:16px 44px;border-top:2px solid ${BRAND.ink};
      display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:${BRAND.muted};gap:16px;flex-wrap:wrap}
    .footer .thanks{font-weight:700;color:${BRAND.ink};letter-spacing:.03em}
    @media print{
      html,body{background:#fff}
      .page{margin:0;box-shadow:none;border:none;max-width:100%}
      @page{margin:12mm}
    }
  </style></head><body><div class="page">
  ${watermark ? `<div class="watermark"><span>${escapeHtml(watermark)}</span></div>` : ""}
  <div class="topbar"></div>
  <div class="band"><div class="brandrow">
    <div class="brand">${logoMark(40)}<div><h1>${BRAND.name}</h1><div class="tag">${BRAND.tagline}</div><div class="addr">${BRAND.address}<br/>${BRAND.phone} · ${BRAND.email}</div></div></div>
    ${body.__header || ""}
  </div></div>
  <div class="content">${body.__body || ""}</div>
  <div class="footer">
    <span class="thanks">Thank you for choosing ${BRAND.name}.</span>
    <span>${BRAND.web} · Registered in Pakistan</span>
  </div>
  </div>
  <script>window.onload=function(){setTimeout(function(){window.focus();window.print();},80);}</script>
  </body></html>`;
}

/** Print via a hidden iframe (keeps the current tab; reliable Save-as-PDF). */
function printHtml(html: string) {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) { window.open("")?.document.write(html); return; }
  doc.open(); doc.write(html); doc.close();
  // Clean up after printing.
  const cw = iframe.contentWindow!;
  cw.onafterprint = () => setTimeout(() => iframe.remove(), 300);
  setTimeout(() => { try { iframe.remove(); } catch {} }, 60000);
}

function itemRows(items: any[]) {
  if (!items?.length) return `<tr><td colspan="4" style="color:${BRAND.muted}">Line items not available.</td></tr>`;
  return items.map((i, n) => `<tr>
    <td><span style="color:${BRAND.muted};font-size:11px">${n + 1}.</span> <span class="itemname">${escapeHtml(i.name)}</span></td>
    <td class="c">${i.quantity}</td>
    <td class="r">${formatMoney(i.unitPrice)}</td>
    <td class="r">${formatMoney(i.total ?? i.unitPrice * i.quantity)}</td>
  </tr>`).join("");
}

/** Line rows with a dedicated leading "#" column (formal invoice layout). */
function itemRowsNumbered(items: any[]) {
  if (!items?.length) return `<tr><td colspan="5" style="color:${BRAND.muted}">Line items not available.</td></tr>`;
  return items.map((i, n) => `<tr>
    <td class="c" style="color:${BRAND.muted}">${n + 1}</td>
    <td><span class="itemname">${escapeHtml(i.name)}</span></td>
    <td class="c">${i.quantity}</td>
    <td class="r">${formatMoney(i.unitPrice)}</td>
    <td class="r">${formatMoney(i.total ?? i.unitPrice * i.quantity)}</td>
  </tr>`).join("");
}

function escapeHtml(s: any) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

/* ============================================================
   1) INVOICE (admin) — polished tax invoice
   ============================================================ */
export async function downloadInvoicePDF(invoice: any) {
  const items = invoice.order?.items ?? invoice.posSale?.items ?? invoice.items ?? [];
  const paid = (invoice.status || "").toUpperCase() === "PAID";
  // QR encodes a verification URL so anyone can confirm the invoice is genuine.
  const verifyUrl = `${SITE_URL}/verify?inv=${encodeURIComponent(invoice.invoiceNumber || "")}`;
  const qr = await qrDataUrl(verifyUrl);
  const header = `<div class="doctype">
    <span class="pill">Tax Invoice</span>
    <div class="num">No. <small>&nbsp;</small>${escapeHtml(invoice.invoiceNumber)}</div>
    <div class="date">Date: ${formatDate(invoice.createdAt)}</div>
    <div class="date" style="margin-top:6px"><span class="chip ${paid ? "paid" : "unpaid"}">${paid ? "PAID" : (invoice.status || "ISSUED")}</span></div>
  </div>`;
  const body = `
    <div class="meta">
      <div class="box"><div class="label">Invoice To</div>
        <div class="val"><strong>${escapeHtml(invoice.customer?.name ?? "Walk-in Customer")}</strong>
        ${invoice.customer?.phone ? `<br/>${escapeHtml(invoice.customer.phone)}` : ""}
        ${invoice.customer?.email ? `<br/>${escapeHtml(invoice.customer.email)}` : ""}
        ${invoice.customer?.address ? `<br/>${escapeHtml(invoice.customer.address)}` : ""}</div>
      </div>
      <div class="box right"><div class="label">From</div>
        <div class="val"><strong>${BRAND.name}</strong><br/>${BRAND.address}<br/>${BRAND.phone}<br/>${BRAND.email}</div>
      </div>
    </div>
    <table><thead><tr><th style="width:44px">#</th><th>Description</th><th class="c">Qty</th><th class="r">Unit Price</th><th class="r">Amount</th></tr></thead>
      <tbody>${itemRowsNumbered(items)}</tbody></table>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-top:14px;flex-wrap:wrap">
      ${qr ? `<div style="text-align:center">
        <img src="${qr}" alt="Verify invoice QR" style="width:96px;height:96px;border:1px solid ${BRAND.line};padding:5px;background:#fff"/>
        <div style="font-size:9.5px;color:${BRAND.muted};margin-top:5px;max-width:120px;line-height:1.4">Scan to verify authenticity</div>
      </div>` : "<div></div>"}
      <div class="totals" style="margin-top:0">
        <div class="row"><span>Subtotal</span><span>${formatMoney(invoice.subtotal ?? 0)}</span></div>
        ${invoice.discount ? `<div class="row"><span>Discount</span><span>- ${formatMoney(invoice.discount)}</span></div>` : ""}
        <div class="row"><span>Tax (GST)</span><span>${formatMoney(invoice.tax ?? 0)}</span></div>
        <div class="row grand"><span>Total Due</span><span>${formatMoney(invoice.total ?? 0)}</span></div>
      </div>
    </div>
    <div class="signrow">
      <div class="sig"><div class="line">Customer Signature</div></div>
      <div class="sig"><div class="line">For ${escapeHtml(BRAND.name)} (Authorised Signatory)</div></div>
    </div>
    <div class="note">This is a computer-generated tax invoice. Verify its authenticity by scanning the QR code or visiting ${BRAND.web}/verify. For queries, contact ${BRAND.email}.</div>
  `;
  printHtml(docShell(String(invoice.invoiceNumber || "Invoice"), { __header: header, __body: body }, { watermark: paid ? "PAID" : "INVOICE" }));
}

/* ============================================================
   2) CUSTOMER E-SLIP — beautiful order receipt with tracking
   ============================================================ */
export function downloadOrderESlip(order: any, extra?: { estimatedDelivery?: string }) {
  const items = order.items ?? [];
  const paid = (order.paymentStatus || "").toUpperCase() === "PAID";
  const header = `<div class="doctype">
    <span class="pill">Order E-Slip</span>
    <div class="num">${escapeHtml(order.orderNumber)}</div>
    <div class="date">${formatDate(order.createdAt || new Date())}</div>
  </div>`;

  const tracking = order.trackingCode || "—";
  // Simple, dependency-free "barcode" strip built from the tracking code chars.
  const bars = String(tracking).split("").map((ch) => {
    const w = 1 + (ch.charCodeAt(0) % 4);
    return `<span style="display:inline-block;width:${w}px;height:38px;background:${BRAND.ink};margin-right:2px"></span>`;
  }).join("");

  const body = `
    <div style="border:1px solid ${BRAND.ink};padding:18px 22px;margin-bottom:22px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap">
      <div>
        <div class="label">Order Confirmed</div>
        <div style="font-size:17px;font-weight:800;margin-top:2px">Thank you, ${escapeHtml(order.shippingName || order.customer?.name || "Customer")}.</div>
        <div style="font-size:12px;color:${BRAND.muted};margin-top:4px">Your order has been received and is being prepared.</div>
      </div>
      <div style="text-align:center">
        <div class="label">Tracking Code</div>
        <div style="font-size:18px;font-weight:800;letter-spacing:.06em;color:${BRAND.ink}">${escapeHtml(tracking)}</div>
        <div style="margin-top:8px;white-space:nowrap">${bars}</div>
      </div>
    </div>

    <div class="meta">
      <div class="box"><div class="label">Deliver To</div>
        <div class="val"><strong>${escapeHtml(order.shippingName || order.customer?.name || "—")}</strong>
        ${order.shippingPhone ? `<br/>${escapeHtml(order.shippingPhone)}` : ""}
        ${order.shippingAddress ? `<br/>${escapeHtml(order.shippingAddress)}` : ""}
        ${order.shippingCity ? `<br/>${escapeHtml(order.shippingCity)}` : ""}</div>
      </div>
      <div class="box"><div class="label">Order Details</div>
        <div class="val">
          Status: <strong>${escapeHtml(order.status || "PENDING")}</strong><br/>
          Payment: <strong>${escapeHtml(order.paymentMethod || "—")}</strong> <span class="chip ${paid ? "paid" : "unpaid"}" style="margin-left:4px">${paid ? "PAID" : "PAY ON DELIVERY"}</span><br/>
          ${extra?.estimatedDelivery ? `Est. delivery: <strong>${escapeHtml(extra.estimatedDelivery)}</strong>` : ""}
        </div>
      </div>
    </div>

    <table><thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead>
      <tbody>${itemRows(items)}</tbody></table>

    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${formatMoney(order.subtotal ?? 0)}</span></div>
      ${order.discount ? `<div class="row"><span>Discount</span><span>- ${formatMoney(order.discount)}</span></div>` : ""}
      <div class="row"><span>Tax</span><span>${formatMoney(order.tax ?? 0)}</span></div>
      <div class="row"><span>Shipping</span><span>${order.shipping ? formatMoney(order.shipping) : "FREE"}</span></div>
      <div class="row grand"><span>Total</span><span>${formatMoney(order.total ?? 0)}</span></div>
    </div>

    ${order.isGift && order.giftMessage ? `<div class="note" style="border-left-color:${BRAND.ink}"><strong>🎁 Gift message:</strong> ${escapeHtml(order.giftMessage)}</div>` : ""}
    ${order.deliveryInstructions ? `<div class="note"><strong>Delivery instructions:</strong> ${escapeHtml(order.deliveryInstructions)}</div>` : ""}

    <div class="note">
      <strong>Track your order anytime:</strong> visit ${BRAND.web}/track and enter your tracking code
      <strong>${escapeHtml(tracking)}</strong> or your order number <strong>${escapeHtml(order.orderNumber)}</strong>.
      Need help? Email ${BRAND.email} or call ${BRAND.phone}.
    </div>
  `;
  printHtml(docShell(`E-Slip ${order.orderNumber}`, { __header: header, __body: body }, { accent: BRAND.ink, watermark: "E-SLIP" }));
}

/* ============================================================
   2b) CUSTOMER BILL / RECEIPT — mart-style, with a QR to fetch the invoice
   ============================================================ */
/**
 * A professional store-style receipt/bill (like you get at a supermarket).
 * Narrow 80mm-thermal aesthetic, centered header, dashed dividers, itemized
 * lines, totals, and a QR code at the bottom that opens the verification page
 * where the customer can download the official tax invoice.
 */
export async function downloadBill(order: any, extra?: { estimatedDelivery?: string }) {
  const items = order.items ?? [];
  const paid = (order.paymentStatus || "").toUpperCase() === "PAID";
  const orderNo = order.orderNumber || "";
  const invoiceNo = order.invoiceNumber || `INV-${orderNo}`;
  // QR opens the verification/download page: scan → verify → download invoice.
  const qrTarget = `${SITE_URL}/verify?order=${encodeURIComponent(orderNo)}`;
  const qr = await qrDataUrl(qrTarget);
  const now = order.createdAt ? new Date(order.createdAt) : new Date();

  const lineItems = items.length
    ? items.map((i: any) => {
        const qty = i.quantity ?? 1;
        const unit = i.unitPrice ?? 0;
        const total = i.total ?? unit * qty;
        return `<tr>
          <td style="padding:5px 0;vertical-align:top">
            <div style="font-weight:600">${escapeHtml(i.name)}</div>
            <div style="color:#64748b;font-size:11px">${qty} × ${formatMoney(unit)}</div>
          </td>
          <td style="padding:5px 0;text-align:right;vertical-align:top;font-variant-numeric:tabular-nums;white-space:nowrap">${formatMoney(total)}</td>
        </tr>`;
      }).join("")
    : `<tr><td style="color:#64748b;padding:6px 0">No items.</td><td></td></tr>`;

  const qtyTotal = items.reduce((s: number, i: any) => s + (i.quantity ?? 1), 0);

  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Bill ${escapeHtml(orderNo)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:#eef1f6}
    body{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;padding:24px}
    .receipt{max-width:420px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;
      box-shadow:0 20px 60px -24px rgba(15,23,42,.35);position:relative}
    /* zig-zag top + bottom edge like a torn receipt */
    .zig{height:12px;background:
      linear-gradient(135deg,#fff 33.33%,transparent 33.33%) -10px 0/20px 20px,
      linear-gradient(-135deg,#fff 33.33%,transparent 33.33%) -10px 0/20px 20px;background-color:#eef1f6}
    .zig.bottom{transform:rotate(180deg)}
    .body{padding:6px 28px 24px}
    .center{text-align:center}
    .store{font-size:22px;font-weight:800;letter-spacing:-.02em;margin-top:6px}
    .tag{font-size:11px;color:#64748b;margin-top:2px}
    .addr{font-size:11px;color:#64748b;margin-top:8px;line-height:1.5}
    .dash{border:0;border-top:1.5px dashed #cbd5e1;margin:16px 0}
    .rowline{display:flex;justify-content:space-between;font-size:12px;color:#475569;margin:3px 0}
    .rowline b{color:#0f172a;font-weight:600}
    table{width:100%;border-collapse:collapse}
    .th{display:flex;justify-content:space-between;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8;font-weight:700;padding-bottom:4px}
    .tot{display:flex;justify-content:space-between;font-size:12.5px;color:#475569;margin:4px 0}
    .tot b{color:#0f172a}
    .grand{display:flex;justify-content:space-between;font-size:18px;font-weight:800;color:#0f172a;margin-top:8px;padding-top:10px;border-top:2px solid #0f172a}
    .paidchip{display:inline-block;padding:4px 14px;border-radius:999px;font-size:11px;font-weight:700;margin-top:6px}
    .paid{background:#dcfce7;color:#16a34a}.unpaid{background:#fef3c7;color:#b45309}
    .qrbox{margin-top:18px;text-align:center}
    .qrbox img{width:150px;height:150px}
    .qrcap{font-size:12px;color:#475569;margin-top:8px;line-height:1.5;font-weight:600}
    .qrsub{font-size:11px;color:#94a3b8;margin-top:2px}
    .thanks{text-align:center;font-size:13px;font-weight:700;margin-top:18px}
    .barcode{margin-top:14px;text-align:center;letter-spacing:1px}
    .footnote{text-align:center;font-size:10px;color:#94a3b8;margin-top:10px;line-height:1.5}
    @media print{ html,body{background:#fff;padding:0} .receipt{box-shadow:none;border-radius:0;max-width:100%} @page{margin:8mm} }
  </style></head><body>
  <div class="receipt">
    <div class="zig"></div>
    <div class="body">
      <div class="center">
        ${logoMark(46)}
        <div class="store">${BRAND.name}</div>
        <div class="tag">${BRAND.tagline}</div>
        <div class="addr">${BRAND.address}<br/>${BRAND.phone} · ${BRAND.web}</div>
      </div>
      <hr class="dash"/>
      <div class="rowline"><span>Receipt / Bill</span><b>${escapeHtml(orderNo)}</b></div>
      <div class="rowline"><span>Date</span><b>${formatDate(now, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</b></div>
      <div class="rowline"><span>Customer</span><b>${escapeHtml(order.shippingName || order.customer?.name || "Walk-in")}</b></div>
      ${order.shippingCity ? `<div class="rowline"><span>City</span><b>${escapeHtml(order.shippingCity)}</b></div>` : ""}
      <div class="rowline"><span>Payment</span><b>${escapeHtml(order.paymentMethod || "COD")}</b></div>
      <hr class="dash"/>
      <div class="th"><span>Item</span><span>Amount</span></div>
      <table><tbody>${lineItems}</tbody></table>
      <hr class="dash"/>
      <div class="tot"><span>Items</span><b>${qtyTotal}</b></div>
      <div class="tot"><span>Subtotal</span><b>${formatMoney(order.subtotal ?? 0)}</b></div>
      ${order.discount ? `<div class="tot"><span>Discount</span><b>- ${formatMoney(order.discount)}</b></div>` : ""}
      <div class="tot"><span>Tax (GST)</span><b>${formatMoney(order.tax ?? 0)}</b></div>
      <div class="tot"><span>Shipping</span><b>${order.shipping ? formatMoney(order.shipping) : "FREE"}</b></div>
      <div class="grand"><span>TOTAL</span><span>${formatMoney(order.total ?? 0)}</span></div>
      <div class="center"><span class="paidchip ${paid ? "paid" : "unpaid"}">${paid ? "PAID" : "PAY ON DELIVERY"}</span></div>

      <div class="qrbox">
        ${qr ? `<img src="${qr}" alt="Scan to verify & download invoice"/>` : ""}
        <div class="qrcap">📄 Scan to verify &amp; download your official invoice</div>
        <div class="qrsub">Invoice ${escapeHtml(invoiceNo)} · verify at ${BRAND.web}/verify</div>
      </div>

      <hr class="dash"/>
      <div class="thanks">Thank you for shopping with us! 🛍️</div>
      <div class="footnote">This is your purchase bill. For a formal GST tax invoice, scan the QR above.<br/>Returns accepted within 7 days with this bill.</div>
    </div>
    <div class="zig bottom"></div>
  </div>
  <script>window.onload=function(){setTimeout(function(){window.focus();window.print();},80);}</script>
  </body></html>`;
  printHtml(html);
}

/* ============================================================
   2b) POS THERMAL RECEIPT — 80mm, cashier-grade, print-ready
   Industry-style point-of-sale receipt: monospace numerics, crisp
   dashed dividers, per-line qty×price, subtotal/discount/tax, TIP-less
   totals, tendered/change, payment method, cashier + date-time, a QR to
   verify, and a footer. Auto-opens the print dialog sized for an 80mm roll.
   ============================================================ */
export async function downloadPOSReceipt(sale: any) {
  const items = sale.items ?? [];
  const now = sale.createdAt ? new Date(sale.createdAt) : new Date();
  const receiptNo = sale.receiptNumber || sale.orderNumber || "—";
  const qr = await qrDataUrl(`${SITE_URL}/verify?receipt=${encodeURIComponent(receiptNo)}`);

  const rows = items.length
    ? items.map((i: any) => {
        const qty = i.quantity ?? 1;
        const unit = i.unitPrice ?? 0;
        const total = i.total ?? unit * qty;
        return `<tr>
          <td class="qty">${qty}</td>
          <td class="nm">${escapeHtml(i.name)}<div class="unit">@ ${formatMoney(unit)}</div></td>
          <td class="amt">${formatMoney(total)}</td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="3" class="nm" style="color:#94a3b8">No items.</td></tr>`;

  const qtyTotal = items.reduce((s: number, i: any) => s + (i.quantity ?? 1), 0);
  const change = sale.changeDue ?? 0;
  const tendered = sale.amountPaid ?? sale.total ?? 0;

  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Receipt ${escapeHtml(receiptNo)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:#e5e7eb}
    body{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;padding:20px}
    .r{width:302px;max-width:100%;margin:0 auto;background:#fff;padding:20px 18px 16px;box-shadow:0 16px 44px -20px rgba(15,23,42,.4)}
    .c{text-align:center}
    .logo{width:44px;height:44px;margin:0 auto 6px;display:block}
    .store{font-family:'Manrope',sans-serif;font-size:18px;font-weight:800;letter-spacing:-.01em}
    .tag{font-size:10px;color:#64748b;margin-top:2px}
    .addr{font-size:10px;color:#64748b;margin-top:6px;line-height:1.5}
    .dash{border:0;border-top:1.5px dashed #cbd5e1;margin:12px 0}
    .meta{font-size:11px;color:#475569;display:flex;justify-content:space-between;margin:2px 0}
    .meta b{color:#0f172a;font-weight:600}
    table{width:100%;border-collapse:collapse}
    thead th{font-size:9px;letter-spacing:.09em;text-transform:uppercase;color:#94a3b8;font-weight:700;text-align:left;padding-bottom:5px;border-bottom:1px solid #e2e8f0}
    thead .amt,tbody .amt{text-align:right}
    thead .qty,tbody .qty{width:26px}
    tbody td{padding:6px 0;font-size:12px;vertical-align:top;border-bottom:1px dotted #eef2f7}
    tbody .qty{font-weight:700;color:#059669}
    tbody .nm{padding-left:6px;font-weight:600;line-height:1.3}
    tbody .unit{font-size:10px;color:#94a3b8;font-weight:400;margin-top:1px}
    tbody .amt{font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:600}
    .tot{display:flex;justify-content:space-between;font-size:12px;color:#475569;margin:4px 0}
    .tot b{color:#0f172a;font-variant-numeric:tabular-nums}
    .grand{display:flex;justify-content:space-between;align-items:center;font-family:'Manrope',sans-serif;font-size:19px;font-weight:800;color:#0f172a;margin-top:8px;padding:10px 0;border-top:2px solid #0f172a;border-bottom:2px solid #0f172a}
    .grand .g{font-variant-numeric:tabular-nums}
    .pay{background:#f1f5f9;border-radius:8px;padding:8px 10px;margin-top:10px}
    .pay .tot{margin:2px 0}
    .chip{display:inline-block;background:#dcfce7;color:#16a34a;font-size:10px;font-weight:700;padding:3px 12px;border-radius:999px;margin-top:8px}
    .qr{margin-top:14px;text-align:center}
    .qr img{width:104px;height:104px}
    .qr .cap{font-size:10px;color:#94a3b8;margin-top:4px}
    .thanks{font-family:'Manrope',sans-serif;text-align:center;font-size:13px;font-weight:700;margin-top:14px}
    .foot{text-align:center;font-size:9px;color:#94a3b8;margin-top:6px;line-height:1.6}
    @media print{ html,body{background:#fff;padding:0} .r{box-shadow:none;width:80mm;padding:4mm} @page{size:80mm auto;margin:0} }
  </style></head><body>
  <div class="r">
    <div class="c">
      ${logoMark(44)}
      <div class="store">${BRAND.name}</div>
      <div class="tag">${BRAND.tagline}</div>
      <div class="addr">${BRAND.address}<br/>${BRAND.phone}</div>
    </div>
    <hr class="dash"/>
    <div class="meta"><span>Receipt #</span><b>${escapeHtml(receiptNo)}</b></div>
    <div class="meta"><span>Date</span><b>${formatDate(now, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</b></div>
    <div class="meta"><span>Cashier</span><b>${escapeHtml(sale.cashier || sale.cashierName || "POS Terminal")}</b></div>
    <div class="meta"><span>Customer</span><b>${escapeHtml(sale.customer?.name || sale.customerName || "Walk-in")}</b></div>
    <hr class="dash"/>
    <table>
      <thead><tr><th class="qty">Qty</th><th>Item</th><th class="amt">Amount</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="height:8px"></div>
    <div class="tot"><span>Items (${qtyTotal})</span><b>${formatMoney(sale.subtotal ?? 0)}</b></div>
    ${sale.discount ? `<div class="tot"><span>Discount</span><b>- ${formatMoney(sale.discount)}</b></div>` : ""}
    <div class="tot"><span>Tax (GST)</span><b>${formatMoney(sale.tax ?? 0)}</b></div>
    <div class="grand"><span>TOTAL</span><span class="g">${formatMoney(sale.total ?? 0)}</span></div>
    <div class="pay">
      <div class="tot"><span>Paid (${escapeHtml(sale.paymentMethod || "CASH")})</span><b>${formatMoney(tendered)}</b></div>
      <div class="tot"><span>Change</span><b>${formatMoney(change)}</b></div>
    </div>
    <div class="c"><span class="chip">PAID</span></div>
    <div class="qr">
      ${qr ? `<img src="${qr}" alt="Verify"/>` : ""}
      <div class="cap">Scan to verify this receipt</div>
    </div>
    <hr class="dash"/>
    <div class="thanks">Thank you! 🛍️</div>
    <div class="foot">Exchange/return within 7 days with this receipt.<br/>${BRAND.web}</div>
  </div>
  <script>window.onload=function(){setTimeout(function(){window.focus();window.print();},80);}</script>
  </body></html>`;
  printHtml(html);
}

/* ============================================================
   3) GENERIC REPORT — branded table export (sales, inventory, etc.)
   ============================================================ */
export interface ReportColumn { header: string; align?: "left" | "right" | "center"; }
export function downloadReportPDF(opts: {
  title: string;
  subtitle?: string;
  columns: ReportColumn[];
  rows: (string | number)[][];
  summary?: { label: string; value: string }[];
  meta?: { label: string; value: string }[];
}) {
  const header = `<div class="doctype">
    <span class="pill">Report</span>
    <div class="num">${escapeHtml(opts.title)}</div>
    <div class="date">${formatDate(new Date())}</div>
  </div>`;
  const thead = opts.columns.map((c) => `<th class="${c.align === "right" ? "r" : c.align === "center" ? "c" : ""}">${escapeHtml(c.header)}</th>`).join("");
  const tbody = opts.rows.length
    ? opts.rows.map((row) => `<tr>${row.map((cell, i) => {
        const a = opts.columns[i]?.align;
        return `<td class="${a === "right" ? "r" : a === "center" ? "c" : ""}">${escapeHtml(cell)}</td>`;
      }).join("")}</tr>`).join("")
    : `<tr><td colspan="${opts.columns.length}" style="color:${BRAND.muted}">No data.</td></tr>`;

  const metaBlock = opts.meta?.length
    ? `<div class="meta">${opts.meta.map((m) => `<div class="box"><div class="label">${escapeHtml(m.label)}</div><div class="val"><strong>${escapeHtml(m.value)}</strong></div></div>`).join("")}</div>`
    : "";
  const summaryBlock = opts.summary?.length
    ? `<div class="totals">${opts.summary.map((s, i) => `<div class="row ${i === opts.summary!.length - 1 ? "grand" : ""}"><span>${escapeHtml(s.label)}</span><span>${escapeHtml(s.value)}</span></div>`).join("")}</div>`
    : "";

  const body = `
    ${opts.subtitle ? `<p style="color:${BRAND.muted};font-size:13px;margin-bottom:18px">${escapeHtml(opts.subtitle)}</p>` : ""}
    ${metaBlock}
    <table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>
    ${summaryBlock}
    <div class="note">Generated by ${BRAND.name} · ${formatDate(new Date(), { hour: "2-digit", minute: "2-digit" })}. Figures in PKR.</div>
  `;
  printHtml(docShell(opts.title, { __header: header, __body: body }));
}
