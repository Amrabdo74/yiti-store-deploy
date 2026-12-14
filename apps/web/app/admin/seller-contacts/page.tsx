import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminDeleteSellerContact, adminSellerContacts, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, Notice, PageHeader, btnSecondary, input, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "رسائل العملاء" };
export const instant = false;

type Props = { searchParams: Promise<{ customer?: string; seller?: string; email?: string; dateAdded?: string; ok?: string; error?: string }> };

/** رسائل العملاء: the old six columns and its four filters. */
export default async function AdminSellerContactsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  const { customer, seller, email, dateAdded, ok, error } = await searchParams;

  let items: Awaited<ReturnType<typeof adminSellerContacts>>["items"] = [];
  let failed = false;
  try {
    items = (await adminSellerContacts({ customer, seller, email, dateAdded })).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function remove(formData: FormData) {
    "use server";
    try {
      await adminDeleteSellerContact(Number(formData.get("id") ?? 0));
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حذف الرسالة.";
      redirect(`/admin/seller-contacts?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/admin/seller-contacts");
    redirect(`/admin/seller-contacts?ok=${encodeURIComponent("تم الحذف.")}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="رسائل العملاء" meta={`${items.length} رسالة`} />
      {ok ? <Notice>{ok}</Notice> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form className="flex flex-wrap items-end gap-2" action="/admin/seller-contacts">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">اسم العميل</span>
          <input name="customer" defaultValue={customer ?? ""} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">اسم البائع</span>
          <input name="seller" defaultValue={seller ?? ""} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">عنوان البريد الإلكتروني للزبون</span>
          <input name="email" defaultValue={email ?? ""} dir="ltr" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">تاريخ الإضافة</span>
          <input name="dateAdded" type="date" defaultValue={dateAdded ?? ""} dir="ltr" className={input} />
        </label>
        <button type="submit" className={btnSecondary}>
          منقي
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة الرسائل الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش رسائل من العملاء.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم البائع</th>
                <th className={th}>اسم العميل</th>
                <th className={th}>عنوان البريد الإلكتروني للزبون</th>
                <th className={th}>رسالة</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td}>{row.sellerName || "—"}</td>
                  <td className={td}>{row.customerName || "—"}</td>
                  <td className={`${td} text-xs text-muted`} dir="ltr">{row.customerEmail || "—"}</td>
                  <td className={`${td} max-w-md`}>{row.message}</td>
                  <td className={`${td} whitespace-nowrap text-xs text-muted`} dir="ltr">{when(row.dateAdded)}</td>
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
