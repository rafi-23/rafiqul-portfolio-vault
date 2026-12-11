import { NextResponse } from "next/server";
import { readOverrides } from "@/lib/vaultStorage";

export async function GET(): Promise<NextResponse> {
  const overrides = await readOverrides();
  const body = JSON.stringify(overrides, null, 2);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      // Admin data — never cache it in a shared or browser cache.
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="vault-overrides-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
