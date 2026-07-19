"use client";

import { toast } from "sonner";
import { nprogress } from "@/components/route-progress";

/**
 * POST/PATCH/DELETE JSON helper.
 *
 * UX: every call drives the global top progress bar (start → done) so the user
 * always sees that something is happening — even for operations that take a few
 * seconds — instead of the app appearing "stuck" with no feedback.
 */
export async function apiPost<T = any>(url: string, body: unknown, method: "POST" | "PATCH" | "DELETE" = "POST"): Promise<T | null> {
  nprogress.start();
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: method === "DELETE" ? undefined : JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      toast.error(json.error || "Request failed");
      return null;
    }
    return json.data as T;
  } catch (e) {
    toast.error("Network error");
    return null;
  } finally {
    nprogress.done();
  }
}
