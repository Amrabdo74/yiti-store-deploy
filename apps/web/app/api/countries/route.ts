import { NextResponse } from "next/server";
import { listCountries } from "@/lib/api/account";
import { logFailure } from "@/lib/log";

/**
 * The countries and their regions, for the cart's shipping estimate and the
 * checkout's address form. The list is the store's own, from the database.
 */
export async function GET() {
  const headers = { "cache-control": "public, max-age=3600" };
  try {
    return NextResponse.json({ countries: await listCountries() }, { headers });
  } catch (error) {
    logFailure("countries", error);
    return NextResponse.json({ countries: [] }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}
