import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, handleError } from "@/lib/api";
import { sendWhatsApp } from "@/server/services/whatsapp";


export const dynamic = "force-dynamic";
const schema = z.object({ to: z.string().min(5), body: z.string().min(1) });

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("whatsapp.send");
    if (error) return error;
    const { to, body } = schema.parse(await req.json());
    const result = await sendWhatsApp(to, body);
    return ok(result);
  } catch (e) { return handleError(e); }
}
