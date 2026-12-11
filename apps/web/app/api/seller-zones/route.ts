import { NextResponse } from "next/server";
import { registrationOptionsRequest } from "@/lib/api/vendor";

/** Zones of one country, for the registration form's second step. */
export async function GET(request: Request) {
  const country = Number(new URL(request.url).searchParams.get("country") ?? "");
  if (!Number.isSafeInteger(country) || country <= 0) {
    return NextResponse.json({ zones: [] });
  }
  try {
    const options = await registrationOptionsRequest(country);
    return NextResponse.json({ zones: options.zones });
  } catch {
    return NextResponse.json({ zones: [] });
  }
}
