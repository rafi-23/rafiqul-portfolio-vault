import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { profileOverridesSchema } from "@/data/adminSchema";
import { profileData } from "@/data/profileData";
import { readOverrides, writeOverrides } from "@/lib/vaultStorage";

/**
 * `baseTracks` is the static fallback the admin form pre-populates from
 * when no `tracks` override has been saved yet — the dashboard edits the
 * role tracks that are actually live (base or already-overridden), never
 * a blank form.
 */
export async function GET(): Promise<NextResponse> {
  const overrides = await readOverrides();
  return NextResponse.json({ ok: true, profileOverrides: overrides.profileOverrides, baseTracks: profileData.tracks });
}

/** Partial update — only fields present in the body are overridden. */
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }

    const parsed = profileOverridesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Validation failed.", fieldErrors: z.flattenError(parsed.error).fieldErrors },
        { status: 400 },
      );
    }

    const overrides = await readOverrides();
    const profileOverrides = { ...overrides.profileOverrides, ...parsed.data };
    await writeOverrides({ ...overrides, profileOverrides });
    return NextResponse.json({ ok: true, profileOverrides });
  } catch (error) {
    console.error("[admin/profile] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
