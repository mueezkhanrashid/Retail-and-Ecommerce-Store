import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

export default function OfflinePage() {
  return (
    <div className="app-bg grid min-h-screen place-items-center p-6 text-center">
      <div className="glass-3 w-full max-w-md rounded-2xl p-8">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-primary/15 text-primary">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 1l22 22" /><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" /><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" /><path d="M10.71 5.05A16 16 0 0 1 22.58 9" /><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" /><path d="M8.53 16.11a6 6 0 0 1 6.95 0" /><line x1="12" y1="20" x2="12.01" y2="20" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">You&apos;re offline</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          It looks like you&apos;ve lost your connection. Your cart is saved on this device and
          any pages you&apos;ve already visited are still available.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/cart" className="glass-button-primary rounded-xl px-4 py-2.5 text-sm font-medium">View your cart</Link>
          <Link href="/" className="rounded-xl px-4 py-2.5 text-sm text-muted-foreground transition hover:text-foreground">Try the home page</Link>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">We&apos;ll reconnect automatically when you&apos;re back online.</p>
      </div>
    </div>
  );
}
