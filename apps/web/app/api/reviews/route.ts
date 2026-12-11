import { NextResponse } from "next/server";
import { ApiError, apiFetch } from "@/lib/api/client";
import { authToken } from "@/lib/session";
import { logFailure } from "@/lib/log";

/**
 * Sends a product review to the API.
 *
 * The browser posts here instead of carrying an API address, and the customer
 * session (when there is one) travels with it. The API stores the review
 * unapproved, so nothing appears on the product page until the shop approves it.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "البيانات مش مقروءة." }, { status: 400 });
  }

  const productId = Number((body as { productId?: unknown })?.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ error: "المنتج مش معروف." }, { status: 400 });
  }

  try {
    const result = await apiFetch<{ reviewId: number; approved: boolean }>(
      `/api/products/${productId}/reviews`,
      {
        method: "POST",
        body: {
          author: (body as { author?: unknown })?.author,
          text: (body as { text?: unknown })?.text,
          rating: Number((body as { rating?: unknown })?.rating),
        },
        token: await authToken(),
      },
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logFailure("reviews", error);
    return NextResponse.json({ error: "تعذّر إرسال التقييم. جرّب تاني." }, { status: 502 });
  }
}
