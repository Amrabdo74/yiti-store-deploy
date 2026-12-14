import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import {
  sellerCreateOptionRequest,
  sellerDeleteOptionRequest,
  sellerOptionsRequest,
  sellerUpdateOptionRequest,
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
import { OptionValueRows } from "./value-rows";

export const metadata: Metadata = { title: "خيارات المنتج" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string; edit?: string }> };

const typeLabels: Record<string, string> = {
  select: "قائمة منسدلة",
  radio: "أزرار اختيار",
  checkbox: "مربعات اختيار",
  text: "نص",
  textarea: "نص طويل",
  file: "ملف",
  date: "تاريخ",
  time: "وقت",
  datetime: "تاريخ ووقت",
};

/** The options this shop owns — the old panel's خيارات المنتج, add and edit and delete. */
export default async function SellerOptionsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { ok, error, edit } = await searchParams;

  let items: Awaited<ReturnType<typeof sellerOptionsRequest>>["items"] = [];
  let languages: Awaited<ReturnType<typeof sellerOptionsRequest>>["languages"] = [];
  let types: Awaited<ReturnType<typeof sellerOptionsRequest>>["types"] = [];
  try {
    const list = await sellerOptionsRequest(token);
    items = list.items;
    languages = list.languages;
    types = list.types;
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

    const values = new Map<
      number,
      { id?: number; image: string; sortOrder: number; names: { languageId: number; name: string }[] }
    >();
    for (const [key, raw] of formData.entries()) {
      const match = key.match(/^value_(\d+)_(name_(\d+)|image|sort|id)$/);
      if (!match) continue;
      const index = Number(match[1]);
      const row = values.get(index) ?? { image: "", sortOrder: 0, names: [] };
      if (match[3]) row.names.push({ languageId: Number(match[3]), name: String(raw ?? "") });
      else if (match[2] === "image") row.image = String(raw ?? "");
      else if (match[2] === "id") row.id = Number(raw ?? 0) || undefined;
      else row.sortOrder = Number(raw ?? 0) || 0;
      values.set(index, row);
    }

    const payload = {
      type: String(formData.get("type") ?? "select"),
      sortOrder: Number(String(formData.get("sortOrder") ?? "0")) || 0,
      names,
      values: [...values.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, row]) => ({ ...row, names: row.names.filter((entry) => entry.name.trim() !== "") }))
        .filter((row) => row.names.length > 0),
    };
    try {
      if (id > 0) await sellerUpdateOptionRequest(current, id, payload);
      else await sellerCreateOptionRequest(current, payload);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      const message = failure instanceof ApiError && failure.message ? failure.message : "تعذّر حفظ الخيار.";
      redirect(`/seller/options?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/seller/options");
    redirect("/seller/options?ok=1");
  }

  async function remove(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const id = Number(String(formData.get("id") ?? "0")) || 0;
    try {
      await sellerDeleteOptionRequest(current, id);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      const message = failure instanceof ApiError && failure.message ? failure.message : "تعذّر حذف الخيار.";
      redirect(`/seller/options?error=${encodeURIComponent(message)}`);
    }
    revalidatePath("/seller/options");
    redirect("/seller/options?ok=2");
  }

  return (
    <>
      <PageHeader title="خيارات المنتج" meta={`${items.length} خيار مسجل على متجرك.`} />
      {ok ? <Notice>{ok === "2" ? "تم حذف الخيار." : "تم حفظ الخيار."}</Notice> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={save} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">{editing ? "تعديل خيار" : "إضافة خيار"}</h2>
        <input type="hidden" name="id" value={editing?.id ?? 0} />
        <div className="grid gap-3 sm:grid-cols-2">
          {languages.map((language) => (
            <label key={language.language_id} className="block space-y-1">
              <span className={fieldLabel}>الاسم ({language.name})</span>
              <input
                type="text"
                name={`name_${language.language_id}`}
                defaultValue={editing?.names?.find((row) => row.languageId === language.language_id)?.name ?? ""}
                className={input}
                maxLength={128}
              />
            </label>
          ))}
          <label className="block space-y-1">
            <span className={fieldLabel}>النوع</span>
            <select name="type" defaultValue={editing?.type ?? "select"} className={input}>
              {types.map((type) => (
                <option key={type} value={type}>
                  {typeLabels[type] ?? type}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input type="number" name="sortOrder" defaultValue={editing?.sortOrder ?? 0} className={input} dir="ltr" />
          </label>
        </div>
        <div className="space-y-2">
          <p className={fieldLabel}>قيم الخيار</p>
          <OptionValueRows languages={languages} initial={editing?.values ?? []} />
        </div>
        <div className="flex gap-2">
          <button type="submit" className={btnPrimary}>
            {editing ? "حفظ التعديل" : "إضافة"}
          </button>
          {editing ? (
            <Link href="/seller/options" className={btnSecondary}>
              إلغاء
            </Link>
          ) : null}
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState>مفيش خيارات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم الخيار</th>
                <th className={th}>النوع</th>
                <th className={th}>القيم</th>
                <th className={th}>ترتيب الفرز</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="اسم الخيار">{row.name}</td>
                  <td className={td} data-label="النوع">{typeLabels[row.type] ?? row.type}</td>
                  <td className={td} data-label="القيم">{row.values.length}</td>
                  <td className={td} data-label="ترتيب الفرز" dir="ltr">{row.sortOrder}</td>
                  <td className={td} data-label="الإجراء">
                    <div className="flex items-center gap-2">
                      <Link href={`/seller/options?edit=${row.id}`} className={btnSecondary}>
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
