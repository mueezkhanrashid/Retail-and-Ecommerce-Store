"use client";

import * as React from "react";
import { Download, WifiOff, X } from "lucide-react";
import { toast } from "sonner";

/**
 * Registers the service worker, surfaces an "Install app" prompt, and shows an
 * offline banner. Storefront-only (rendered inside the store shell).
 */
export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = React.useState<any>(null);
  const [showInstall, setShowInstall] = React.useState(false);
  const [offline, setOffline] = React.useState(false);

  // Register the service worker (production build serves /sw.js).
  React.useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onLoad = () => navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
  }, []);

  // Capture the install prompt.
  React.useEffect(() => {
    const onPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Only nudge once per session and if not already dismissed recently.
      const dismissed = sessionStorage.getItem("pwa_install_dismissed");
      if (!dismissed) setShowInstall(true);
    };
    const onInstalled = () => { setShowInstall(false); setDeferredPrompt(null); toast.success("OmniRetail installed!"); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  // Online/offline status.
  React.useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  async function install() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch { /* ignore */ }
    setShowInstall(false);
    setDeferredPrompt(null);
  }
  function dismiss() { setShowInstall(false); sessionStorage.setItem("pwa_install_dismissed", "1"); }

  return (
    <>
      {offline && (
        <div className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-amber-500/90 px-4 py-1.5 text-center text-xs font-medium text-black">
          <WifiOff className="size-3.5" /> You&apos;re offline — showing saved content. Your cart is safe.
        </div>
      )}

      {showInstall && deferredPrompt && (
        <div className="fixed inset-x-0 bottom-4 z-[60] mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl glass-3 p-3 shadow-glass sm:bottom-6">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Download className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Install OmniRetail</p>
            <p className="truncate text-xs text-muted-foreground">Faster shopping, works offline, one tap from your home screen.</p>
          </div>
          <button onClick={install} className="glass-button-primary shrink-0 rounded-lg px-3 py-2 text-xs font-medium">Install</button>
          <button onClick={dismiss} aria-label="Dismiss" className="press shrink-0 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>
      )}
    </>
  );
}
