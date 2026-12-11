import { NextResponse, type NextRequest } from "next/server";
import { messageIdSchema, messagePatchSchema } from "@/lib/contactSchema";
import { deleteMessage, setMessageRead } from "@/lib/messageStore";

/** Mark read/unread. Auth enforced for all of /api/admin/* in src/proxy.ts. */
export async function PATCH(request: NextRequest, context: RouteContext<"/api/admin/messages/[id]">): Promise<NextResponse> {
  const { id } = await context.params;
  const parsedId = messageIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ ok: false, error: "Message not found." }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = messagePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Expected { read: boolean }." }, { status: 400 });
  }
  try {
    const found = await setMessageRead(parsedId.data, parsed.data.read);
    return found
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ ok: false, error: "Message not found." }, { status: 404 });
  } catch (error) {
    console.error("[admin/messages] update failed", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext<"/api/admin/messages/[id]">): Promise<NextResponse> {
  const { id } = await context.params;
  const parsedId = messageIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ ok: false, error: "Message not found." }, { status: 404 });
  }
  try {
    const found = await deleteMessage(parsedId.data);
    return found
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ ok: false, error: "Message not found." }, { status: 404 });
  } catch (error) {
    console.error("[admin/messages] delete failed", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
