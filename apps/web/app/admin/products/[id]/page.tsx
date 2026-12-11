import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCategories, adminProduct, adminState, adminUpdateProduct } from "@/lib/api/admin";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "تعديل منتج" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

export default async function EditProductPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();

  const { saved, error } = await searchParams;

  let product: Awaited<ReturnType<typeof adminProduct>> | null = null;
  let categories: { id: number; name: string; parentId: number }[] = [];
  try {
    [product, categories] = await Promise.all([adminProduct(productId), adminCategories()]);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 404) notFound();
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    throw failure;
  }

  async function save(formData: FormData) {
    "use server";
    const categoryIds = formData.getAll("categoryIds").map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0);
    try {
      await adminUpdateProduct(productId, {
        name: String(formData.get("name") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim(),
        model: String(formData.get("model") ?? "").trim(),
        sku: String(formData.get("sku") ?? "").trim(),
        price: Number(formData.get("price") ?? "0"),
        quantity: Number(formData.get("quantity") ?? "0"),
        status: formData.get("status") === "on",
        categoryIds,
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/products/${productId}?error=1`);
      throw failure;
    }
    redirect(`/admin/products/${productId}?saved=1`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">تعديل منتج {product.id}</h1>
          <p className="mt-1 text-sm text-muted">آخر تعديل بيلمس بيانات المنتج نفسه بس (الاسم، الوصف، السعر، المخزون، الحالة، الأقسام).</p>
        </div>
        <Link href="/admin/products" className="text-sm text-brand-700 hover:underline">رجوع للمنتجات</Link>
      </div>

      {saved ? (
        <p className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm text-ink-soft">تم الحفظ.</p>
      ) : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">تعذّر الحفظ. راجع البيانات.</p>
      ) : null}

      <ProductForm
        action={save}
        categories={categories}
        submitLabel="حفظ التعديل"
        defaults={{
          name: product.name,
          description: product.description,
          model: product.model,
          sku: product.sku,
          price: product.price.toFixed(3),
          quantity: String(product.quantity),
          status: product.status,
          categoryIds: product.categoryIds,
        }}
      />
    </div>
  );
}
