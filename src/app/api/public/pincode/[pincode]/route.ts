import { NextResponse } from "next/server";
import { rateLimit, requestMeta } from "@/lib/api";
import { parsePincodeResponse } from "@/lib/pincode";

const INDIA_POST = "https://api.postalpincode.in/pincode";

export async function GET(_request: Request, { params }: { params: Promise<{ pincode: string }> }) {
  const { pincode } = await params;
  if (!/^\d{6}$/.test(pincode)) {
    return NextResponse.json({ error: "Enter a valid 6-digit PIN code." }, { status: 422 });
  }

  const meta = await requestMeta();
  const limit = rateLimit(`pincode:${meta.ip}`, 40, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many PIN lookups. Try again in a minute." }, { status: 429 });
  }

  try {
    const response = await fetch(`${INDIA_POST}/${pincode}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 86_400 },
    });
    if (!response.ok) throw new Error(`India Post responded ${response.status}`);

    const details = parsePincodeResponse(pincode, await response.json());
    if (!details) {
      return NextResponse.json({ error: "No post office found for this PIN code." }, { status: 404 });
    }

    return NextResponse.json(
      { ok: true, data: details },
      { headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } }
    );
  } catch {
    return NextResponse.json(
      { error: "PIN lookup is unavailable right now. Enter your city and state manually." },
      { status: 502 }
    );
  }
}
