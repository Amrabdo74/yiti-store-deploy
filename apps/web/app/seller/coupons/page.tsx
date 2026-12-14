import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import {
  sellerCouponOptionsRequest,
  sellerCouponsRequest,
  sellerCreateCouponRequest,
  sellerDeleteCouponRequest,
} from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import {
  EmptyState,
  ErrorNote,
  Notice,
  PageHeader,
  StatusPill,
  btnPrimary,
  btnSecondary,
  fieldLabel,
  input,
  tableHead,
  tableWrap,
  td,
  th,
} from "../../admin/ui";

export const metadata: Metadata = { title: "كوبونات البائع" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string }> };

function day(value: string) {
  if (!value) return "—";
  const parsed = new Date(value.replace(" ", "T"));
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toISOString().slice(0, 10);
}

/** The shop's own coupons, in the old seller panel's columns and form order. */
export default async function SellerCouponsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { ok, error } = await searchParams;

  let items: Awaited<ReturnType<typeof sellerCouponsRequest>>["items"] = [];
  let options: Awaited<ReturnType<typeof sellerCouponOptionsRequest>> = { products: [], categories: [] };
  try {
    const [list, pickers] = await Promise.all([sellerCouponsRequest(token), sellerCouponOptionsRequest(token)]);
    items = list.items;
    options = pickers;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
    throw failure;
  }

  async function create(formData: FormData) {
    "use server";
    const currentToken = await vendorToken();
    if (!currentToken) redirect("/seller/login");
    const text = (key: string) => String(formData.get(key) ?? "").trim();
    const number = (key: string) => Number(text(key).replace(/[^\d.-]/g, "") || "0");
    const ids = (key: string) => formData.getAll(key).map((value) => Number(value)).filter((value) => Number.isInteger(value));
    try {
      await sellerCreateCouponRequest(currentToken, {
        name: text("name"),
        code: text("code"),
        type: text("type") === "F" ? "F" : "P",
        discount: number("discount"),
        total: number("total"),
        logged: text("logged") === "1",
        shipping: text("shipping") === "1",
        ...(text("dateStart") ? { dateStart: text("dateStart") } : {}),
        ...(text("dateEnd") ? { dateEnd: text("dateEnd") } : {}),
        usesTotal: number("usesTotal"),
        usesCustomer: number("usesCustomer"),
        status: text("status") === "1",
        productIds: ids("productIds"),
        categoryIds: ids("categoryIds"),
      });
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/seller/coupons?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    revalidatePath("/seller/coupons");
    redirect("/seller/coupons?ok=1");
  }

  async function remove(formData: FormData) {
    "use server";
    const currentToken = await vendorToken();
    if (!currentToken) redirect("/seller/login");
    const couponId = Number(formData.get("couponId"));
    if (!Number.isInteger(couponId)) return;
    try {
      await sellerDeleteCouponRequest(currentToken, couponId);
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/seller/coupons?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    revalidatePath("/seller/coupons");
    redirect("/seller/coupons?ok=1");
  }

  return (
    <>
      <PageHeader title="كوبونات البائع" meta={`${items.length} كوبون على متجرك.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      {items.length === 0 ? (
        <EmptyState>مفيش كوبونات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم القسيمة</th>
                <th className={th}>الكود</th>
                <th className={th}>خصم</th>
                <th className={th}>تاريخ البدء</th>
                <th className={th}>تاريخ الانتهاء</th>
                <th className={th}>الحالة</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.couponId}>
                  <td className={td} data-label="اسم القسيمة">{row.name || "—"}</td>
                  <td className={td} data-label="الكود" dir="ltr">{row.code}</td>
                  <td className={td} data-label="خصم" dir="ltr">{row.discount}</td>
                  <td className={td} data-label="تاريخ البدء" dir="ltr">{day(row.dateStart)}</td>
                  <td className={td} data-label="تاريخ الانتهاء" dir="ltr">{day(row.dateEnd)}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "مفعّل" : "موقوف"}</StatusPill>
                  </td>
                  <td className={td} data-label="الإجراء">
                    <form action={remove}>
                      <input type="hidden" name="couponId" value={row.couponId} />
                      <button type="submit" className="text-xs text-danger-700 hover:underline">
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

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة كوبون</h2>
        <form action={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className={fieldLabel}>اسم القسيمة</span>
            <input name="name" required maxLength={128} className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>الكود</span>
            <input name="code" required maxLength={20} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>النوع</span>
            <select name="type" defaultValue="P" className={input}>
              <option value="P">نسبة %</option>
              <option value="F">مبلغ ثابت</option>
            </select>
          </label>
          <label className="block">
            <span className={fieldLabel}>خصم</span>
            <input name="discount" type="number" step="0.01" min="0" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>إجمالي المبلغ</span>
            <input name="total" type="number" step="0.01" min="0" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>تسجيل دخول العميل</span>
            <select name="logged" defaultValue="0" className={input}>
              <option value="0">لا</option>
              <option value="1">نعم</option>
            </select>
          </label>
          <label className="block">
            <span className={fieldLabel}>شحن مجاني</span>
            <select name="shipping" defaultValue="0" className={input}>
              <option value="0">لا</option>
              <option value="1">نعم</option>
            </select>
          </label>
          <label className="block">
            <span className={fieldLabel}>تاريخ البدء</span>
            <input name="dateStart" type="date" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>تاريخ الانتهاء</span>
            <input name="dateEnd" type="date" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>الاستخدامات لكل كوبون</span>
            <input name="usesTotal" type="number" min="0" defaultValue={0} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>الاستخدامات لكل عميل</span>
            <input name="usesCustomer" type="number" min="0" defaultValue={0} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>الحالة</span>
            <select name="status" defaultValue="1" className={input}>
              <option value="1">مفعّل</option>
              <option value="0">موقوف</option>
            </select>
          </label>
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className={fieldLabel}>المنتجات</span>
            <select name="productIds" multiple size={6} className={input}>
              {options.products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name || `منتج ${product.id}`}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-muted">منتجاتك بس. سيبها فاضية لو الكوبون على كل المتجر.</span>
          </label>
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className={fieldLabel}>الفئة</span>
            <select name="categoryIds" multiple size={6} className={input}>
              {options.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-muted">الأقسام المسموح لك بيها بس.</span>
          </label>
          <div className="sm:col-span-2 lg:col-span-3">
            <button type="submit" className={btnPrimary}>
              متابعة
            </button>
          </div>
        </form>
      </section>

      <div>
        <a href="/seller" className={btnSecondary}>
          رجوع للوحة
        </a>
      </div>
    </>
  );
}
