import nodemailer from "nodemailer";

/**
 * Email service with graceful fallback.
 * If SMTP env vars are set, sends a real email; otherwise logs the message
 * (so the project always works in demo mode without credentials).
 *
 * Env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 */
function isConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transporter: nodemailer.Transporter | null = null;
function getTransport() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

export interface MailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail({ to, subject, html, text }: MailInput) {
  const from = process.env.SMTP_FROM || "OmniRetail <no-reply@omniretail.pk>";
  if (!isConfigured()) {
    console.log(`[email:demo] To: ${to} | Subject: ${subject}\n${text || html.replace(/<[^>]+>/g, "")}`);
    return { ok: false, demo: true };
  }
  try {
    const info = await getTransport().sendMail({ from, to, subject, html, text });
    return { ok: true, messageId: info.messageId };
  } catch (e) {
    console.error("[email] send failed:", e);
    return { ok: false, error: String(e).slice(0, 200) };
  }
}

/** Branded HTML wrapper for transactional emails. */
export function emailLayout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#0b0e1a;font-family:Inter,system-ui,sans-serif;padding:32px;color:#0b0e1a">
    <div style="max-width:560px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #eee">
      <div style="background:linear-gradient(135deg,#059669,#14B8A6);padding:24px 28px;color:#fff">
        <h1 style="margin:0;font-size:20px">OmniRetail</h1>
      </div>
      <div style="padding:28px">
        <h2 style="margin:0 0 12px;font-size:18px">${title}</h2>
        ${body}
      </div>
      <div style="padding:16px 28px;border-top:1px solid #eee;color:#888;font-size:12px">
        OmniRetail Pakistan · This is an automated message.
      </div>
    </div></body></html>`;
}

export function resetPasswordEmail(name: string, resetUrl: string) {
  return emailLayout("Reset your password", `
    <p>Hi ${name},</p>
    <p>We received a request to reset your password. Click below to set a new one. This link expires in 30 minutes.</p>
    <p style="margin:24px 0"><a href="${resetUrl}" style="background:#059669;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Reset Password</a></p>
    <p style="color:#888;font-size:13px">If you didn't request this, you can safely ignore this email.</p>`);
}

export function orderConfirmationEmail(name: string, orderNumber: string, total: string, trackingCode: string) {
  return emailLayout("Order confirmed 🎉", `
    <p>Hi ${name},</p>
    <p>Thanks for your order! We've received <strong>${orderNumber}</strong> for <strong>${total}</strong>.</p>
    <p>Tracking code: <strong>${trackingCode}</strong></p>
    <p style="color:#888;font-size:13px">You'll get another message when it ships.</p>`);
}

/* ============================================================
   RICH TRANSACTIONAL TEMPLATES (itemized + status-aware)
   ============================================================ */

const SITE_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

interface OrderEmailLine { name: string; quantity: number; lineTotal: string }
interface OrderEmailData {
  name: string;
  orderNumber: string;
  trackingCode?: string | null;
  items: OrderEmailLine[];
  subtotal: string;
  discount?: string | null;
  tax: string;
  shipping: string;
  total: string;
  paymentMethod?: string;
  address?: string | null;
  city?: string | null;
  estimatedDelivery?: string;
}

/** Reusable itemized order table + totals block. */
function orderTable(d: OrderEmailData) {
  const rows = d.items
    .map(
      (i) => `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #f0f0f0">${i.name} <span style="color:#888">×${i.quantity}</span></td>
        <td style="padding:8px 0;border-bottom:1px solid #f0f0f0;text-align:right;white-space:nowrap">${i.lineTotal}</td>
      </tr>`
    )
    .join("");
  const totalRow = (label: string, val: string, bold = false) =>
    `<tr><td style="padding:4px 0;color:#555${bold ? ";font-weight:700;color:#0b0e1a;font-size:16px" : ""}">${label}</td>
     <td style="padding:4px 0;text-align:right${bold ? ";font-weight:700;color:#0b0e1a;font-size:16px" : ";color:#555"}">${val}</td></tr>`;
  return `
    <table style="width:100%;border-collapse:collapse;margin:16px 0">${rows}</table>
    <table style="width:100%;border-collapse:collapse;margin-top:8px">
      ${totalRow("Subtotal", d.subtotal)}
      ${d.discount && d.discount !== "0" ? totalRow("Discount", "-" + d.discount) : ""}
      ${totalRow("Tax", d.tax)}
      ${totalRow("Shipping", d.shipping)}
      <tr><td colspan="2" style="border-top:2px solid #0b0e1a;padding-top:4px"></td></tr>
      ${totalRow("Total", d.total, true)}
    </table>`;
}

