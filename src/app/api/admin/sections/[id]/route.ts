import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { updateCustomSectionInputSchema } from "@/data/adminSchema";
import { readOverrides, writeOverrides } from "@/lib/vaultStorage";

interface RouteParams {
  readonly params: Promise<{ readonly id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { id } = await params;

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }

    const parsed = updateCustomSectionInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Validation failed.", fieldErrors: z.flattenError(parsed.error).fieldErrors },
        { status: 400 },
      );
    }

    const overrides = await readOverrides();
    const index = overrides.customSections.findIndex((section) => section.id === id);
    if (index === -1) {
      return NextResponse.json({ ok: false, error: "Section not found." }, { status: 404 });
    }

    const customSections = [...overrides.customSections];
    customSections[index] = { ...customSections[index], ...parsed.data };
    await writeOverrides({ ...overrides, customSections });
    return NextResponse.json({ ok: true, section: customSections[index] });
  } catch (error) {
    console.error("[admin/sections/:id] PATCH unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { id } = await params;
    const overrides = await readOverrides();
    const customSections = overrides.customSections.filter((section) => section.id !== id);
    if (customSections.length === overrides.customSections.length) {
      return NextResponse.json({ ok: false, error: "Section not found." }, { status: 404 });
    }

    const sectionSettings = overrides.sectionSettings.filter(
      (setting) => !(setting.kind === "custom" && setting.id === id),
    );
    await writeOverrides({ ...overrides, customSections, sectionSettings });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/sections/:id] DELETE unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
