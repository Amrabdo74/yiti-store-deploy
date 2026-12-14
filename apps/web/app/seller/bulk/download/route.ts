import { NextResponse } from "next/server";
import { sellerBulkExportRequest } from "@/lib/api/vendor";
import { vendorToken } from "@/lib/vendor-session";

export const instant = false;

function toCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell))
        .join(","),
    )
    .join("\r\n");
}

/** The bulk screen's two files: an empty template, and the shop's own products. */
export async function GET(request: Request) {
  const token = await vendorToken();
  if (!token) return NextResponse.redirect(new URL("/seller/login", request.url));
  const type = new URL(request.url).searchParams.get("type");
  const header = ["name", "model", "sku", "price", "quantity", "description"];

  if (type === "template") {
    const csv = toCsv([header, ["اسم المنتج", "MODEL-001", "SKU-001", "10.000", "5", "وصف المنتج"]]);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="yiti-products-template.csv"',
      },
    });
  }

  const { rows } = await sellerBulkExportRequest(token);
  const csv = toCsv([
    header,
    ...rows.map((row) => [row.name, row.model, row.sku, String(row.price), String(row.quantity), ""]),
  ]);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="yiti-products.csv"',
    },
  });
}
