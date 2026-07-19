"use client";

import * as React from "react";
import useSWR from "swr";
import { CURRENCIES, type CurrencyDef } from "@/config/currencies";

interface CurrencyCtx {
  code: string;
  setCode: (c: string) => void;
  currencies: CurrencyDef[];
  money: (pkrMinor: number) => string;
}

const Ctx = React.createContext<CurrencyCtx>({
  code: "PKR",
  setCode: () => {},
  currencies: [CURRENCIES.PKR],
  money: (m) => `Rs ${(m / 100).toLocaleString()}`,
});

export function useCurrency() {
  return React.useContext(Ctx);
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { data } = useSWR("/api/currency", { revalidateOnFocus: false });
  const currencies: CurrencyDef[] = data?.data?.currencies ?? [CURRENCIES.PKR];
  const [code, setCodeState] = React.useState("PKR");

  React.useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("omni_currency") : null;
    if (saved) setCodeState(saved);
  }, []);

  function setCode(c: string) {
    setCodeState(c);
    if (typeof window !== "undefined") localStorage.setItem("omni_currency", c);
  }

  const active = currencies.find((c) => c.code === code) ?? currencies[0] ?? CURRENCIES.PKR;

  const money = React.useCallback(
    (pkrMinor: number) => {
      const major = (pkrMinor / 100) * active.rateFromPKR;
      try {
        return new Intl.NumberFormat(active.locale, {
          style: "currency",
          currency: active.code,
          maximumFractionDigits: active.decimals,
          minimumFractionDigits: active.decimals,
        }).format(major);
      } catch {
        return `${active.symbol} ${major.toLocaleString(undefined, { maximumFractionDigits: active.decimals })}`;
      }
    },
    [active]
  );

  return <Ctx.Provider value={{ code, setCode, currencies, money }}>{children}</Ctx.Provider>;
}

/** Compact dropdown switcher for the storefront navbar. */
export function CurrencySwitcher() {
  const { code, setCode, currencies } = useCurrency();
  if (currencies.length <= 1) return null;
  return (
    <select
      value={code}
      onChange={(e) => setCode(e.target.value)}
      aria-label="Currency"
      className="glass-input-surface h-9 rounded-lg px-2 text-xs outline-none focus:ring-2 focus:ring-primary/30 [&>option]:bg-background"
    >
      {currencies.map((c) => (
        <option key={c.code} value={c.code}>{c.code}</option>
      ))}
    </select>
  );
}
