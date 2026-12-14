import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminPlanInvoiceStatuses, adminSavePlanInvoiceStatus, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "حالات فواتير الخطط" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string }> };

/** حالات فواتير الخطط: the plan invoice statuses in the old screen's four columns. */
export default async function AdminPlanInvoiceStatusesPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  let items: Awaited<ReturnType<typeof adminPlanInvoiceStatuses>>["items"] = [];
  let failed = false;
  try {
    items = (await adminPlanInvoiceStatuses()).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function save(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    const id = Number(formData.get("id") ?? 0);
    if (!name) redirect(`/admin/plan-invoice-statuses?error=${encodeURIComponent("اكتب اسم الحالة.")}`);
    try {
      await adminSavePlanInvoiceStatus(Number.isInteger(id) && id > 0 ? { id, name } : { name });
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حفظ الحالة.";
      redirect(`/admin/plan-invoice-statuses?error=${encodeURIComponent(message)}`);
    }
    redirect(`/admin/plan-invoice-statuses?ok=${encodeURIComponent("تم الحفظ.")}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="حالات فواتير الخطط" meta={`${items.length} حالة`} />
      {ok ? <Notice>{ok}</Notice> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={save} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface p-3">
        <label className="block">
          <span className={fieldLabel}>اسم الحالة</span>
          <input name="name" className={`${input} w-56`} required />
        </label>
        <button type="submit" className={btnPrimary}>
          إضافة
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة الحالات الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش حالات مسجلة لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم الحالة</th>
                <th className={th}>تاريخ الإنشاء</th>
                <th className={th}>تاريخ معدل</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className={td}>{item.name || `حالة ${item.id}`}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">
                    {item.createdAt || "—"}
                  </td>
                  <td className={`${td} tabular-nums`} dir="ltr">
                    {item.modifiedAt || "—"}
                  </td>
                  <td className={td}>
                    <form action={save} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={item.id} />
                      <input name="name" defaultValue={item.name} className={`${input} w-40`} />
                      <button type="submit" className={btnPrimary}>
                        حفظ
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
