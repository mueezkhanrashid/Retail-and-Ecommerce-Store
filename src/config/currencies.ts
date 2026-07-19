// ============================================================
// Multi-currency config. BASE currency is PKR (all amounts are
// stored in PKR minor units / paisa). Display rates convert from PKR.
// Rates are editable in Settings; these are sensible defaults.
// ============================================================

export interface CurrencyDef {
  code: string;
  symbol: string;
  locale: string;
  /** How many of THIS currency equal 1 PKR (i.e. multiply PKR amount by this). */
  rateFromPKR: number;
  decimals: number;
}

export const BASE_CURRENCY = "PKR";

export const CURRENCIES: Record<string, CurrencyDef> = {
  PKR: { code: "PKR", symbol: "Rs", locale: "en-PK", rateFromPKR: 1, decimals: 0 },
  USD: { code: "USD", symbol: "$", locale: "en-US", rateFromPKR: 0.0036, decimals: 2 },
  EUR: { code: "EUR", symbol: "€", locale: "de-DE", rateFromPKR: 0.0033, decimals: 2 },
  GBP: { code: "GBP", symbol: "£", locale: "en-GB", rateFromPKR: 0.0028, decimals: 2 },
  AED: { code: "AED", symbol: "د.إ", locale: "ar-AE", rateFromPKR: 0.013, decimals: 2 },
  SAR: { code: "SAR", symbol: "﷼", locale: "ar-SA", rateFromPKR: 0.013, decimals: 2 },
};

export const SUPPORTED_CURRENCY_CODES = Object.keys(CURRENCIES);

/**
 * Convert a base-PKR minor-unit (paisa) amount into a display string in the
 * target currency, applying the conversion rate.
 */
export function convertAndFormat(pkrMinor: number, code: string, rateOverride?: number): string {
  const def = CURRENCIES[code] ?? CURRENCIES.PKR;
  const rate = rateOverride ?? def.rateFromPKR;
  const major = (pkrMinor / 100) * rate;
  try {
    return new Intl.NumberFormat(def.locale, {
      style: "currency",
      currency: def.code,
      maximumFractionDigits: def.decimals,
      minimumFractionDigits: def.decimals,
    }).format(major);
  } catch {
    return `${def.symbol} ${major.toLocaleString(undefined, { maximumFractionDigits: def.decimals })}`;
  }
}
