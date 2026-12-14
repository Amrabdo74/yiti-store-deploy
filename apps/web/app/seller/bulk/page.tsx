import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerBulkExportRequest, sellerBulkImportRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, input, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "تحميل المنتج بالجملة" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string; created?: string; skipped?: string }> };

/** A minimal CSV reader: quoted fields, commas inside quotes, CRLF or LF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") field += char;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((cell) => cell.trim() !== ""));
}

/**
 * تحميل المنتج بالجملة.
 *
 * The old screen's three panels: the upload with its language picker, the match
 * column and the «check existing products» switch, the export, and the result.
 * The file is a CSV whose first row is the header: name, model, sku, price,
 * quantity, description.
 */
export default async function SellerBulkPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const params = await searchParams;

  async function upload(formData: FormData) {
    "use server";
    const currentToken = await vendorToken();
    if (!currentToken) redirect("/seller/login");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      redirect(`/seller/bulk?error=${encodeURIComponent("اختار ملف CSV الأول.")}`);
    }
    const text = await file.text();
    const table = parseCsv(text);
    if (table.length < 2) {
      redirect(`/seller/bulk?error=${encodeURIComponent("الملف فاضي أو ناقص عمود.")}`);
    }
    const header = table[0].map((cell) => cell.trim().toLowerCase());
    const index = (name: string) => header.indexOf(name);
    const rows = table.slice(1).map((cells) => ({
      name: cells[index("name")] ?? "",
      model: cells[index("model")] ?? "",
      sku: index("sku") >= 0 ? cells[index("sku")] ?? "" : "",
      price: Number((cells[index("price")] ?? "0").replace(/[^\d.-]/g, "") || 0),
      quantity: Math.trunc(Number((cells[index("quantity")] ?? "0").replace(/[^\d.-]/g, "") || 0)),
      description: index("description") >= 0 ? cells[index("description")] ?? "" : "",
    }));
    try {
      const result = await sellerBulkImportRequest(currentToken, {
        rows,
        matchBy: String(formData.get("matchBy")) === "sku" ? "sku" : "model",
        skipExisting: String(formData.get("skipExisting")) === "1",
      });
      if (result.failed.length > 0) {
        redirect(
          `/seller/bulk?error=${encodeURIComponent(
            `${result.failed.length} صف فشل. أول سبب: ${result.failed[0].reason}`,
          )}&created=${result.created}&skipped=${result.skipped}`,
        );
      }
      redirect(`/seller/bulk?ok=1&created=${result.created}&skipped=${result.skipped}`);
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/seller/bulk?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
  }

  return (
    <>
      <PageHeader title="تحميل المنتجات بالجملة" meta="استيراد وتصدير منتجات متجرك بملف CSV." />
      {params.error ? <ErrorNote>{params.error}</ErrorNote> : null}
      {params.ok ? (
        <Notice>
          تم الاستيراد: {params.created ?? "0"} منتج جديد، و{params.skipped ?? "0"} موجود بالفعل اتخطى.
        </Notice>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
        <h2 className="mb-3 text-sm font-semibold text-ink">تحميل المنتج بالجملة</h2>
        <form action={upload} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="mb-1 block text-xs text-muted">الملف (CSV)</span>
            <input name="file" type="file" accept=".csv,text/csv" className={input} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">عمود المطابقة</span>
            <select name="matchBy" defaultValue="model" className={input}>
              <option value="model">model</option>
              <option value="sku">sku</option>
            </select>
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm text-ink-soft">
            <input type="checkbox" name="skipExisting" value="1" defaultChecked className="size-4" />
            تحقق من المنتجات الموجودة
          </label>
          <div className="flex items-end">
            <button type="submit" className={btnPrimary}>
              استيراد
            </button>
          </div>
        </form>
        <p className="mt-3 text-xs text-muted">
          الأعمدة: name · model · sku · price · quantity · description. أول صف في الملف هو العناوين.
        </p>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
        <h2 className="mb-3 text-sm font-semibold text-ink">تصدير</h2>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/seller/bulk/download?type=export" className={btnSecondary}>
            تصدير منتجاتي
          </a>
          <a href="/seller/bulk/download?type=template" className={btnSecondary}>
            تحميل النموذج
          </a>
        </div>
      </section>
    </>
  );
}
