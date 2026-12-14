import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { decodeEntities } from "@/lib/html-entities";
import {
  adminCategories,
  adminManufacturers,
  adminTaxes,
  adminDeleteImage,
  adminProduct,
  adminReorderImages,
  adminSetPrimaryImage,
  adminState,
  adminUpdateProduct,
  adminUploadImages,
} from "@/lib/api/admin";
import { ProductForm } from "../product-form";
import { ProductImages } from "../product-images";
import { Notice, PageHeader, btnSecondary } from "../../ui";

export const metadata: Metadata = { title: "تعديل منتج" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string; images?: string }>;
};

export default async function EditProductPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();

  const { saved, error, images: imagesNote } = await searchParams;

  let product: Awaited<ReturnType<typeof adminProduct>> | null = null;
  let categories: { id: number; name: string; parentId: number }[] = [];
  let brands: { id: number; name: string }[] = [];
  let taxClasses: { id: number; name: string }[] = [];
  try {
    const [loadedProduct, loadedCategories, loadedBrands, loadedTaxes] = await Promise.all([
      adminProduct(productId),
      adminCategories(),
      adminManufacturers(),
      adminTaxes(),
    ]);
    product = loadedProduct;
    categories = loadedCategories;
    brands = loadedBrands.rows.map((row) => ({ id: row.id, name: row.name }));
    taxClasses = loadedTaxes.classes.map((entry) => ({ id: entry.id, name: entry.title }));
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
        manufacturerId: Number(formData.get("manufacturerId") ?? "0") || 0,
        taxClassId: Number(formData.get("taxClassId") ?? "0") || 0,
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/products/${productId}?error=1`);
      throw failure;
    }
    redirect(`/admin/products/${productId}?saved=1`);
  }


  async function uploadImages(formData: FormData) {
    "use server";
    const files = formData
      .getAll("images")
      .filter((value): value is File => value instanceof File && value.size > 0);
    if (files.length === 0) redirect(`/admin/products/${productId}?images=empty`);
    try {
      await adminUploadImages(productId, files);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/products/${productId}?images=error`);
      throw failure;
    }
    redirect(`/admin/products/${productId}?images=saved`);
  }

  async function setPrimaryImage(formData: FormData) {
    "use server";
    const imageId = Number(formData.get("imageId") ?? "0");
    if (!Number.isInteger(imageId) || imageId <= 0) redirect(`/admin/products/${productId}?images=error`);
    try {
      await adminSetPrimaryImage(productId, imageId);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/products/${productId}?images=error`);
      throw failure;
    }
    redirect(`/admin/products/${productId}?images=primary`);
  }

  async function deleteImage(formData: FormData) {
    "use server";
    const imageId = Number(formData.get("imageId") ?? "0");
    if (!Number.isInteger(imageId) || imageId <= 0) redirect(`/admin/products/${productId}?images=error`);
    try {
      await adminDeleteImage(productId, imageId);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/products/${productId}?images=error`);
      throw failure;
    }
    redirect(`/admin/products/${productId}?images=deleted`);
  }

  async function moveImage(formData: FormData) {
    "use server";
    const imageId = Number(formData.get("imageId") ?? "0");
    const dir = String(formData.get("dir") ?? "");
    const ids = String(formData.get("order") ?? "")
      .split(",")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0);
    const index = ids.indexOf(imageId);
    const target = dir === "up" ? index - 1 : index + 1;
    if (index === -1 || target < 0 || target >= ids.length) redirect(`/admin/products/${productId}?images=error`);
    const next = [...ids];
    next[index] = ids[target];
    next[target] = imageId;
    try {
      await adminReorderImages(productId, next);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/products/${productId}?images=error`);
      throw failure;
    }
    redirect(`/admin/products/${productId}?images=moved`);
  }

  const imagesNoteText =
    imagesNote === "saved"
      ? "تم رفع الصور."
      : imagesNote === "primary"
        ? "تم اختيار الصورة الأساسية."
        : imagesNote === "deleted"
          ? "تم حذف الصورة."
          : imagesNote === "moved"
            ? "تم تغيير الترتيب."
            : imagesNote === "empty"
              ? "اختار صورة الأول."
              : imagesNote === "error"
                ? "تعذّر تنفيذ العملية. جرّب تاني."
                : null;

  return (
    <div className="space-y-4">
      <PageHeader
        title={`تعديل منتج ${product.id}`}
        meta="بيانات المنتج نفسه"
        action={
          <Link href="/admin/products" className={btnSecondary}>
            رجوع للمنتجات
          </Link>
        }
      />

      {saved ? (
        <Notice>تم الحفظ.</Notice>
      ) : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">تعذّر الحفظ. راجع البيانات.</p>
      ) : null}

      <ProductImages
        images={product.images ?? []}
        mainImage={product.image}
        upload={uploadImages}
        setPrimary={setPrimaryImage}
        remove={deleteImage}
        move={moveImage}
        note={imagesNoteText}
      />

      <ProductForm
        action={save}
        categories={categories}
        brands={brands}
        taxClasses={taxClasses}
        submitLabel="حفظ التعديل"
        cancelHref="/admin/products"
        defaults={{
          name: product.name,
          description: decodeEntities(product.description),
          model: product.model,
          sku: product.sku,
          price: product.price.toFixed(3),
          quantity: String(product.quantity),
          status: product.status,
          categoryIds: product.categoryIds,
          manufacturerId: product.manufacturerId ?? 0,
          taxClassId: product.taxClassId ?? 0,
        }}
      />
    </div>
  );
}
