"use client";

import { useEffect } from "react";

/**
 * Root error boundary — catches errors in the root layout itself. It renders its
 * own <html>/<body>, so it uses inline styles (no app CSS guaranteed here) to
 * ensure a graceful screen even if the whole app fails to mount.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0e1a", color: "#e5e7eb", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ maxWidth: 420, padding: 40, textAlign: "center", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 20 }}>
          <div style={{ width: 56, height: 56, margin: "0 auto 16px", display: "grid", placeItems: "center", borderRadius: 16, background: "rgba(239,68,68,0.2)", color: "#f87171", fontSize: 28 }}>!</div>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Something went wrong</h1>
          <p style={{ marginTop: 8, fontSize: 14, color: "#9ca3af" }}>A critical error occurred. Please reload the application.</p>
          <div style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center" }}>
            <button onClick={reset} style={{ cursor: "pointer", padding: "10px 20px", borderRadius: 12, border: "none", background: "#10B981", color: "#fff", fontWeight: 600 }}>Try again</button>
            <a href="/" style={{ padding: "10px 20px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.15)", color: "#e5e7eb", textDecoration: "none" }}>Home</a>
          </div>
        </div>
      </body>
    </html>
  );
}
