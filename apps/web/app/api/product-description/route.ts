import { NextResponse } from "next/server";
import { getProduct } from "@/lib/api/products";
import { plainText } from "@/lib/format";
import { logFailure } from "@/lib/log";

/**
 * The description a card's quick view shows.
 *
 * A listing card carries the name and the price, not the description: sending
 * every description with the listing would cost more than it is worth. The quick
 * view asks for the one product it is opening, and gets its description as plain
 * text so it can be shown and truncated without any markup.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = Number(url.searchParams.get("id") ?? "0");
  const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";
  const headers = { "cache-control": "public, max-age=300" };

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ description: "" }, { status: 400, headers });
  }

  try {
    // The language is resolved by the API from its code; the id is only a fallback.
    const product = await getProduct(id, { languageId: 0, lang });
    return NextResponse.json(
      { description: plainText(product?.description ?? "", 2000) },
      { headers },
    );
  } catch (error) {
    logFailure("quick-view:description", error);
    return NextResponse.json({ description: "" }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}
