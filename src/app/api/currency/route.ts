import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { CURRENCIES, SUPPORTED_CURRENCY_CODES, BASE_CURRENCY } from "@/config/currencies";

/** Public: list supported currencies + effective rates (settings override defaults). */

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const rows = await prisma.setting.findMany({ where: { key: { startsWith: "fx_" } } });
    const overrides = Object.fromEntries(rows.map((r) => [r.key.replace("fx_", ""), Number(r.value)]));
    const enabledSetting = await prisma.setting.findUnique({ where: { key: "enabled_currencies" } });
    const enabled = enabledSetting?.value ? JSON.parse(enabledSetting.value) : SUPPORTED_CURRENCY_CODES;

    const currencies = SUPPORTED_CURRENCY_CODES
      .filter((c) => enabled.includes(c))
      .map((code) => ({
        ...CURRENCIES[code],
        rateFromPKR: overrides[code] ?? CURRENCIES[code].rateFromPKR,
      }));
    return ok({ base: BASE_CURRENCY, currencies });
  } catch (e) { return handleError(e); }
}

/** Admin: update FX rates / enabled currencies. */
export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("settings.update");
    if (error) return error;
    const body = await req.json() as { rates?: Record<string, number>; enabled?: string[] };
    if (body.rates) {
      for (const [code, rate] of Object.entries(body.rates)) {
        if (!SUPPORTED_CURRENCY_CODES.includes(code)) continue;
        await prisma.setting.upsert({ where: { key: `fx_${code}` }, update: { value: String(rate) }, create: { key: `fx_${code}`, value: String(rate) } });
      }
    }
    if (body.enabled) {
      await prisma.setting.upsert({ where: { key: "enabled_currencies" }, update: { value: JSON.stringify(body.enabled) }, create: { key: "enabled_currencies", value: JSON.stringify(body.enabled) } });
    }
    return ok({ saved: true });
  } catch (e) { return handleError(e); }
}
