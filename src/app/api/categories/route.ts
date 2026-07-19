import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const createSchema = z.object({
  name: z.string().min(2, "Name is required").max(120),
  parentId: z.string().optional().nullable(),
  description: z.string().max(500).optional().or(z.literal("")),
});

export async function GET() {
  try {
    const { error } = await requireAuth("categories.read");
    if (error) return error;
    const categories = await prisma.category.findMany({
      include: { children: true, _count: { select: { products: true } } },
      orderBy: { name: "asc" },
    });
    return ok(categories);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("categories.create");
    if (error) return error;
    const input = createSchema.parse(await req.json());

    // Ensure a unique slug (append a suffix if taken).
    let slug = slugify(input.name);
    if (!slug) slug = "category";
    let unique = slug, n = 1;
    while (await prisma.category.findUnique({ where: { slug: unique } })) unique = `${slug}-${++n}`;

    // Validate parent exists (if provided) to avoid an FK error.
    let parentId: string | null = null;
    if (input.parentId) {
      const parent = await prisma.category.findUnique({ where: { id: input.parentId }, select: { id: true } });
      if (!parent) return fail("Selected parent category does not exist.", 400);
      parentId = parent.id;
    }

    const category = await prisma.category.create({
      data: { name: input.name, slug: unique, parentId, description: input.description || null },
    });
    await prisma.auditLog.create({ data: { action: "CATEGORY_CREATE", entity: "Category", entityId: category.id, detail: category.name } });
    return ok(category, { status: 201 });
  } catch (e) { return handleError(e); }
}
