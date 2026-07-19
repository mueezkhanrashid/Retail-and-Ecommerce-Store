"use client";

import * as React from "react";

export interface CartLine { productId: string; name: string; unitPrice: number; quantity: number; image?: string | null; slug?: string; }

const KEY = "omni_cart";
const WISH_KEY = "omni_wishlist";

function read(): CartLine[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}

export function useCart() {
  const [cart, setCart] = React.useState<CartLine[]>([]);
  React.useEffect(() => {
    setCart(read());
    const handler = () => setCart(read());
    window.addEventListener("cart-updated", handler);
    return () => window.removeEventListener("cart-updated", handler);
  }, []);

  function save(next: CartLine[]) {
    localStorage.setItem(KEY, JSON.stringify(next));
    setCart(next);
    window.dispatchEvent(new Event("cart-updated"));
  }

  return {
    cart,
    count: cart.reduce((s, l) => s + l.quantity, 0),
    total: cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
    add(line: Omit<CartLine, "quantity">, qty = 1) {
      const cur = read();
      const ex = cur.find((l) => l.productId === line.productId);
      const next = ex ? cur.map((l) => l.productId === line.productId ? { ...l, quantity: l.quantity + qty } : l) : [...cur, { ...line, quantity: qty }];
      save(next);
    },
    setQty(productId: string, qty: number) {
      save(read().map((l) => l.productId === productId ? { ...l, quantity: Math.max(1, qty) } : l));
    },
    remove(productId: string) { save(read().filter((l) => l.productId !== productId)); },
    clear() { save([]); },
  };
}

const SESSION_KEY = "omni_session_key";

export function getSessionKey(): string {
  if (typeof window === "undefined") return "";
  let k = localStorage.getItem(SESSION_KEY);
  if (!k) { k = "sess_" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(SESSION_KEY, k); }
  return k;
}

export function useWishlist() {
  const [ids, setIds] = React.useState<string[]>([]);
  React.useEffect(() => {
    const r = () => { try { setIds(JSON.parse(localStorage.getItem(WISH_KEY) || "[]")); } catch { setIds([]); } };
    r();
    window.addEventListener("wish-updated", r);
    return () => window.removeEventListener("wish-updated", r);
  }, []);

  function toggle(id: string) {
    const cur: string[] = JSON.parse(localStorage.getItem(WISH_KEY) || "[]");
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    localStorage.setItem(WISH_KEY, JSON.stringify(next));
    setIds(next);
    window.dispatchEvent(new Event("wish-updated"));
    // Best-effort server sync (keeps wishlist persisted server-side too)
    fetch("/api/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: getSessionKey(), productId: id }) }).catch(() => {});
  }
  return { ids, has: (id: string) => ids.includes(id), toggle, sessionKey: getSessionKey };
}
