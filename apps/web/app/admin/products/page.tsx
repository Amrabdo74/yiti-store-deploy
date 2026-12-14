import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminDeleteProducts, adminProducts, adminState } from "@/lib/api/admin";
import { DeleteSelectedButton } from "./delete-selected";
import { SelectAllBox } from "./select-all";
import {
  EmptyState,
  ErrorNote,
  MobileRow,
  Notice,
  PageHeader,
  StatusPill,
  btnPrimary,
  btnSecondary,
  flagTone,
  input,
  tableHead,
  tableWrap,
  td,
  th,
  trHover,
} from "../ui";

export const metadata: Metadata = { title: "المنتجات" };
export const instant = false;

/** Hotlinked from the old store's own image directory; nothing is copied. */
function imageUrl(path: string | null): string | null {
  if (!path) return null;
  const base = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? "").replace(/\/+$/, "");
  if (!base) return null;
  if (path.startsWith("http")) return path;
  return `${base}/${path.replace(/^\/+/, "")}`;
}


type Props = { searchParams: Promise<{ q?: string; page?: string; deleted?: string; error?: string }> };

export default async function AdminProductsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { q, page, deleted, error } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: { rows: Awaited<ReturnType<typeof adminProducts>>["rows"]; total: number } | null = null;
  let failed = false;
  try {
    data = await adminProducts({ q, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function removeSelected(formData: FormData) {
    "use server";
    const ids = formData
      .getAll("selected")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0);
    if (ids.length === 0) redirect("/admin/products?error=empty");
    let removed = 0;
    try {
      const result = await adminDeleteProducts(ids);
      removed = result.removed;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
      redirect("/admin/products?error=delete");
    }
    // Outside the try: redirect() throws, and a caught redirect hides a real delete.
    redirect(`/admin/products?deleted=${removed}`);
  }

  const perPage = 25;
  const pages = data ? Math.max(1, Math.ceil(data.total / perPage)) : 1;
  const rows = data?.rows ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="المنتجات"
        meta={data ? `${data.total} منتج` : "—"}
        action={
          <>
            <form action="/admin/products" className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
              <input
                name="q"
                defaultValue={q ?? ""}
                placeholder="اسم المنتج أو الكود"
                className={`${input} sm:w-64`}
              />
              <button type="submit" className={btnSecondary}>
                بحث
              </button>
            </form>
            <DeleteSelectedButton formId="products-form" />
            <Link href="/admin/products/new" className={btnPrimary}>
              منتج جديد
            </Link>
          </>
        }
      />

      {failed ? <ErrorNote>تعذّر تحميل المنتجات. جرّب تحديث الصفحة.</ErrorNote> : null}
      {deleted ? <Notice>تم حذف {deleted} منتج.</Notice> : null}
      {error === "empty" ? <Notice>اختار منتج واحد على الأقل.</Notice> : null}
      {error === "delete" ? <Notice>تعذّر حذف المنتجات المختارة.</Notice> : null}

      {data && rows.length === 0 ? (
        <EmptyState>{q ? `مفيش منتجات مطابقة لـ«${q}».` : "مفيش منتجات لسه."}</EmptyState>
      ) : null}

      {rows.length > 0 ? (
        <>
          <ul className="grid gap-2 md:hidden">
            {rows.map((row) => (
              <MobileRow
                key={row.id}
                href={`/admin/products/${row.id}`}
                title={row.name || `منتج ${row.id}`}
                right={`${row.price.toFixed(3)} ر.ع.`}
                fields={[
                  { label: "الكود", value: <span dir="ltr">{row.model || "—"}</span> },
                  { label: "المخزون", value: row.quantity },
                  { label: "الحالة", value: <StatusPill tone={flagTone(row.status)}>{row.status ? "مفعّل" : "موقوف"}</StatusPill> },
                ]}
              />
            ))}
          </ul>

          <form id="products-form" action={removeSelected} className={`hidden md:block ${tableWrap}`}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  {/* The old list's checkbox column and its select-all box. */}
                  <th className={`${th} w-10`}>
                    <SelectAllBox />
                  </th>
                  <th className={th}>الصورة</th>
                  <th className={th}>اسم المنتج</th>
                  <th className={`${th} text-start`}>السعر</th>
                  <th className={th}>Categories</th>
                  <th className={`${th} text-start`}>الكمية</th>
                  <th className={th}>الحالة</th>
                  <th className={`${th} w-16`}>تحرير</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.id} className={trHover}>
                    <td className={td}>
                      <input type="checkbox" name="selected" value={row.id} aria-label={`اختيار ${row.name}`} />
                    </td>
                    <td className={td} data-label="الصورة">
                      {row.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl(row.image) ?? ""} alt="" className="size-10 rounded object-cover" />
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                    <td className={td} data-label="اسم المنتج">
                      <Link href={`/admin/products/${row.id}`} className="block max-w-[420px] truncate font-medium text-brand-700 hover:underline">
                        {row.name || "—"}
                      </Link>
                    </td>
                    <td className={`${td} whitespace-nowrap font-medium text-ink`} data-label="السعر">{row.price.toFixed(3)} ر.ع.</td>
                    <td className={`${td} text-xs text-ink-soft`} data-label="Categories">
                      {row.categories.length > 0 ? row.categories.join(" · ") : "—"}
                    </td>
                    <td className={`${td} text-ink-soft`} data-label="الكمية">{row.quantity}</td>
                    <td className={td} data-label="الحالة">
                      <StatusPill tone={flagTone(row.status)}>{row.status ? "مفعّل" : "موقوف"}</StatusPill>
                    </td>
                    <td className={td}>
                      <Link href={`/admin/products/${row.id}`} className="text-xs text-brand-700 hover:underline">
                        تحرير
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </form>
        </>
      ) : null}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm text-ink-soft">
          <span className="text-xs text-muted">
            صفحة {current} من {pages}
          </span>
          <div className="flex gap-2">
            {current > 1 ? (
              <Link className={btnSecondary} href={`/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), page: String(current - 1) }).toString()}`}>
                السابق
              </Link>
            ) : null}
            {current < pages ? (
              <Link className={btnPrimary} href={`/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), page: String(current + 1) }).toString()}`}>
                التالي
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
