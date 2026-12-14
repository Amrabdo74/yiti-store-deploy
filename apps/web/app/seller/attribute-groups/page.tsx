import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import {
  sellerAttributesRequest,
  sellerAttributeGroupsRequest,
  sellerCreateAttributeGroupRequest,
  sellerDeleteAttributeGroupRequest,
  sellerUpdateAttributeGroupRequest,
} from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import {
  EmptyState,
  ErrorNote,
  Notice,
  PageHeader,
  btnPrimary,
  btnSecondary,
  fieldLabel,
  input,
  tableHead,
  tableWrap,
  td,
  th,
} from "../../admin/ui";

export const metadata: Metadata = { title: "أنواع مواصفات" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string; edit?: string }> };

/** The attribute groups this shop owns — the old panel's أنواع مواصفات, add and edit and delete. */
export default async function SellerAttributeGroupsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { ok, error, edit } = await searchParams;

  let items: Awaited<ReturnType<typeof sellerAttributeGroupsRequest>>["items"] = [];
  let languages: Awaited<ReturnType<typeof sellerAttributesRequest>>["languages"] = [];
  try {
    const [list, form] = await Promise.all([sellerAttributeGroupsRequest(token), sellerAttributesRequest(token)]);
    items = list.items;
    languages = form.languages;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
    throw failure;
  }

  const editing = edit ? items.find((row) => String(row.id) === edit) : undefined;

  async function save(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const id = Number(String(formData.get("id") ?? "0")) || 0;
    const names = [...formData.entries()]
      .filter(([key]) => key.startsWith("name_"))
      .map(([key, value]) => ({ languageId: Number(key.slice(5)), name: String(value ?? "") }))
      .filter((row) => Number.isInteger(row.languageId) && row.languageId > 0);
    const payload = { sortOrder: Number(String(formData.get("sortOrder") ?? "0")) || 0, names };
    try {
      if (id > 0) await sellerUpdateAttributeGroupRequest(current, id, payload);
      else await sellerCreateAttributeGroupRequest(current, payload);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      const message = failure instanceof ApiError && failure.message ? failure.message : "تعذّر حفظ النوع.";
      redirect(`/seller/attribute-groups?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/seller/attribute-groups");
    revalidatePath("/seller/attributes");
    redirect("/seller/attribute-groups?ok=1");
  }

  async function remove(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const id = Number(String(formData.get("id") ?? "0")) || 0;
    try {
      await sellerDeleteAttributeGroupRequest(current, id);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      const message = failure instanceof ApiError && failure.message ? failure.message : "تعذّر حذف النوع.";
      redirect(`/seller/attribute-groups?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/seller/attribute-groups");
    revalidatePath("/seller/attributes");
    redirect("/seller/attribute-groups?ok=2");
  }

  return (
    <>
      <PageHeader title="أنواع مواصفات" meta={`${items.length} نوع مسجل على متجرك.`} />
      {ok ? <Notice>{ok === "2" ? "تم حذف النوع." : "تم حفظ النوع."}</Notice> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={save} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">{editing ? "تعديل نوع" : "إضافة نوع"}</h2>
        <input type="hidden" name="id" value={editing?.id ?? 0} />
        <div className="grid gap-3 sm:grid-cols-2">
          {languages.map((language) => (
            <label key={language.language_id} className="block space-y-1">
              <span className={fieldLabel}>الاسم ({language.name})</span>
              <input type="text" name={`name_${language.language_id}`} defaultValue={editing?.name ?? ""} className={input} maxLength={64} />
            </label>
          ))}
          <label className="block space-y-1">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input type="number" name="sortOrder" defaultValue={0} className={input} dir="ltr" />
          </label>
        </div>
        <div className="flex gap-2">
          <button type="submit" className={btnPrimary}>
            {editing ? "حفظ التعديل" : "إضافة"}
          </button>
          {editing ? (
            <Link href="/seller/attribute-groups" className={btnSecondary}>
              إلغاء
            </Link>
          ) : null}
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState>مفيش أنواع مواصفات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>النوع</th>
                <th className={th}>المعرّف</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="النوع">{row.name}</td>
                  <td className={td} data-label="المعرّف" dir="ltr">{row.id}</td>
                  <td className={td} data-label="الإجراء">
                    <div className="flex items-center gap-2">
                      <Link href={`/seller/attribute-groups?edit=${row.id}`} className={btnSecondary}>
                        تعديل
                      </Link>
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
    </>
  );
}
