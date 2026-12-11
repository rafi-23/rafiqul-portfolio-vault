import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { uploadFilenameSchema, UPLOAD_CONTENT_TYPES } from "@/lib/uploadFiles";

/**
 * Serves files the admin uploaded to `public/uploads/` *after* the build.
 *
 * `next start` only serves `public/` files that existed at build time, so a
 * portrait or PDF uploaded through `/admin` on a long-running server would
 * otherwise 404 at its stored `/uploads/<name>` URL. Files present at build
 * time are still served statically (public files win over this route);
 * everything else falls through to here.
 *
 * The filename is validated against the exact shape `uploadAsset` generates
 * (timestamp-randomhex.ext with an allow-listed extension), so this can never
 * be used to read anything outside `public/uploads/` (no `..`, no slashes).
 */
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

export async function GET(_request: Request, context: RouteContext<"/uploads/[file]">): Promise<Response> {
  const { file } = await context.params;
  const parsed = uploadFilenameSchema.safeParse(file);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  }

  const filename = parsed.data;
  const extension = filename.slice(filename.lastIndexOf(".") + 1);
  const contentType = UPLOAD_CONTENT_TYPES[extension];
  if (!contentType) {
    return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  }

  try {
    const bytes = await readFile(path.join(UPLOAD_DIR, filename));
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.byteLength),
        // Names are random and never reused, so the bytes behind a URL never change.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  }
}