function ctaButton(label: string, url: string) {
  return `<p style="margin:24px 0"><a href="${url}" style="background:#059669;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block">${label}</a></p>`;
}

/** Detailed order-confirmation email with items, totals and delivery info. */
export function orderPlacedEmail(d: OrderEmailData) {
  const trackUrl = `${SITE_URL}/track?code=${encodeURIComponent(d.trackingCode || d.orderNumber)}`;
  return emailLayout("Your order is confirmed 🎉", `
    <p>Hi ${d.name},</p>
    <p>Thank you for shopping with OmniRetail! Your order <strong>${d.orderNumber}</strong> has been received and is being prepared.</p>
    ${orderTable(d)}
    <div style="margin:16px 0;padding:12px 16px;background:#f6f5ff;border-radius:10px;font-size:14px">
      ${d.paymentMethod ? `<div><strong>Payment:</strong> ${d.paymentMethod}</div>` : ""}
      ${d.address ? `<div><strong>Deliver to:</strong> ${d.address}${d.city ? ", " + d.city : ""}</div>` : ""}
      ${d.estimatedDelivery ? `<div><strong>Estimated delivery:</strong> ${d.estimatedDelivery}</div>` : ""}
      ${d.trackingCode ? `<div><strong>Tracking:</strong> ${d.trackingCode}</div>` : ""}
    </div>
    ${ctaButton("Track your order", trackUrl)}
    <p style="color:#888;font-size:13px">We'll email you again when your order ships.</p>`);
}

/** Order-shipped email. */
export function orderShippedEmail(name: string, orderNumber: string, trackingCode?: string | null) {
  const trackUrl = `${SITE_URL}/track?code=${encodeURIComponent(trackingCode || orderNumber)}`;
  return emailLayout("Your order is on the way 🚚", `
    <p>Hi ${name},</p>
    <p>Great news — your order <strong>${orderNumber}</strong> has shipped and is on its way to you!</p>
    ${trackingCode ? `<p>Tracking code: <strong>${trackingCode}</strong></p>` : ""}
    ${ctaButton("Track your order", trackUrl)}`);
}

/** Order-delivered email. */
export function orderDeliveredEmail(name: string, orderNumber: string) {
  return emailLayout("Your order has been delivered ✅", `
    <p>Hi ${name},</p>
    <p>Your order <strong>${orderNumber}</strong> has been delivered. We hope you love it! 🎉</p>
    <p>If anything isn't right, you have 7 days to request a return from your account.</p>
    ${ctaButton("Shop again", SITE_URL + "/shop")}`);
}

/** Order-cancelled email. */
export function orderCancelledEmail(name: string, orderNumber: string) {
  return emailLayout("Your order was cancelled", `
    <p>Hi ${name},</p>
    <p>Your order <strong>${orderNumber}</strong> has been cancelled. Any amount charged will be refunded per our policy.</p>
    <p>If this was a mistake or you need help, just reply to this email.</p>`);
}

/** Payment-received email. */
export function paymentReceivedEmail(name: string, orderNumber: string, total: string) {
  return emailLayout("Payment received ✅", `
    <p>Hi ${name},</p>
    <p>We've received your payment of <strong>${total}</strong> for order <strong>${orderNumber}</strong>. Thank you!</p>`);
}

/** Abandoned-cart reminder — nudge the shopper to finish their purchase. */
export function abandonedCartEmail(d: { name?: string | null; items: { name: string; quantity: number; lineTotal: string }[]; total: string }) {
  const rows = d.items
    .slice(0, 6)
    .map((i) => `<tr>
      <td style="padding:8px 0;border-bottom:1px solid #f0f0f0">${i.name} <span style="color:#888">×${i.quantity}</span></td>
      <td style="padding:8px 0;border-bottom:1px solid #f0f0f0;text-align:right;white-space:nowrap">${i.lineTotal}</td>
    </tr>`)
    .join("");
  return emailLayout("You left something behind 🛒", `
    <p>Hi ${d.name || "there"},</p>
    <p>We noticed you didn't finish checking out — your items are still waiting in your cart!</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0">${rows}</table>
    <p style="text-align:right;font-weight:700;font-size:16px">Total: ${d.total}</p>
    ${ctaButton("Complete your order", SITE_URL + "/cart")}
    <p style="color:#888;font-size:13px">Cash on delivery, easy 7-day returns and fast nationwide delivery — we've got you covered.</p>`);
}

