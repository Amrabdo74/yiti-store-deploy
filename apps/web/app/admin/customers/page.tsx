import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCustomers, adminState } from "@/lib/api/admin";
import {
  EmptyState,
  ErrorNote,
  MobileRow,
  PageHeader,
  StatusPill,
  btnPrimary,
  btnSecondary,
  input,
  tableHead,
  tableWrap,
  td,
  th,
  trHover,
  when,
} from "../ui";

export const metadata: Metadata = { title: "العملاء" };
export const instant = false;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** Customers as the store knows them, with what each one has spent. */
export default async function AdminCustomersPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { q, page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof adminCustomers>> | null = null;
  let failed = false;
  try {
    data = await adminCustomers({ q, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  const perPage = 25;
  const pages = data ? Math.max(1, Math.ceil(data.total / perPage)) : 1;
  const rows = data?.rows ?? [];
  const search = (nextPage: number) =>
    `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(nextPage) }).toString()}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="العملاء"
        meta={data ? `${data.total} عميل` : "—"}
        action={
          <form action="/admin/customers" className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="الاسم أو البريد أو الهاتف أو رقم العميل"
              className={`${input} sm:w-72`}
            />
            <button type="submit" className={btnSecondary}>
              بحث
            </button>
          </form>
        }
      />

      {failed ? <ErrorNote>تعذّر تحميل العملاء. جرّب تحديث الصفحة.</ErrorNote> : null}

      {data && rows.length === 0 ? (
        <EmptyState>{q ? "مفيش عملاء مطابقين للبحث ده." : "مفيش عملاء لسه."}</EmptyState>
      ) : null}

      {rows.length > 0 ? (
        <>
          <ul className="grid gap-2 md:hidden">
            {rows.map((row) => (
              <MobileRow
                key={row.id}
                href={`/admin/customers/${row.id}`}
                title={row.name || `عميل #${row.id}`}
                right={money(row.spent)}
                fields={[
                  { label: "الطلبات", value: row.orders },
                  { label: "الهاتف", value: <span dir="ltr">{row.telephone || "—"}</span> },
                  { label: "سُجّل في", value: <span dir="ltr">{when(row.dateAdded)}</span> },
                  {
                    label: "الحساب",
                    value: (
                      <StatusPill tone={row.status ? "ok" : "neutral"}>
                        {row.status ? "مفعّل" : "موقوف"}
                      </StatusPill>
                    ),
                  },
                ]}
              />
            ))}
          </ul>

          <div className={`hidden md:block ${tableWrap}`}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>اسم العميل</th>
                  <th className={th}>البريد الالكتروني</th>
                  <th className={th}>مجموعة العميل</th>
                  <th className={th}>الحالة</th>
                  <th className={th}>آي بي</th>
                  <th className={th}>تاريخ الاضافة</th>
                  <th className={th}>تحرير</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={`border-b border-line last:border-b-0 ${trHover}`}>
                    <td className={td} data-label="اسم العميل">
                      <span className="flex min-w-0 items-baseline gap-1.5">
                        <Link
                          href={`/admin/customers/${row.id}`}
                          className="min-w-0 truncate text-sm font-medium text-brand-700 hover:underline"
                          dir="auto"
                        >
                          {row.name || `عميل #${row.id}`}
                        </Link>
                        <span className="shrink-0 text-xs text-muted" dir="ltr">#{row.id}</span>
                      </span>
                    </td>
                    <td className={`${td} max-w-[220px] truncate text-ink-soft`} dir="ltr" data-label="البريد الالكتروني">
                      {row.email || "—"}
                    </td>
                    <td className={`${td} whitespace-nowrap text-ink-soft`} data-label="مجموعة العميل">{row.groupName || "—"}</td>
                    <td className={td} data-label="الحالة">
                      <StatusPill tone={row.status ? "ok" : "neutral"}>
                        {row.status ? "مفعّل" : "موقوف"}
                      </StatusPill>
                    </td>
                    <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="آي بي">{row.ip || "—"}</td>
                    <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الاضافة">
                      {when(row.dateAdded)}
                    </td>
                    <td className={td} data-label="تحرير">
                      <Link href={`/admin/customers/${row.id}`} className="text-xs text-brand-700 hover:underline">
                        تحرير
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm text-ink-soft">
          <span className="text-xs text-muted">
            صفحة {current} من {pages}
          </span>
          <div className="flex gap-2">
            {current > 1 ? (
              <Link className={btnSecondary} href={search(current - 1)}>
                السابق
              </Link>
            ) : null}
            {current < pages ? (
              <Link className={btnPrimary} href={search(current + 1)}>
                التالي
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
