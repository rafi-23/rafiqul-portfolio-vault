import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { vaultEntrySchema } from "@/data/vaultSchema";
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

    const parsed = vaultEntrySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Validation failed.", fieldErrors: z.flattenError(parsed.error).fieldErrors },
        { status: 400 },
      );
    }
    if (parsed.data.id !== id) {
      return NextResponse.json({ ok: false, error: "id in the URL and body must match." }, { status: 400 });
    }

    const overrides = await readOverrides();
    const index = overrides.vaultItems.findIndex((item) => item.id === id);
    if (index === -1) {
      return NextResponse.json({ ok: false, error: "Not found (only admin-added items can be edited)." }, { status: 404 });
    }

    const vaultItems = [...overrides.vaultItems];
    vaultItems[index] = parsed.data;
    await writeOverrides({ ...overrides, vaultItems });
    return NextResponse.json({ ok: true, item: parsed.data });
  } catch (error) {
    console.error("[admin/vault-items/:id] PATCH unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { id } = await params;
    const overrides = await readOverrides();
    const vaultItems = overrides.vaultItems.filter((item) => item.id !== id);
    if (vaultItems.length === overrides.vaultItems.length) {
      return NextResponse.json({ ok: false, error: "Not found (only admin-added items can be deleted)." }, { status: 404 });
    }
    await writeOverrides({ ...overrides, vaultItems });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/vault-items/:id] DELETE unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
