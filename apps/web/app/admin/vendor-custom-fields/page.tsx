import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminAddVendorCustomField, adminDeleteVendorCustomField, adminState, adminVendorCustomFields } from "@/lib/api/admin";
import { EmptyState, ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "الحقول المخصصة للبائع" };
export const instant = false;

const LOCATIONS = ["المعلومات الشخصية", "معلومات البائع", "بيانات الدفع"];

type Props = { searchParams: Promise<{ ok?: string; error?: string }> };

/** الحقول المخصصة للبائع: the old five columns, its إضافة form and its حذف. */
export default async function AdminVendorCustomFieldsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  let items: Awaited<ReturnType<typeof adminVendorCustomFields>>["items"] = [];
  let choices: Awaited<ReturnType<typeof adminVendorCustomFields>>["choices"] = [];
  let failed = false;
  try {
    const data = await adminVendorCustomFields();
    items = data.items;
    choices = data.choices;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function add(formData: FormData) {
    "use server";
    try {
      await adminAddVendorCustomField({
        customFieldId: Number(formData.get("customFieldId") ?? 0),
        location: String(formData.get("location") ?? ""),
      });
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر إضافة الحقل.";
      redirect(`/admin/vendor-custom-fields?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/admin/vendor-custom-fields");
    redirect(`/admin/vendor-custom-fields?ok=${encodeURIComponent("تم الحفظ.")}`);
  }

  async function remove(formData: FormData) {
    "use server";
    try {
      await adminDeleteVendorCustomField(Number(formData.get("id") ?? 0));
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حذف الحقل.";
      redirect(`/admin/vendor-custom-fields?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/admin/vendor-custom-fields");
    redirect(`/admin/vendor-custom-fields?ok=${encodeURIComponent("تم الحذف.")}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="الحقول المخصصة للبائع" meta={`${items.length} حقل`} />
      {ok ? <Notice>{ok}</Notice> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={add} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface p-3">
        <label className="block">
          <span className={fieldLabel}>اسم الحقل المخصص للبائع</span>
          <select name="customFieldId" className={`${input} w-64`} required>
            <option value="">اختار الحقل</option>
            {choices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={fieldLabel}>الموقع</span>
          <select name="location" className={input} defaultValue={LOCATIONS[0]}>
            {LOCATIONS.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={btnPrimary}>
          إضافة
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة الحقول الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش حقول مخصصة للبائع لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم الحقل المخصص للبائع</th>
                <th className={th}>الموقع</th>
                <th className={th}>نوع</th>
                <th className={th}>ترتيب الفرز</th>
                <th className={th}>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td}>{row.name || `حقل ${row.customFieldId}`}</td>
                  <td className={td}>{row.location || "—"}</td>
                  <td className={td} dir="ltr">{row.type || "—"}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.sortOrder}</td>
                  <td className={td}>
                    <form action={remove}>
                      <input type="hidden" name="id" value={row.id} />
                      <button type="submit" className={btnSecondary}>
                        حذف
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
