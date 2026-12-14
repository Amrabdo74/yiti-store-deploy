import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerProductsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, StatusPill, btnPrimary, btnSecondary, input, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "منتجاتي" };
export const instant = false;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** The seller's catalogue as PurpleTree holds it: their products, their state. */
export default async function SellerProductsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  const { q, page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof sellerProductsRequest>> | null = null;
  let failed = false;
  try {
    data = await sellerProductsRequest(token, { q, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    failed = true;
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / 25)) : 1;
  const rows = data?.items ?? [];
  const href = (next: number) =>
    `/seller/products?${new URLSearchParams({ ...(q ? { q } : {}), page: String(next) }).toString()}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="منتجاتي"
        meta={data ? `${data.total.toLocaleString("en-OM")} منتج` : undefined}
        action={
          <span className="flex items-center gap-2">
            <Link href="/seller/products/new" className={btnPrimary}>منتج جديد</Link>
            <Link href="/seller" className={btnSecondary}>متجري</Link>
          </span>
        }
      />

      <form className="flex flex-wrap items-end gap-2" action="/seller/products">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">بحث بالاسم</span>
          <input name="q" defaultValue={q ?? ""} className={input} />
        </label>
        <button type="submit" className={btnSecondary}>بحث</button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة منتجات المتجر الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش منتجات في متجرك لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الصورة</th>
                <th className={th}>اسم المنتج</th>
                <th className={th}>نموذج</th>
                <th className={th}>السعر</th>
                <th className={th}>الكمية</th>
                <th className={th}>الحالة</th>
                <th className={th}>تمت الموافقة</th>
                <th className={th}>المنتج المميز للكاروسيل</th>
                <th className={th}>المنتج المميز لصفحة الفئة</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.productId} className={trHover}>
                  <td className={td}>
                    {row.image ? (
                      <img src={row.image} alt="" className="h-10 w-10 rounded object-cover" />
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </td>
                  <td className={td}>
                    <Link href={`/product/${row.productId}`} className="font-medium text-brand-800 hover:underline">
                      {row.name || `منتج #${row.productId}`}
                    </Link>
                  </td>
                  <td className={`${td} text-xs text-muted`} dir="ltr">{row.model || "—"}</td>
                  <td className={td}>{money(row.price)}</td>
                  <td className={td}>{row.quantity > 0 ? row.quantity : "نافد"}</td>
                  <td className={td}>
                    {row.enabled ? <StatusPill tone="ok">معروض</StatusPill> : <StatusPill tone="neutral">متوقف</StatusPill>}
                  </td>
                  <td className={td}>
                    {row.approved ? <StatusPill tone="ok">تمت الموافقة</StatusPill> : <StatusPill tone="warn">مستني موافقة</StatusPill>}
                  </td>
                  <td className={td}>{row.featured ? "نعم" : "لا"}</td>
                  <td className={td}>{row.categoryFeatured ? "نعم" : "لا"}</td>
                  <td className={td}>
                    {/* The old screen's تحرير opens the product form; this panel has no edit route yet, so it
                        opens the product itself rather than a link that 404s. */}
                    <Link href={`/product/${row.productId}`} className="text-brand-800 hover:underline">
                      عرض
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          {current > 1 ? <Link href={href(current - 1)} className={btnSecondary}>السابق</Link> : <span />}
          <span className="text-xs text-muted">صفحة {current} من {pages}</span>
          {current < pages ? <Link href={href(current + 1)} className={btnSecondary}>التالي</Link> : <span />}
        </div>
      ) : null}
    </div>
  );
}
