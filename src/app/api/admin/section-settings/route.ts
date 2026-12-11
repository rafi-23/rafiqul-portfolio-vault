import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { sectionSettingSchema } from "@/data/adminSchema";
import { normalizeSectionSettings } from "@/lib/sectionSettings";
import { readOverrides, writeOverrides } from "@/lib/vaultStorage";

const sectionSettingsInputSchema = z.array(sectionSettingSchema);

export async function GET(): Promise<NextResponse> {
  const overrides = await readOverrides();
  // Normalized, so the dashboard edits exactly what the page renders —
  // including core sections and custom sections never saved before.
  return NextResponse.json({
    ok: true,
    sectionSettings: normalizeSectionSettings(overrides.sectionSettings, overrides.customSections),
  });
}

/** Full replace — the admin UI sends the whole reordered/toggled list. */
export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }

    const parsed = sectionSettingsInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Validation failed.", fieldErrors: z.flattenError(parsed.error).fieldErrors },
        { status: 400 },
      );
    }

    const overrides = await readOverrides();
    const sectionSettings = normalizeSectionSettings(parsed.data, overrides.customSections);
    await writeOverrides({ ...overrides, sectionSettings });
    return NextResponse.json({ ok: true, sectionSettings });
  } catch (error) {
    console.error("[admin/section-settings] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
