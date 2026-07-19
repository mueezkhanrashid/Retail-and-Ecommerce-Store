"use client";

import * as React from "react";
import { LANGUAGES, LANG_LIST, MESSAGES, type Lang } from "@/config/i18n";

interface I18nCtx {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (l: Lang) => void;
  t: (key: string, fallback?: string) => string;
}

const Ctx = React.createContext<I18nCtx>({
  lang: "en",
  dir: "ltr",
  setLang: () => {},
  t: (key, fallback) => MESSAGES[key]?.en ?? fallback ?? key,
});

export function useI18n() {
  return React.useContext(Ctx);
}

const STORAGE_KEY = "omni_lang";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>("en");

  React.useEffect(() => {
    const saved = typeof window !== "undefined" ? (localStorage.getItem(STORAGE_KEY) as Lang | null) : null;
    if (saved && LANGUAGES[saved]) setLangState(saved);
  }, []);

  // Reflect language + direction on the storefront wrapper so RTL cascades.
  const dir = LANGUAGES[lang].dir;
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("lang", LANGUAGES[lang].htmlLang);
    document.documentElement.setAttribute("dir", dir);
    return () => {
      // reset to LTR/en when unmounting (e.g. navigating to admin which is English-only)
      document.documentElement.setAttribute("lang", "en");
      document.documentElement.setAttribute("dir", "ltr");
    };
  }, [lang, dir]);

  const setLang = React.useCallback((l: Lang) => {
    setLangState(l);
    if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, l);
  }, []);

  const t = React.useCallback(
    (key: string, fallback?: string) => {
      const entry = MESSAGES[key];
      if (!entry) return fallback ?? key;
      return entry[lang] ?? entry.en ?? fallback ?? key;
    },
    [lang],
  );

  return <Ctx.Provider value={{ lang, dir, setLang, t }}>{children}</Ctx.Provider>;
}

/** Compact language dropdown for the storefront navbar. */
export function LanguageSwitcher() {
  const { lang, setLang } = useI18n();
  return (
    <select
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
      aria-label="Language"
      className="glass-input-surface h-9 rounded-lg px-2 text-xs outline-none focus:ring-2 focus:ring-primary/30 [&>option]:bg-background"
    >
      {LANG_LIST.map((l) => (
        <option key={l.code} value={l.code}>{l.label}</option>
      ))}
    </select>
  );
}
