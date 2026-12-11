import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminOverridesSchema } from "@/data/adminSchema";
import { writeOverrides } from "@/lib/vaultStorage";

/** Defense-in-depth cap, enforced before JSON parsing. */
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

/** Full replace — importing a backup restores exactly that snapshot. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_IMPORT_BYTES) {
      return NextResponse.json({ ok: false, error: "Import file is too large." }, { status: 413 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
    }

    const parsed = adminOverridesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "This file doesn't match the expected format.",
          fieldErrors: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 },
      );
    }

    await writeOverrides(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/import] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
