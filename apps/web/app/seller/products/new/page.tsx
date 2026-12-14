import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerCreateProductRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../../admin/ui";

export const metadata: Metadata = { title: "منتج جديد" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string }> };

const MESSAGES: Record<string, string> = {
  "1": "اكتب اسم المنتج.",
  "2": "السعر مش صحيح.",
  "3": "المخزون لازم يكون رقم صحيح.",
  "4": "إضافة المنتجات مقفولة مؤقتًا في البيئة دي.",
  "5": "تعذّر حفظ المنتج. جرّب تاني.",
};

/** Adding a product, the seller side of the admin's own product form. */
export default async function NewSellerProductPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  const { error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");

    const name = String(formData.get("name") ?? "").trim();
    const price = Number(String(formData.get("price") ?? "0").replace(",", "."));
    const quantity = Number(formData.get("quantity") ?? 0);

    if (name.length < 2) redirect("/seller/products/new?error=1");
    if (!Number.isFinite(price) || price < 0) redirect("/seller/products/new?error=2");
    if (!Number.isInteger(quantity) || quantity < 0) redirect("/seller/products/new?error=3");

    try {
      await sellerCreateProductRequest(current, {
        name,
        description: String(formData.get("description") ?? "").trim(),
        model: String(formData.get("model") ?? "").trim(),
        sku: String(formData.get("sku") ?? "").trim(),
        price,
        quantity,
        metaTitle: String(formData.get("meta_title") ?? "").trim(),
        metaDescription: String(formData.get("meta_description") ?? "").trim(),
        metaKeyword: String(formData.get("meta_keyword") ?? "").trim(),
        rewardPoints: Number(formData.get("reward_points") ?? 0) || 0,
      });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      if (failure instanceof ApiError && failure.code === "writes_disabled") redirect("/seller/products/new?error=4");
      redirect("/seller/products/new?error=5");
    }
    redirect("/seller/products");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="منتج جديد"
        meta="المنتج بيتسجل باسم متجرك، وبيستنى موافقة إدارة يتي قبل ما يظهر للعملاء."
        action={<Link href="/seller/products" className={btnSecondary}>منتجاتي</Link>}
      />

      {error ? <ErrorNote>{MESSAGES[error] ?? MESSAGES["5"]}</ErrorNote> : null}

      <form action={create} className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <label className="block">
          <span className={`mb-1 block ${fieldLabel}`}>اسم المنتج</span>
          <input name="name" required className={input} />
        </label>
        <label className="block">
          <span className={`mb-1 block ${fieldLabel}`}>الوصف</span>
          <textarea name="description" rows={5} className={input} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>السعر (ر.ع)</span>
            <input name="price" inputMode="decimal" dir="ltr" required className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>المخزون</span>
            <input name="quantity" inputMode="numeric" dir="ltr" defaultValue="0" className={input} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>كود المنتج</span>
            <input name="model" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>SKU</span>
            <input name="sku" dir="ltr" className={input} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block sm:col-span-3">
            <span className={`mb-1 block ${fieldLabel}`}>عنوان الميتا</span>
            <input name="meta_title" className={input} />
          </label>
          <label className="block sm:col-span-2">
            <span className={`mb-1 block ${fieldLabel}`}>وصف الميتا</span>
            <input name="meta_description" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>كلمات الميتا</span>
            <input name="meta_keyword" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>نقاط المكافآت</span>
            <input name="reward_points" inputMode="numeric" dir="ltr" defaultValue="0" className={input} />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>حفظ المنتج</button>
          <Link href="/seller/products" className={btnSecondary}>إلغاء</Link>
        </div>
        <p className="text-xs text-muted">الصور والأقسام بتيجي في الخطوة اللي بعدها، بنفس طريقة لوحة الأدمن.</p>
      </form>
    </div>
  );
}
