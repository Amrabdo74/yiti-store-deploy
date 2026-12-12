import { NextResponse } from "next/server";
import { couponPreviewRequest } from "@/lib/api/orders";
import { logFailure } from "@/lib/log";

/**
 * The cart's coupon check.
 *
 * Nothing is applied to an order here: the code is tested against the cart the
 * browser holds, and the answer is what the coupon would take off. The same
 * rules run again when the order is placed.
 */
export async function POST(request: Request) {
  const noStore = { "cache-control": "no-store" };

  let body: { code?: unknown; items?: unknown };
  try {
    body = (await request.json()) as { code?: unknown; items?: unknown };
  } catch {
    return NextResponse.json({ valid: false, reason: "الطلب مش مقروء." }, { status: 400, headers: noStore });
  }

  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (code.length === 0) {
    return NextResponse.json({ valid: false, reason: "اكتب كود الكوبون." }, { status: 400, headers: noStore });
  }

  const items = Array.isArray(body.items) ? body.items : [];
  try {
    const result = await couponPreviewRequest(
      code,
      items as { productId: number; quantity: number }[],
    );
    return NextResponse.json(result, { headers: noStore });
  } catch (error) {
    logFailure("cart:coupon", error);
    return NextResponse.json({ valid: false, reason: "تعذّر التحقق من الكوبون الآن." }, { status: 502, headers: noStore });
  }
}
