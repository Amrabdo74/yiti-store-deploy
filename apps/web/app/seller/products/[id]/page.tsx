import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { AttributeRows, DiscountRows, ImageRows, OptionRows, SpecialRows } from "./tab-rows";
import {
  sellerAttributesRequest,
  sellerCategoriesRequest,
  sellerProductRequest,
  sellerSaveProductAttributes,
  sellerSaveProductDiscounts,
  sellerSaveProductImages,
  sellerSaveProductOptions,
  sellerOptionTreeRequest,
  sellerProductStoresRequest,
  sellerSaveProductRelated,
  sellerSaveProductStores,
  sellerProductsRequest,
  sellerSaveProductSpecials,
  sellerSaveProductRequest,
} from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../../admin/ui";

export const metadata: Metadata = { title: "تحرير المنتج" };
export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> };

/**
 * The old seller product form, so far covering its general, data and links tabs: the product's own text, its
 * model and price and stock, and the categories it sits in. The remaining tabs of the old form — attributes,
 * options, discounts, specials, the image gallery, reward points, SEO and design — are still to come.
 */
export default async function SellerProductEditPage({ params, searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { id } = await params;
  const { error, saved } = await searchParams;

  let product: Awaited<ReturnType<typeof sellerProductRequest>> | null = null;
  let categories: { id: number; name: string }[] = [];
  let attributes: { id: number; name: string }[] = [];
  let myProducts: { productId: number; name: string }[] = [];
  let stores: { storeId: number; name: string; checked: boolean }[] = [];
  let optionTree: { optionId: number; name: string; values: { id: number; name: string }[] }[] = [];
  let failed = false;
  try {
    product = await sellerProductRequest(token, id);
    categories = (await sellerCategoriesRequest(token)).items;
    attributes = (await sellerAttributesRequest(token)).items;
    myProducts = (await sellerProductsRequest(token, { perPage: 100 })).items.map((row) => ({ productId: row.productId, name: row.name }));
    stores = (await sellerProductStoresRequest(token, id)).rows;
    optionTree = (await sellerOptionTreeRequest(token)).options;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
    failed = true;
  }

  async function save(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const num = (key: string, fallback = 0) => {
      const value = Number(formData.get(key));
      return Number.isFinite(value) ? value : fallback;
    };
    const text = (key: string) => String(formData.get(key) ?? "");
    try {
      await sellerSaveProductRequest(current, id, {
        productId: Number(id),
        name: text("name"),
        description: text("description"),
        tag: text("tag"),
        metaTitle: text("metaTitle"),
        metaDescription: text("metaDescription"),
        metaKeyword: text("metaKeyword"),
        model: text("model"),
        sku: text("sku"),
        location: text("location"),
        price: num("price"),
        quantity: num("quantity"),
        minimum: num("minimum", 1),
        points: num("points"),
        weight: num("weight"),
        length: num("length"),
        width: num("width"),
        height: num("height"),
        status: formData.get("status") === "on",
        subtract: formData.get("subtract") === "on",
        image: text("image") || null,
        dateAvailable: text("dateAvailable"),
        categoryIds: formData.getAll("categoryIds").map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0),
        manufacturerId: num("manufacturerId"),
      });
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حفظ المنتج.";
      redirect(`/seller/products/${id}?error=${encodeURIComponent(message)}`);
    }
    redirect("/seller/products");
  }

  async function saveOptions(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const rows = formData.getAll("optionRow").map((value) => {
      try {
        const parsed = JSON.parse(String(value)) as { optionId?: number; required?: boolean; valueIds?: number[] };
        return {
          optionId: Number(parsed.optionId ?? 0),
          required: Boolean(parsed.required),
          valueIds: Array.isArray(parsed.valueIds) ? parsed.valueIds.map((id) => Number(id)) : [],
        };
      } catch {
        return { optionId: 0, required: false, valueIds: [] as number[] };
      }
    });
    const entries = rows.filter((row) => row.optionId > 0 && row.valueIds.length > 0);
    const removedIds = formData.getAll("removedIds").map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0);
    try {
      await sellerSaveProductOptions(current, id, entries, removedIds);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      redirect(`/seller/products/${id}?error=options`);
    }
    redirect(`/seller/products/${id}?saved=options`);
  }

  async function saveStores(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const storeIds = formData
      .getAll("storeIds")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value >= 0);
    try {
      await sellerSaveProductStores(current, id, storeIds);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      redirect(`/seller/products/${id}?error=stores`);
    }
    redirect(`/seller/products/${id}?saved=stores`);
  }

  async function saveImages(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const paths = formData.getAll("imagePath").map((value) => String(value));
    const ids = formData.getAll("imageId").map((value) => Number(value));
    const removedIds = formData.getAll("removedIds").map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0);
    const entries = paths
      .map((image, index) => ({
        id: Number.isInteger(ids[index]) && ids[index] > 0 ? ids[index] : undefined,
        image,
      }))
      .filter((entry) => entry.image.trim() !== "");
    try {
      await sellerSaveProductImages(current, id, entries, removedIds);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      redirect(`/seller/products/${id}?error=images`);
    }
    redirect(`/seller/products/${id}?saved=images`);
  }

  async function saveRelated(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const relatedIds = formData
      .getAll("relatedIds")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0);
    try {
      await sellerSaveProductRelated(current, id, relatedIds);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      redirect(`/seller/products/${id}?error=related`);
    }
    redirect(`/seller/products/${id}?saved=related`);
  }

  async function saveDiscounts(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const quantities = formData.getAll("discountQuantity").map((value) => Number(value));
    const prices = formData.getAll("discountPrice").map((value) => Number(String(value).replace(",", ".")));
    const starts = formData.getAll("discountStart").map((value) => String(value));
    const ends = formData.getAll("discountEnd").map((value) => String(value));
    const ids = formData.getAll("discountId").map((value) => Number(value));
    const removedIds = formData.getAll("removedIds").map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0);
    const entries = prices
      .map((price, index) => ({
        id: Number.isInteger(ids[index]) && ids[index] > 0 ? ids[index] : undefined,
        quantity: Number.isFinite(quantities[index]) ? quantities[index] : 0,
        price: Number.isFinite(price) ? price : 0,
        dateStart: starts[index] ?? "",
        dateEnd: ends[index] ?? "",
      }))
      .filter((entry) => entry.price > 0 && entry.quantity > 0);
    try {
      await sellerSaveProductDiscounts(current, id, entries, removedIds);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      redirect(`/seller/products/${id}?error=discounts`);
    }
    redirect(`/seller/products/${id}?saved=discounts`);
  }

  async function saveSpecials(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const prices = formData.getAll("specialPrice").map((value) => Number(String(value).replace(",", ".")));
    const starts = formData.getAll("specialStart").map((value) => String(value));
    const ends = formData.getAll("specialEnd").map((value) => String(value));
    const ids = formData.getAll("specialId").map((value) => Number(value));
    const removedIds = formData.getAll("removedIds").map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0);
    const entries = prices
      .map((price, index) => ({
        id: Number.isInteger(ids[index]) && ids[index] > 0 ? ids[index] : undefined,
        price: Number.isFinite(price) ? price : 0,
        dateStart: starts[index] ?? "",
        dateEnd: ends[index] ?? "",
      }))
      .filter((entry) => entry.price > 0);
    try {
      await sellerSaveProductSpecials(current, id, entries, removedIds);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      redirect(`/seller/products/${id}?error=specials`);
    }
    redirect(`/seller/products/${id}?saved=specials`);
  }

  async function saveAttributes(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const ids = formData.getAll("attributeId").map((value) => Number(value));
    const texts = formData.getAll("attributeText").map((value) => String(value));
    const entries = ids
      .map((attributeId, index) => ({ attributeId, text: texts[index] ?? "" }))
      .filter((entry) => Number.isInteger(entry.attributeId) && entry.attributeId > 0);
    try {
      await sellerSaveProductAttributes(current, id, entries);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      redirect(`/seller/products/${id}?error=attrs`);
    }
    redirect(`/seller/products/${id}?saved=attrs`);
  }

  if (failed || !product) {
  return (
      <div className="space-y-4">
        <PageHeader title="تحرير المنتج" />
        <ErrorNote>تعذّر قراءة المنتج الآن.</ErrorNote>
        <Link href="/seller/products" className={btnSecondary}>رجوع للمنتجات</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={`تحرير ${product.name || `منتج ${product.productId}`}`}
        action={<Link href="/seller/products" className={btnSecondary}>رجوع للمنتجات</Link>}
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={save} className="space-y-4">
        <section className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">عام</h2>
          <label className="block">
            <span className={fieldLabel}>اسم المنتج</span>
            <input name="name" defaultValue={product.name} className={input} required />
          </label>
          <label className="block">
            <span className={fieldLabel}>وصف</span>
            <textarea name="description" defaultValue={product.description} rows={5} className={input} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={fieldLabel}>الكلمات</span>
              <input name="tag" defaultValue={product.tag} className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>صورة</span>
              <input name="image" defaultValue={product.image ?? ""} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>عنوان ميتا تاج</span>
              <input name="metaTitle" defaultValue={product.metaTitle} className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>كلمات ميتا تاج</span>
              <input name="metaKeyword" defaultValue={product.metaKeyword} className={input} />
            </label>
            <label className="block sm:col-span-2">
              <span className={fieldLabel}>وصف ميتا تاج</span>
              <input name="metaDescription" defaultValue={product.metaDescription} className={input} />
            </label>
          </div>
        </section>

        <section className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">بيانات</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className={fieldLabel}>نموذج</span>
              <input name="model" defaultValue={product.model} dir="ltr" className={input} required />
            </label>
            <label className="block">
              <span className={fieldLabel}>SKU</span>
              <input name="sku" defaultValue={product.sku} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>الموقع</span>
              <input name="location" defaultValue={product.location} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>السعر</span>
              <input name="price" type="number" step="0.001" defaultValue={product.price} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>الكمية</span>
              <input name="quantity" type="number" defaultValue={product.quantity} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>الحد الأدنى</span>
              <input name="minimum" type="number" min="1" defaultValue={product.minimum} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>نقاط المكافآت</span>
              <input name="points" type="number" defaultValue={product.points} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>تاريخ التوفر</span>
              <input name="dateAvailable" type="date" defaultValue={product.dateAvailable} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>الوزن</span>
              <input name="weight" type="number" step="0.001" defaultValue={product.weight} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>الطول</span>
              <input name="length" type="number" step="0.001" defaultValue={product.length} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>العرض</span>
              <input name="width" type="number" step="0.001" defaultValue={product.width} dir="ltr" className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>الارتفاع</span>
              <input name="height" type="number" step="0.001" defaultValue={product.height} dir="ltr" className={input} />
            </label>
          </div>
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="status" defaultChecked={product.status} />
              <span>الحالة</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="subtract" defaultChecked={product.subtract} />
              <span>خصم المخزون</span>
            </label>
          </div>
        </section>

        <section className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">روابط</h2>
          <label className="block">
            <span className={fieldLabel}>الأقسام</span>
            <select name="categoryIds" multiple defaultValue={product.categoryIds.map(String)} className={`${input} h-40`}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        </section>

        <button type="submit" className={btnPrimary}>
          حفظ
        </button>
      </form>

      {/* تبويب الخصائص: the attribute values the old form keeps on their own tab. */}
      <form action={saveAttributes} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">الخصائص</h2>
        {saved === "attrs" ? <p className="text-xs text-brand-700">تم حفظ الخصائص.</p> : null}
        {error === "attrs" ? <p className="text-xs text-accent-600">تعذّر حفظ الخصائص.</p> : null}
        <AttributeRows attributes={attributes} initial={product?.attributes ?? []} />
        <button type="submit" className={btnSecondary}>حفظ الخصائص</button>
      </form>

      {/* تبويب عروض خاصة: a price for a window, the way the old form keeps them. */}
      <form action={saveSpecials} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">عروض خاصة</h2>
        {saved === "specials" ? <p className="text-xs text-brand-700">تم حفظ العروض.</p> : null}
        {error === "specials" ? <p className="text-xs text-accent-600">تعذّر حفظ العروض.</p> : null}
        <SpecialRows initial={product?.specials ?? []} />
        <button type="submit" className={btnSecondary}>حفظ العروض</button>
      </form>

      {/* تبويب خصومات: a price that starts at a quantity. */}
      <form action={saveDiscounts} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">خصومات</h2>
        {saved === "discounts" ? <p className="text-xs text-brand-700">تم حفظ الخصومات.</p> : null}
        {error === "discounts" ? <p className="text-xs text-accent-600">تعذّر حفظ الخصومات.</p> : null}
        <DiscountRows initial={product?.discounts ?? []} />
        <button type="submit" className={btnSecondary}>حفظ الخصومات</button>
      </form>

      {/* تبويب روابط: the seller's own products this one points at. */}
      <form action={saveRelated} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">روابط</h2>
        {saved === "related" ? <p className="text-xs text-brand-700">تم حفظ الروابط.</p> : null}
        {error === "related" ? <p className="text-xs text-accent-600">تعذّر حفظ الروابط.</p> : null}
        <label className="block">
          <span className={fieldLabel}>منتجات مرتبطة</span>
          <select name="relatedIds" multiple defaultValue={(product?.relatedIds ?? []).map(String)} className={`${input} h-40`}>
            {myProducts
              .filter((row) => String(row.productId) !== id)
              .map((row) => (
                <option key={row.productId} value={row.productId}>
                  {row.name || `منتج ${row.productId}`}
                </option>
              ))}
          </select>
        </label>
        <button type="submit" className={btnSecondary}>حفظ الروابط</button>
      </form>

      {/* تبويب صور إضافية */}
      <form action={saveImages} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">صور إضافية</h2>
        {saved === "images" ? <p className="text-xs text-brand-700">تم حفظ الصور.</p> : null}
        {error === "images" ? <p className="text-xs text-accent-600">تعذّر حفظ الصور.</p> : null}
        <ImageRows initial={product?.images ?? []} />
        <button type="submit" className={btnSecondary}>حفظ الصور</button>
      </form>

      {/* تبويب متاجر: which stores the product is listed in. */}
      <form action={saveStores} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">متاجر</h2>
        {saved === "stores" ? <p className="text-xs text-brand-700">تم حفظ المتاجر.</p> : null}
        {error === "stores" ? <p className="text-xs text-accent-600">تعذّر حفظ المتاجر.</p> : null}
        <div className="flex flex-wrap gap-4">
          {stores.map((store) => (
            <label key={store.storeId} className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="storeIds" value={store.storeId} defaultChecked={store.checked} className="size-4" />
              {store.name}
            </label>
          ))}
        </div>
        <button type="submit" className={btnSecondary}>حفظ المتاجر</button>
      </form>

      {/* تبويب خيارات */}
      <form action={saveOptions} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">خيارات</h2>
        {saved === "options" ? <p className="text-xs text-brand-700">تم حفظ الخيارات.</p> : null}
        {error === "options" ? <p className="text-xs text-accent-600">تعذّر حفظ الخيارات.</p> : null}
        {optionTree.length === 0 ? (
          <p className="text-xs text-muted">
            مفيش خيارات على متجرك لسه. اعملها من{" "}
            <a href="/seller/options" className="underline">خيارات المنتج</a> وبعدين ارجع هنا.
          </p>
        ) : (
          <OptionRows options={optionTree} initial={product?.options ?? []} />
        )}
        <button type="submit" className={btnSecondary}>حفظ الخيارات</button>
      </form>
    </div>
  );
}
