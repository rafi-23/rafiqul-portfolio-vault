import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createCustomSectionInputSchema } from "@/data/adminSchema";
import { readOverrides, writeOverrides } from "@/lib/vaultStorage";
import type { CustomSection } from "@/types/adminStore";

function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
}

export async function GET(): Promise<NextResponse> {
  const overrides = await readOverrides();
  return NextResponse.json({ ok: true, sections: overrides.customSections });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }

    const parsed = createCustomSectionInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Validation failed.", fieldErrors: z.flattenError(parsed.error).fieldErrors },
        { status: 400 },
      );
    }

    const overrides = await readOverrides();
    const baseSlug = slugify(parsed.data.title);
    let id = baseSlug;
    let suffix = 2;
    while (overrides.customSections.some((section) => section.id === id)) {
      id = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const maxOrder = overrides.customSections.reduce((max, section) => Math.max(max, section.order), -1);
    const section: CustomSection = {
      id,
      title: parsed.data.title,
      subtitle: parsed.data.subtitle,
      layout: parsed.data.layout,
      visible: true,
      order: maxOrder + 1,
      entries: [],
    };

    await writeOverrides({ ...overrides, customSections: [...overrides.customSections, section] });
    return NextResponse.json({ ok: true, section }, { status: 201 });
  } catch (error) {
    console.error("[admin/sections] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
