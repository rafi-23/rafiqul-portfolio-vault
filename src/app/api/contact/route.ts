import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { contactFormSchema } from "@/lib/contactSchema";
import { addMessage, MessageStoreUnavailableError } from "@/lib/messageStore";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
/** Defense-in-depth cap, well above any legitimate contact message, enforced before JSON parsing. */
const MAX_BODY_BYTES = 10_000;

interface ContactErrorBody {
  readonly ok: false;
  readonly error: string;
  readonly fieldErrors?: Record<string, string[]>;
}

interface ContactSuccessBody {
  readonly ok: true;
}

function errorResponse(message: string, status: number, init?: { readonly headers?: HeadersInit; readonly fieldErrors?: Record<string, string[]> }) {
  const body: ContactErrorBody = { ok: false, error: message, ...(init?.fieldErrors ? { fieldErrors: init.fieldErrors } : {}) };
  return NextResponse.json<ContactErrorBody>(body, { status, headers: init?.headers });
}

function successResponse() {
  return NextResponse.json<ContactSuccessBody>({ ok: true });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return errorResponse("Request is too large.", 413);
    }

    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`contact:${ip}`, RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS);
    if (!rateLimit.allowed) {
      return errorResponse("Too many requests. Please try again later.", 429, {
        headers: { "Retry-After": String(Math.ceil(rateLimit.retryAfterMs / 1000)) },
      });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return errorResponse("Invalid request body.", 400);
    }

    const parsed = contactFormSchema.safeParse(rawBody);
    if (!parsed.success) {
      const { fieldErrors } = z.flattenError(parsed.error);
      return errorResponse("Please check the form and try again.", 400, { fieldErrors });
    }

    if (parsed.data.company && parsed.data.company.trim().length > 0) {
      // Honeypot field: real visitors never see or fill this input. A
      // non-empty value is a near-certain automated submission — accept
      // silently (don't reveal detection) and skip processing entirely.
      console.warn("[contact] honeypot triggered, discarding submission", { ip });
      return successResponse();
    }

    // Persist first — the visitor only sees "received" once the message is
    // actually stored (Supabase, or the local file in dev). Where no store
    // exists (Vercel production without Supabase) this fails honestly with
    // 503 rather than dropping the message. Only metadata is logged.
    try {
      const saved = await addMessage(parsed.data);
      console.info("[contact] message stored", { id: saved.id, messageLength: saved.message.length });
    } catch (error) {
      if (error instanceof MessageStoreUnavailableError) {
        console.error("[contact] no message store configured — message NOT saved");
        return errorResponse(
          "Messages can't be received right now. Please use one of the contact links on this page instead.",
          503,
        );
      }
      throw error;
    }

    return successResponse();
  } catch (error) {
    console.error("[contact] unexpected error", error);
    return errorResponse("Something went wrong. Please try again later.", 500);
  }
}
