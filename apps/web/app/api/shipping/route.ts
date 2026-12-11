import { NextResponse } from "next/server";
import { getShippingQuote } from "@/lib/api/shipping";
import { logFailure } from "@/lib/log";

/**
 * The checkout's shipping line. The rate lives in the store's settings, so the
 * browser reads it through this route instead of carrying a hardcoded number.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";
  const noStore = { "cache-control": "no-store" };

  try {
    const quote = await getShippingQuote({ lang });
    return NextResponse.json(quote, { headers: noStore });
  } catch (error) {
    logFailure("shipping", error);
    return NextResponse.json({ enabled: false, code: "flat.flat", title: "", cost: 0 }, { status: 502, headers: noStore });
  }
}
