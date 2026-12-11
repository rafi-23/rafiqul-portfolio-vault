import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { vaultEntrySchema } from "@/data/vaultSchema";
import { profileData } from "@/data/profileData";
import { readOverrides, writeOverrides } from "@/lib/vaultStorage";

/**
 * `baseItems` (hand-authored + CLI-added entries from `profileData.ts`)
 * are read-only here — they live in version-controlled source, not the
 * admin overrides store. Only `adminItems` support create/edit/delete.
 */
export async function GET(): Promise<NextResponse> {
  const overrides = await readOverrides();
  return NextResponse.json({ ok: true, baseItems: profileData.entries, adminItems: overrides.vaultItems });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }

    const parsed = vaultEntrySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Validation failed.", fieldErrors: z.flattenError(parsed.error).fieldErrors },
        { status: 400 },
      );
    }

    const overrides = await readOverrides();
    const idExists = [...profileData.entries, ...overrides.vaultItems].some((entry) => entry.id === parsed.data.id);
    if (idExists) {
      return NextResponse.json({ ok: false, error: `An item with id "${parsed.data.id}" already exists.` }, { status: 409 });
    }

    await writeOverrides({ ...overrides, vaultItems: [...overrides.vaultItems, parsed.data] });
    return NextResponse.json({ ok: true, item: parsed.data }, { status: 201 });
  } catch (error) {
    console.error("[admin/vault-items] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
