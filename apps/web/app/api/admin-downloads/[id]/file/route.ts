import { NextResponse } from "next/server";
import { adminDownloadBytes } from "@/lib/api/admin";

/**
 * Hands one download's bytes to the dashboard.
 *
 * The API only answers an admin, and its token lives in this process, so the
 * file never gets an address a browser could keep: the link in the dashboard
 * points here, the session cookie is checked here, and the bytes are streamed
 * straight through with a name the API chose.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const downloadId = Number(id);
  if (!Number.isInteger(downloadId) || downloadId <= 0) {
    return NextResponse.json({ error: "ملف غير معروف." }, { status: 404 });
  }

  const upstream = await adminDownloadBytes(downloadId);
  if (!upstream) return NextResponse.json({ error: "سجّل الدخول." }, { status: 401 });
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "الملف مش متاح." }, { status: upstream.status === 200 ? 404 : upstream.status });
  }

  const headers = new Headers();
  headers.set("content-type", upstream.headers.get("content-type") ?? "application/octet-stream");
  headers.set("content-disposition", upstream.headers.get("content-disposition") ?? "attachment");
  headers.set("cache-control", "private, no-store");
  return new NextResponse(upstream.body, { headers });
}
