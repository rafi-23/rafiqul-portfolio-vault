import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ADMIN_SESSION_COOKIE, createSessionToken, verifyPasscode } from "@/lib/adminSession";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

const LOGIN_RATE_LIMIT_MAX = 5;
const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_COOKIE_MAX_AGE_SECONDS = 12 * 60 * 60;

const loginSchema = z.object({
  passcode: z.string().min(1).max(200),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    if (!process.env.ADMIN_PASSCODE) {
      return NextResponse.json({ ok: false, error: "Admin access is not configured." }, { status: 503 });
    }

    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`admin-login:${ip}`, LOGIN_RATE_LIMIT_MAX, LOGIN_RATE_LIMIT_WINDOW_MS);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rateLimit.retryAfterMs / 1000)) } },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }

    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Enter a passcode." }, { status: 400 });
    }

    if (!verifyPasscode(parsed.data.passcode)) {
      return NextResponse.json({ ok: false, error: "Incorrect passcode." }, { status: 401 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_SESSION_COOKIE, createSessionToken(), {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_COOKIE_MAX_AGE_SECONDS,
    });
    return response;
  } catch (error) {
    console.error("[admin/login] unexpected error", error);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
