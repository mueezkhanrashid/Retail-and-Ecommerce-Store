import { prisma } from "@/lib/prisma";
import { ok, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Public: the manual-payment account details a customer needs to pay via
 * Easypaisa / JazzCash / Bank. These are non-secret (they're meant to be shown
 * to customers), so no auth is required. Admins edit them in Settings.
 */
export async function GET() {
  try {
    const keys = [
      "easypaisa_number", "easypaisa_name",
      "jazzcash_number", "jazzcash_name",
      "bank_number", "bank_name",
    ];
    const rows = await prisma.setting.findMany({ where: { key: { in: keys } } });
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return ok({
      EASYPAISA: { number: map.easypaisa_number || "", name: map.easypaisa_name || "" },
      JAZZCASH: { number: map.jazzcash_number || "", name: map.jazzcash_name || "" },
      BANK: { number: map.bank_number || "", name: map.bank_name || "" },
    });
  } catch (e) { return handleError(e); }
}
