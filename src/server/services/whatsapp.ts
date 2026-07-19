import { prisma } from "@/lib/prisma";

/**
 * Send a WhatsApp message via UltraMsg (the only provider for this project).
 * Falls back to a logged/queued message when credentials are not configured.
 */
export async function sendWhatsApp(to: string, body: string) {
  const instance = process.env.Ultra_Instance;
  const token = process.env.WA_Ultra_token;

  if (!instance || !token) {
    const msg = await prisma.whatsAppMessage.create({
      data: { to, body, status: "QUEUED", provider: "ultramsg", response: "No UltraMsg credentials — queued (demo mode)" },
    });
    return { ok: false, queued: true, message: msg };
  }

  try {
    const res = await fetch(`https://api.ultramsg.com/${instance}/messages/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token, to, body }),
    });
    const data = await res.json();
    const message = await prisma.whatsAppMessage.create({
      data: { to, body, status: res.ok ? "SENT" : "FAILED", provider: "ultramsg", response: JSON.stringify(data).slice(0, 500) },
    });
    return { ok: res.ok, message, data };
  } catch (e) {
    const message = await prisma.whatsAppMessage.create({
      data: { to, body, status: "FAILED", provider: "ultramsg", response: String(e).slice(0, 300) },
    });
    return { ok: false, message };
  }
}

export function renderTemplate(body: string, vars: Record<string, string>) {
  return body.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}
