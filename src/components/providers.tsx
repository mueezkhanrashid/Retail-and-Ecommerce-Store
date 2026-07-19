"use client";

import * as React from "react";
import { SessionProvider } from "next-auth/react";
import { SWRConfig } from "swr";
import { CurrencyProvider } from "./currency-provider";
import { RealtimeProvider } from "./realtime-provider";
import { I18nProvider } from "./i18n-provider";
import { RouteProgress } from "./route-progress";

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("Request failed");
    return r.json();
  });

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <SWRConfig
        value={{
          fetcher,
          // PERF: no blanket background polling. It made every SWR-backed page
          // (storefront + admin) re-fetch every 15s forever — heavy CPU/network
          // churn and the main cause of the "laggy" feel. Live updates already
          // arrive via the SSE RealtimeProvider; individual pages that truly need
          // polling can opt in per-hook. We still revalidate on focus/reconnect
          // so data is fresh when the user returns.
          refreshInterval: 0,
          revalidateOnFocus: true,
          revalidateOnReconnect: true,
          dedupingInterval: 10000,
          keepPreviousData: true, // smoother transitions, no flash of empty state
          errorRetryCount: 2,
        }}
      >
        <CurrencyProvider>
          <I18nProvider>
            <React.Suspense fallback={null}>
              <RouteProgress />
            </React.Suspense>
            <RealtimeProvider>{children}</RealtimeProvider>
          </I18nProvider>
        </CurrencyProvider>
      </SWRConfig>
    </SessionProvider>
  );
}
