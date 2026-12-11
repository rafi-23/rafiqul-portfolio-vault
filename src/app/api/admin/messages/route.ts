import { NextResponse } from "next/server";
import { getMessageBackend, listMessages } from "@/lib/messageStore";

/** Admin inbox (auth enforced for all of /api/admin/* in src/proxy.ts). */
export async function GET(): Promise<NextResponse> {
  try {
    const messages = await listMessages();
    return NextResponse.json(
      {
        ok: true,
        backend: getMessageBackend(),
        unread: messages.filter((message) => !message.read).length,
        messages,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[admin/messages] list failed", error);
    return NextResponse.json({ ok: false, error: "Couldn't load messages." }, { status: 500 });
  }
}
