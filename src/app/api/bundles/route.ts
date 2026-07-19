import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

const itemSchema = z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(999) });
const createSchema = z.object({
  name: z.string().min(2, "Name is required").max(140),
  description: z.string().max(1000).optional().or(z.literal("")),
  imageUrl: z.string().max(1000).optional().or(z.literal("")),
  price: z.number().int().min(0).default(0),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).default("ACTIVE"),
  isFeatured: z.boolean().default(false),
  items: z.array(itemSchema).min(2, "A bundle needs at least 2 products").max(20),
}).strict();

export async function GET() {
  try {
    const { error } = await requireAuth("bundles.read");
    if (error) return error;
    const bundles = await prisma.bundle.findMany({
      include: {
        items: { include: { product: { select: { id: true, name: true, sellingPrice: true, sku: true } } } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(bundles);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("bundles.create");
    if (error) return error;
    const input = createSchema.parse(await req.json());

    // De-dupe items by productId (schema unique constraint) & validate products exist
    const seen = new Set<string>();
    const items = input.items.filter((it) => { if (seen.has(it.productId)) return false; seen.add(it.productId); return true; });
    const found = await prisma.product.findMany({ where: { id: { in: items.map((i) => i.productId) } }, select: { id: true } });
    if (found.length !== items.length) return fail("One or more selected products do not exist.", 400);

    let slug = slugify(input.name) || "bundle";
    let unique = slug, n = 1;
    while (await prisma.bundle.findUnique({ where: { slug: unique } })) unique = `${slug}-${++n}`;

    const bundle = await prisma.bundle.create({
      data: {
        name: input.name,
        slug: unique,
        description: input.description || null,
        imageUrl: input.imageUrl || null,
        price: input.price,
        status: input.status,
        isFeatured: input.isFeatured,
        items: { create: items.map((it) => ({ productId: it.productId, quantity: it.quantity })) },
      },
      include: { items: true },
    });
    await prisma.auditLog.create({ data: { action: "BUNDLE_CREATE", entity: "Bundle", entityId: bundle.id, detail: bundle.name } });
    return ok(bundle, { status: 201 });
  } catch (e) { return handleError(e); }
}
