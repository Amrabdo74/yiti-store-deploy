import { NextResponse } from "next/server";
import { adminBackupExport } from "@/lib/api/admin";

/** تصدير: the dump the backup screen hands back, as a .sql download. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tables = url.searchParams.getAll("t");
  if (tables.length === 0) return new NextResponse("اختر جدول واحد على الأقل", { status: 400 });
  try {
    const { filename, sql } = await adminBackupExport(tables);
    return new NextResponse(sql, {
      headers: {
        "content-type": "application/sql; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return new NextResponse("تعذّر تصدير النسخة الاحتياطية.", { status: 502 });
  }
}
