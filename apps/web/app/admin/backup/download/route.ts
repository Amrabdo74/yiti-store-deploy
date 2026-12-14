import { NextResponse } from "next/server";
import { apiBase } from "@/lib/api/client";
import { adminToken } from "@/lib/admin-session";

/**
 * تصدير: streams the dump straight from the API to the browser, so a big catalogue
 * never has to fit in memory here, and a failed export ends as a broken download
 * instead of a file that looks whole.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tables = url.searchParams.getAll("t");
  if (tables.length === 0) return new NextResponse("اختر جدول واحد على الأقل", { status: 400 });
  const token = await adminToken();
  if (!token) return new NextResponse("سجّل الدخول.", { status: 401 });

  const target = `${apiBase()}/api/admin/backup/download?tables=${encodeURIComponent(tables.join(","))}`;
  const response = await fetch(target, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!response.ok || !response.body) {
    const message = await response.text().catch(() => "");
    return new NextResponse(message || "تعذّر تصدير النسخة الاحتياطية.", { status: response.status || 502 });
  }
  return new NextResponse(response.body, {
    headers: {
      "content-type": "application/sql; charset=utf-8",
      "content-disposition": response.headers.get("content-disposition") ?? 'attachment; filename="backup.sql"',
    },
  });
}
