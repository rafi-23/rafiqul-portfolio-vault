import { NextResponse, type NextRequest } from "next/server";
import { isPersistentStorageAvailable, uploadAsset } from "@/lib/vaultStorage";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_EXTENSIONS_BY_MIME: Readonly<Record<string, string>> = {
  "application/pdf": "pdf",
  // CVFormat ("pdf" | "docx" — src/types/vault.ts) allows docx CVs, so the
  // upload path needs to accept the same format it validates downstream.
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    if (!isPersistentStorageAvailable()) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "File uploads need persistent storage on this deployment. Writes to public/uploads don't survive a serverless deploy on Vercel — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see docs/deploying-persistent-storage.md) before uploading in production.",
        },
        { status: 501 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "No file provided." }, { status: 400 });
    }

    const extension = ALLOWED_EXTENSIONS_BY_MIME[file.type];
    if (!extension) {
      return NextResponse.json(
        { ok: false, error: `Unsupported file type "${file.type}". Allowed: PDF, DOCX, PNG, JPEG, WEBP, MP4, WEBM.` },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ ok: false, error: "File is too large (max 25 MB)." }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { url } = await uploadAsset({ buffer, extension, contentType: file.type });

    return NextResponse.json({ ok: true, url }, { status: 201 });
  } catch (error) {
    console.error("[admin/upload] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
