import { NextResponse } from "next/server";
import { paymentState } from "@/lib/api/orders";
import { logFailure } from "@/lib/log";

/**
 * Whether the storefront should offer card payment. It reads the store's own
 * switch, so the checkout never shows a payment button the API would refuse.
 */
export async function GET() {
  const noStore = { "cache-control": "no-store" };
  try {
    const state = await paymentState();
    return NextResponse.json(state, { headers: noStore });
  } catch (error) {
    logFailure("payments:state", error);
    return NextResponse.json({ thawaniEnabled: false }, { headers: noStore });
  }
}
