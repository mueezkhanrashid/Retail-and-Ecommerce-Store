import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
// Setting keys that hold secrets — never returned in full to the client.
const SECRET_KEYS = new Set(["openrouter_api_key"]);
// Sent to the client for a secret that is set; if it comes back unchanged on
// save we keep the stored value instead of overwriting it with the mask.
const MASK = "••••••••";

export async function GET() {
  try {
    const { error } = await requireAuth("settings.read");
    if (error) return error;
    const rows = await prisma.setting.findMany();
    const settings = Object.fromEntries(
      rows.map((r) => [r.key, SECRET_KEYS.has(r.key) && r.value ? MASK : r.value])
    );
    return ok(settings);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("settings.update");
    if (error) return error;
    const body = await req.json() as Record<string, string>;
    for (const [key, value] of Object.entries(body)) {
      // Don't overwrite a stored secret with the mask placeholder (unchanged field).
      if (SECRET_KEYS.has(key) && String(value) === MASK) continue;
      await prisma.setting.upsert({ where: { key }, update: { value: String(value) }, create: { key, value: String(value) } });
    }
    return ok({ saved: true });
  } catch (e) { return handleError(e); }
}
