import { NextResponse } from "next/server";
import { getProductsByIds } from "@/lib/api/products";
import { logFailure } from "@/lib/log";

/**
 * Turns the stored cart (ids and quantities only) into the names, images and
 * current prices of the language being browsed. The browser never talks to the
 * API directly; this route does it server-side, like the search suggestions.
 */
const MAX_IDS = 100;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";
  const ids = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isInteger(value) && value > 0)
    .slice(0, MAX_IDS);

  const noStore = { "cache-control": "no-store" };

  if (ids.length === 0) {
    return NextResponse.json({ items: [] }, { headers: noStore });
  }

  try {
    const items = await getProductsByIds(ids, { lang });
    return NextResponse.json(
      {
        items: items.map((item) => ({
          id: item.id,
          name: item.name,
          image: item.image,
          model: item.model ?? "",
          price: item.price,
          weight: item.weight ?? 0,
          inStock: item.inStock,
        })),
      },
      { headers: noStore },
    );
  } catch (error) {
    logFailure("cart-products", error);
    return NextResponse.json({ items: [] }, { status: 502, headers: noStore });
  }
}
