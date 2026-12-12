import { NextResponse } from "next/server";
import { getSessionCustomerId } from "@/lib/session";

// The header is prerendered with the page, so it cannot know who is reading it.
// This answers that one question for the menu in the browser: signed in, or not.
// Reading the session cookie makes the handler run per request by itself.

export async function GET() {
  const customerId = await getSessionCustomerId();
  return NextResponse.json({ signedIn: customerId !== null }, { headers: { "Cache-Control": "no-store" } });
}
