import { NextResponse } from "next/server";
import { adminBulkExport } from "@/lib/api/admin";

/** تصدير المنتج بالجملة: the sheet the old screen hands back, streamed as a download. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const sellerId = Number(url.searchParams.get("seller") ?? 0);
  const languageId = Number(url.searchParams.get("language") ?? 0) || 1;
  if (!sellerId) return new NextResponse("اختر البائع", { status: 400 });
  try {
    const { filename, csv } = await adminBulkExport({ sellerId, languageId });
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return new NextResponse("تعذّر تصدير المنتجات.", { status: 502 });
  }
}
