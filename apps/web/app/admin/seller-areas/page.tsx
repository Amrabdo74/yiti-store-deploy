import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminDeleteSellerArea, adminSaveSellerArea, adminSellerAreas, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, Notice, PageHeader, StatusPill, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "مناطق البائع" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string }> };

/** مناطق البائع: the old four columns, its إضافة form and its حذف. */
export default async function AdminSellerAreasPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  let items: Awaited<ReturnType<typeof adminSellerAreas>>["items"] = [];
  let failed = false;
  try {
    items = (await adminSellerAreas()).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function save(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    const id = Number(formData.get("id") ?? 0);
    if (!name) redirect(`/admin/seller-areas?error=${encodeURIComponent("اكتب اسم المنطقة.")}`);
    try {
      await adminSaveSellerArea({
        ...(Number.isInteger(id) && id > 0 ? { id } : {}),
        name,
        sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
        status: formData.get("status") !== "off",
      });
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حفظ المنطقة.";
      redirect(`/admin/seller-areas?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/admin/seller-areas");
    redirect(`/admin/seller-areas?ok=${encodeURIComponent("تم الحفظ.")}`);
  }

  async function remove(formData: FormData) {
    "use server";
    try {
      await adminDeleteSellerArea(Number(formData.get("id") ?? 0));
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حذف المنطقة.";
      redirect(`/admin/seller-areas?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/admin/seller-areas");
    redirect(`/admin/seller-areas?ok=${encodeURIComponent("تم الحذف.")}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="مناطق البائع" meta={`${items.length} منطقة`} />
      {ok ? <Notice>{ok}</Notice> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={save} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface p-3">
        <label className="block">
          <span className={fieldLabel}>اسم منطقة البائع</span>
          <input name="name" className={`${input} w-56`} required />
        </label>
        <label className="block">
          <span className={fieldLabel}>امر ترتيب</span>
          <input name="sortOrder" type="number" defaultValue={0} dir="ltr" className={`${input} w-24`} />
        </label>
        <label className="block">
          <span className={fieldLabel}>الحالة</span>
          <select name="status" defaultValue="on" className={input}>
            <option value="on">ممكّن</option>
            <option value="off">معطّل</option>
          </select>
        </label>
        <button type="submit" className={btnPrimary}>
          إضافة
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة المناطق الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش مناطق مسجلة لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم منطقة البائع</th>
                <th className={th}>امر ترتيب</th>
                <th className={th}>الحالة</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td}>{row.name || `منطقة ${row.id}`}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.sortOrder}</td>
                  <td className={td}>
                    <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "ممكّن" : "معطّل"}</StatusPill>
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={save} className="flex items-end gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} className={`${input} w-40`} />
                        <input name="sortOrder" type="number" defaultValue={row.sortOrder} dir="ltr" className={`${input} w-20`} />
                        <select name="status" defaultValue={row.status ? "on" : "off"} className={input}>
                          <option value="on">ممكّن</option>
                          <option value="off">معطّل</option>
                        </select>
                        <button type="submit" className={btnPrimary}>
                          حفظ
                        </button>
                      </form>
                      <form action={remove}>
                        <input type="hidden" name="id" value={row.id} />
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
