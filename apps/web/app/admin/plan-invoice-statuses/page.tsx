import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import {
  adminDeletePlanInvoiceStatus,
  adminLanguages,
  adminPlanInvoiceStatuses,
  adminSavePlanInvoiceStatus,
  adminState,
} from "@/lib/api/admin";
import { EmptyState, ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "حالات فواتير الخطط" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string }> };

/**
 * حالات فواتير الخطط.
 *
 * The old screen names a status once per language, in tabs across the top of the form, and every row's
 * عمل carries a حذف beside its تحرير. Both are here; the tabs are drawn as one field per language.
 */
export default async function AdminPlanInvoiceStatusesPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  let items: Awaited<ReturnType<typeof adminPlanInvoiceStatuses>>["items"] = [];
  let languages: { id: number; name: string }[] = [];
  let failed = false;
  try {
    const [list, langs] = await Promise.all([adminPlanInvoiceStatuses(), adminLanguages()]);
    items = list.items;
    languages = langs.rows.filter((row) => row.status).map((row) => ({ id: row.id, name: row.name }));
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }
  if (languages.length === 0) languages = [{ id: 1, name: "العربية" }];

  async function save(formData: FormData) {
    "use server";
    const id = Number(formData.get("id") ?? 0);
    const names = languages
      .map((language) => ({
        languageId: language.id,
        name: String(formData.get(`name_${language.id}`) ?? "").trim(),
      }))
      .filter((entry) => entry.name);
    if (names.length === 0) {
      redirect(`/admin/plan-invoice-statuses?error=${encodeURIComponent("اكتب اسم الحالة.")}`);
    }
    const primary = names[0];
    try {
      await adminSavePlanInvoiceStatus({
        ...(Number.isInteger(id) && id > 0 ? { id } : {}),
        name: primary.name,
        languageId: primary.languageId,
        names,
      });
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حفظ الحالة.";
      redirect(`/admin/plan-invoice-statuses?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/admin/plan-invoice-statuses");
    redirect(`/admin/plan-invoice-statuses?ok=${encodeURIComponent("تم الحفظ.")}`);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id") ?? 0);
    try {
      await adminDeletePlanInvoiceStatus(id);
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حذف الحالة.";
      redirect(`/admin/plan-invoice-statuses?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/admin/plan-invoice-statuses");
    redirect(`/admin/plan-invoice-statuses?ok=${encodeURIComponent("تم الحذف.")}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="حالات فواتير الخطط" meta={`${items.length} حالة`} />
      {ok ? <Notice>{ok}</Notice> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={save} className="space-y-3 rounded-xl border border-line bg-surface p-3">
        <h2 className="text-sm font-semibold text-ink">إضافة حالة جديدة</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {languages.map((language) => (
            <label key={language.id} className="block">
              <span className={fieldLabel}>{language.name}</span>
              <input name={`name_${language.id}`} className={input} />
            </label>
          ))}
        </div>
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
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={save} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={item.id} />
                        {languages.map((language) => (
                          <label key={language.id} className="block">
                            <span className="mb-1 block text-[11px] text-muted">{language.name}</span>
                            <input
                              name={`name_${language.id}`}
                              defaultValue={language.id === 1 ? item.name : ""}
                              className={`${input} w-40`}
                            />
                          </label>
                        ))}
                        <button type="submit" className={btnPrimary}>
                          حفظ
                        </button>
                      </form>
                      <form action={remove}>
                        <input type="hidden" name="id" value={item.id} />
                        <button type="submit" className={btnSecondary}>
                          حذف
                        </button>
                      </form>
                    </div>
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
