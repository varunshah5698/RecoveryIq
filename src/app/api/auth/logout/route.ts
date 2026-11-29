import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { convexClient, authBridgeKey, api } from "@/lib/convex";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { fail, requestMeta } from "@/lib/api";

export async function POST() {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    const payload = token ? await verifySession(token) : null;
    if (payload) {
      const meta = await requestMeta();
      await convexClient()
        .mutation(api.auth.recordLogout, {
          key: authBridgeKey(),
          userId: payload.sub,
          role: payload.role,
          ip: meta.ip,
        })
        .catch(() => null);
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0, sameSite: "lax" });
    return response;
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return NextResponse.json({ ok: false, error: "Use POST to sign out." }, { status: 405 });
}
