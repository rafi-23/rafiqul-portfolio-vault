import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminOverridesSchema } from "@/data/adminSchema";
import { summarizeOverrides } from "@/lib/backupSummary";
import { writeOverrides } from "@/lib/vaultStorage";

/** Defense-in-depth cap, enforced on the header and again on the body actually read. */
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

const importModeSchema = z.enum(["replace", "validate"]).catch("replace");

/**
 * Full replace — importing a backup restores exactly that snapshot.
 * `?mode=validate` runs the same parsing and schema checks but writes
 * nothing, so the Admin Studio can preview a backup before replacing.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const mode = importModeSchema.parse(request.nextUrl.searchParams.get("mode") ?? "replace");

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_IMPORT_BYTES) {
      return NextResponse.json({ ok: false, error: "Import file is too large (max 2 MB)." }, { status: 413 });
    }

    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > MAX_IMPORT_BYTES) {
      return NextResponse.json({ ok: false, error: "Import file is too large (max 2 MB)." }, { status: 413 });
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(text);
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
    }

    const parsed = adminOverridesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "This file doesn't match the expected backup format.",
          issues: parsed.error.issues.slice(0, 8).map((issue) => ({
            path: issue.path.map(String).join(".") || "(root)",
            message: issue.message,
          })),
          fieldErrors: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 },
      );
    }

    const summary = summarizeOverrides(parsed.data);
    if (mode === "validate") {
      return NextResponse.json({ ok: true, mode, summary });
    }

    await writeOverrides(parsed.data);
    return NextResponse.json({ ok: true, mode, summary });
  } catch (error) {
    console.error("[admin/import] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
