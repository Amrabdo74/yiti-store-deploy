import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminProducts, adminState } from "@/lib/api/admin";

export const metadata: Metadata = { title: "المنتجات" };
export const instant = false;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function AdminProductsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { q, page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: { rows: Awaited<ReturnType<typeof adminProducts>>["rows"]; total: number } | null = null;
  let failed = false;
  try {
    data = await adminProducts({ q, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  const perPage = 25;
  const pages = data ? Math.max(1, Math.ceil(data.total / perPage)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">المنتجات</h1>
          <p className="mt-1 text-sm text-muted">{data ? `${data.total} منتج` : "تعذّر قراءة المنتجات"}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/products/new" className="rounded-[var(--radius-card)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800">
            منتج جديد
          </Link>
        </div>
        <form action="/admin/products" className="flex items-center gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="اسم المنتج أو الكود"
            className="w-64 rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm hover:bg-canvas">
            بحث
          </button>
        </form>
      </div>

      {failed ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          تعذّر تحميل المنتجات. جرّب تحديث الصفحة.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-canvas text-xs text-muted">
            <tr>
              <th className="px-4 py-2.5 text-start font-medium">المنتج</th>
              <th className="px-4 py-2.5 text-start font-medium">الكود</th>
              <th className="px-4 py-2.5 text-start font-medium">السعر</th>
              <th className="px-4 py-2.5 text-start font-medium">المخزون</th>
              <th className="px-4 py-2.5 text-start font-medium">الحالة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(data?.rows ?? []).map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-2.5 text-ink">
                  <Link href={`/admin/products/${row.id}`} className="block max-w-[420px] truncate text-brand-700 hover:underline">
                    {row.name || "—"}
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-ink-soft">{row.model}</td>
                <td className="whitespace-nowrap px-4 py-2.5 font-medium text-ink">{row.price.toFixed(3)} ر.ع.</td>
                <td className="px-4 py-2.5 text-ink-soft">{row.quantity}</td>
                <td className="px-4 py-2.5">
                  <span className={row.status ? "text-brand-700" : "text-muted"}>
                    {row.status ? "مفعّل" : "موقوف"}
                  </span>
                </td>
              </tr>
            ))}
            {data && data.rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted">مفيش منتجات مطابقة.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm text-ink-soft">
          <span>صفحة {current} من {pages}</span>
          <div className="flex gap-2">
            {current > 1 ? (
              <Link className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-1.5" href={`/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), page: String(current - 1) }).toString()}`}>السابق</Link>
            ) : null}
            {current < pages ? (
              <Link className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-1.5" href={`/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), page: String(current + 1) }).toString()}`}>التالي</Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