/** Return request received — confirmation to the customer. */
export function returnRequestedEmail(d: {
  name?: string | null; rmaNumber: string; orderNumber: string;
  items: { name: string; quantity: number }[]; resolution: string;
}) {
  const rows = d.items
    .map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #f0f0f0">${i.name} <span style="color:#888">×${i.quantity}</span></td></tr>`)
    .join("");
  const resLabel = d.resolution === "EXCHANGE" ? "Exchange" : d.resolution === "STORE_CREDIT" ? "Store credit" : "Refund";
  return emailLayout("Return request received 📦", `
    <p>Hi ${d.name || "there"},</p>
    <p>We've received your return request <strong>${d.rmaNumber}</strong> for order <strong>${d.orderNumber}</strong>.
    Our team will review it and get back to you shortly.</p>
    <p><strong>Requested resolution:</strong> ${resLabel}</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0">${rows}</table>
    ${ctaButton("View my returns", SITE_URL + "/account/returns")}
    <p style="color:#888;font-size:13px">You can track the status of this request any time from your account.</p>`);
}

/** Return status update — approved / rejected / completed. */
export function returnStatusEmail(d: {
  name?: string | null; rmaNumber: string; orderNumber: string; status: string; refund?: string | null;
}) {
  const map: Record<string, { title: string; body: string }> = {
    APPROVED: { title: "Return approved ✅", body: `Good news! Your return <strong>${d.rmaNumber}</strong> for order <strong>${d.orderNumber}</strong> has been approved. Please follow the instructions to send the item(s) back.` },
    REJECTED: { title: "Return update", body: `Unfortunately your return <strong>${d.rmaNumber}</strong> for order <strong>${d.orderNumber}</strong> could not be approved. Please contact our support team for details.` },
    COMPLETED: { title: "Return completed 🎉", body: `Your return <strong>${d.rmaNumber}</strong> for order <strong>${d.orderNumber}</strong> is complete${d.refund ? ` and a refund of <strong>${d.refund}</strong> has been processed` : ""}. Thank you for shopping with us!` },
  };
  const m = map[d.status] || { title: "Return update", body: `Your return <strong>${d.rmaNumber}</strong> status is now <strong>${d.status}</strong>.` };
  return emailLayout(m.title, `
    <p>Hi ${d.name || "there"},</p>
    <p>${m.body}</p>
    ${ctaButton("View my returns", SITE_URL + "/account/returns")}`);
}

/** Back-in-stock alert email. */
export function backInStockEmail(productName: string, url: string) {
  return emailLayout("It's back in stock! 🎉", `
    <p>Good news — <strong>${productName}</strong> is available again.</p>
    <p>Popular items sell out fast, so grab yours before it's gone.</p>
    ${ctaButton("Shop now", url)}
    <p style="color:#888;font-size:13px">You're receiving this because you asked to be notified when this item was restocked.</p>`);
}

/** Gift-card delivery email to the recipient. */
export function giftCardEmail(d: { code: string; amount: string; from?: string | null; message?: string | null }) {
  return emailLayout("You've received a gift card! 🎁", `
    <p>${d.from ? `${d.from} sent you` : "You've received"} a gift card worth <strong>${d.amount}</strong>.</p>
    ${d.message ? `<p style="font-style:italic;color:#555">"${d.message}"</p>` : ""}
    <div style="margin:16px 0;padding:16px;border:2px dashed #059669;border-radius:12px;text-align:center">
      <p style="margin:0 0 4px;color:#888;font-size:12px">Your gift card code</p>
      <p style="margin:0;font-size:22px;font-weight:800;letter-spacing:2px;font-family:monospace">${d.code}</p>
    </div>
    ${ctaButton("Redeem at checkout", SITE_URL + "/account/wallet")}
    <p style="color:#888;font-size:13px">Sign in and add this code to your wallet to use it on any order.</p>`);
}

/* ============================================================
   SUPPLIER PURCHASE-ORDER EMAIL
   ============================================================ */
interface POEmailItem { name: string; quantity: number; unitCost: string; lineTotal: string }
export interface POEmailData {
  supplierName: string;
  contactName?: string | null;
  poNumber: string;
  items: POEmailItem[];
  subtotal: string;
  tax: string;
  total: string;
  buyerName?: string;
  expectedAt?: string | null;
  notes?: string | null;
}

