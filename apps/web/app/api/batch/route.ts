import { NextResponse } from "next/server";
import { getProductsByIds } from "@/lib/api/products";
import { productImageUrl } from "@/lib/images";
import { logFailure } from "@/lib/log";

/**
 * Product cards for the wishlist and the compare table.
 *
 * The saved ids live in the shopper's browser, so the page cannot read them on
 * the server. This route turns them into cards in the language being browsed,
 * keeping the API address and any credentials on the server side.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";
  const ids = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isInteger(value) && value > 0)
    .slice(0, 60);

  const noStore = { "cache-control": "no-store" };

  if (ids.length === 0) {
    return NextResponse.json({ items: [] }, { headers: noStore });
  }

  try {
    const cards = await getProductsByIds(ids, { lang });
    // The catalogue returns the products it found; the list keeps the order the
    // shopper saved them in.
    const byId = new Map(cards.map((card) => [card.id, card]));
    const items = ids
      .map((id) => byId.get(id))
      .filter((card): card is NonNullable<typeof card> => Boolean(card))
      .map((card) => ({
        id: card.id,
        name: card.name,
        price: card.price,
        compareAt: card.compareAt ?? null,
        image: productImageUrl(card.image),
        inStock: card.inStock,
        manufacturer: card.manufacturer ?? null,
        model: card.model ?? null,
        addedAt: card.addedAt,
      }));
    return NextResponse.json({ items }, { headers: noStore });
  } catch (failure) {
    logFailure("saved products batch", failure);
    return NextResponse.json({ items: [], error: "unavailable" }, { status: 200, headers: noStore });
  }
}
