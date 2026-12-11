import { NextResponse } from "next/server";
import { listProducts } from "@/lib/api/products";
import { productImageUrl } from "@/lib/images";
import { logFailure } from "@/lib/log";

/**
 * Type-ahead search for the store's search fields.
 *
 * The browser never talks to the API directly: this route reads the catalogue
 * server-side and returns only what the dropdown draws. One request per settled
 * query comes from the client; this route adds no retries of its own, so the
 * API client's retry wrapper stays the only one in play.
 */
const SUGGESTIONS = 6;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";

  const noStore = { "cache-control": "no-store" };

  if (query.length < 2) {
    return NextResponse.json({ query, items: [], total: 0 }, { headers: noStore });
  }

  try {
    const listing = await listProducts({ search: query, page: 1, perPage: SUGGESTIONS, lang });
    return NextResponse.json(
      {
        query,
        total: listing.total,
        items: listing.items.map((product) => ({
          id: product.id,
          name: product.name,
          price: product.price,
          compareAt: product.compareAt ?? null,
          image: productImageUrl(product.image),
          inStock: product.inStock,
        })),
      },
      { headers: noStore },
    );
  } catch (error) {
    logFailure("search-suggest", error);
    return NextResponse.json({ query, items: [], total: 0, unavailable: true }, { headers: noStore });
  }
}