/** Purchase order sent to a supplier when it's confirmed. */
export function purchaseOrderEmail(d: POEmailData) {
  const rows = d.items.map((i, n) => `
    <tr>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px">${n + 1}. ${i.name}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:center">${i.quantity}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:right">${i.unitCost}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:right">${i.lineTotal}</td>
    </tr>`).join("");
  return emailLayout(`Purchase Order ${d.poNumber}`, `
    <p>Dear ${d.contactName || d.supplierName},</p>
    <p>Please find our purchase order <strong>${d.poNumber}</strong> below. Kindly confirm availability and expected dispatch.</p>
    ${d.expectedAt ? `<p style="font-size:13px;color:#555">Requested delivery by: <strong>${d.expectedAt}</strong></p>` : ""}
    <table style="width:100%;border-collapse:collapse;margin:12px 0">
      <thead>
        <tr style="background:#f8fafc;color:#64748b;font-size:11px;text-transform:uppercase">
          <th style="padding:8px 10px;text-align:left">Item</th>
          <th style="padding:8px 10px;text-align:center">Qty</th>
          <th style="padding:8px 10px;text-align:right">Unit</th>
          <th style="padding:8px 10px;text-align:right">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <table style="width:100%;font-size:13px">
      <tr><td style="padding:2px 10px;text-align:right;color:#64748b">Subtotal</td><td style="padding:2px 10px;text-align:right;width:120px">${d.subtotal}</td></tr>
      <tr><td style="padding:2px 10px;text-align:right;color:#64748b">Tax</td><td style="padding:2px 10px;text-align:right">${d.tax}</td></tr>
      <tr><td style="padding:6px 10px;text-align:right;font-weight:800;border-top:2px solid #0f172a">Total</td><td style="padding:6px 10px;text-align:right;font-weight:800;border-top:2px solid #0f172a">${d.total}</td></tr>
    </table>
    ${d.notes ? `<p style="font-size:12px;color:#888;margin-top:12px">Notes: ${d.notes}</p>` : ""}
    <p style="font-size:13px;color:#555;margin-top:16px">Regards,<br/>${d.buyerName || "OmniRetail Purchasing"}</p>`);
}

export interface ReorderDigestData {
  generatedAt: string;
  criticalCount: number;
  totalCount: number;
  totalReorderCost: string;
  items: {
    name: string;
    category: string;
    stock: number;
    daysOfCover: number | null;
    suggestedQty: number;
    supplierName: string | null;
    urgency: "critical" | "soon" | "ok";
    reorderCost: string;
  }[];
  actionUrl?: string;
}

/** Daily low-stock / reorder digest emailed to the purchasing team. */
export function reorderDigestEmail(d: ReorderDigestData) {
  const badge = (u: string) => {
    const map: Record<string, string> = { critical: "#dc2626", soon: "#d97706", ok: "#059669" };
    return `<span style="display:inline-block;padding:1px 8px;border-radius:999px;font-size:10px;font-weight:700;color:#fff;background:${map[u] || "#64748b"};text-transform:uppercase">${u}</span>`;
  };
  const rows = d.items.map((i) => `
    <tr>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px">${i.name}<br/><span style="color:#94a3b8;font-size:11px">${i.category}${i.supplierName ? " · " + i.supplierName : ""}</span></td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:center">${i.stock}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:center">${i.daysOfCover == null ? "—" : i.daysOfCover + "d"}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:center;font-weight:700">${i.suggestedQty}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:right">${i.reorderCost}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:center">${badge(i.urgency)}</td>
    </tr>`).join("");
  return emailLayout("Daily Reorder Digest", `
    <p>Here is today's low-stock summary as of <strong>${d.generatedAt}</strong>.</p>
    <div style="display:flex;gap:8px;margin:12px 0">
      <div style="flex:1;background:#fef2f2;border-radius:10px;padding:10px 12px"><div style="font-size:22px;font-weight:800;color:#dc2626">${d.criticalCount}</div><div style="font-size:11px;color:#991b1b">Critical</div></div>
      <div style="flex:1;background:#f0fdf4;border-radius:10px;padding:10px 12px"><div style="font-size:22px;font-weight:800;color:#059669">${d.totalCount}</div><div style="font-size:11px;color:#166534">Need reorder</div></div>
      <div style="flex:1;background:#f8fafc;border-radius:10px;padding:10px 12px"><div style="font-size:18px;font-weight:800;color:#0f172a">${d.totalReorderCost}</div><div style="font-size:11px;color:#64748b">Est. cost</div></div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin:8px 0">
      <thead>
        <tr style="background:#f8fafc;color:#64748b;font-size:11px;text-transform:uppercase">
          <th style="padding:8px 10px;text-align:left">Product</th>
          <th style="padding:8px 10px;text-align:center">Stock</th>
          <th style="padding:8px 10px;text-align:center">Cover</th>
          <th style="padding:8px 10px;text-align:center">Reorder</th>
          <th style="padding:8px 10px;text-align:right">Cost</th>
          <th style="padding:8px 10px;text-align:center">Priority</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${d.actionUrl ? `<p style="margin-top:16px"><a href="${d.actionUrl}" style="display:inline-block;background:linear-gradient(135deg,#059669,#14B8A6);color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-size:14px;font-weight:600">Review & auto-draft POs →</a></p>` : ""}
    <p style="font-size:12px;color:#94a3b8;margin-top:14px">Tip: from Analytics → Inventory Demand you can auto-draft purchase orders grouped by each product's preferred supplier in one click.</p>`);
}
