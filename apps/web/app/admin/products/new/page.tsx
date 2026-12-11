import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCategories, adminCreateProduct, adminState } from "@/lib/api/admin";
import { ProductForm } from "../product-form";
import { PageHeader, btnSecondary } from "../../ui";

export const metadata: Metadata = { title: "منتج جديد" };
export const instant = false;

export default async function NewProductPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const categories = await adminCategories().catch(() => []);

  async function create(formData: FormData) {
    "use server";
    const categoryIds = formData.getAll("categoryIds").map((value) => Number(value)).filter((id) => Number.isInteger(id) && id > 0);
    try {
      const { productId } = await adminCreateProduct({
        name: String(formData.get("name") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim(),
        model: String(formData.get("model") ?? "").trim(),
        sku: String(formData.get("sku") ?? "").trim(),
        price: Number(formData.get("price") ?? "0"),
        quantity: Number(formData.get("quantity") ?? "0"),
        status: formData.get("status") === "on",
        categoryIds,
      });
      redirect(`/admin/products/${productId}?saved=1`);
    } catch (failure) {
      if (failure instanceof ApiError) redirect("/admin/products/new?error=1");
      throw failure;
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="منتج جديد"
        meta="الحقول المطلوبة فقط"
        action={
          <Link href="/admin/products" className={btnSecondary}>
            رجوع للمنتجات
          </Link>
        }
      />
      <ProductForm
        action={create}
        categories={categories}
        submitLabel="حفظ المنتج"
        cancelHref="/admin/products"
        defaults={{ name: "", description: "", model: "", sku: "", price: "0.000", quantity: "0", status: true, categoryIds: [] }}
      />
    </div>
  );
}
