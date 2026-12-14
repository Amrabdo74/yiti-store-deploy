import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminDeleteSeller, adminSellerDeleteInfo, adminState } from "@/lib/api/admin";
import { ErrorNote, PageHeader, btnDanger, btnSecondary, fieldLabel } from "../../../ui";

export const metadata: Metadata = { title: "حذف البائع" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

/**
 * حذف, the old confirm-delete screen (extension/purpletree_multivendor/vendor/confirmdeleteSeller,
 * template seller_delete): a panel listing what goes, the «حذف المنتجات» box, and one red confirm.
 *
 * Two deliberate differences from the old screen, both because it is destructive:
 *   - the old Arabic admin shows this page with empty labels, because the Arabic language file has none
 *     of these strings. The real words are here instead of blanks.
 *   - the old page never says which seller it is about. The seller and store are in the header here.
 *
 * The old page confirms with a browser `confirm()`. Ours requires a ticked confirmation box, and the API
 * refuses the call unless the confirm flag is set, so nothing can be deleted by loading a URL.
 */
export default async function AdminSellerDeletePage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const sellerId = Number(id);
  const { error } = await searchParams;

  let info: Awaited<ReturnType<typeof adminSellerDeleteInfo>> | null = null;
  let failed = false;
  try {
    info = await adminSellerDeleteInfo(sellerId);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function remove(formData: FormData) {
    "use server";
    const confirmed = String(formData.get("confirm") ?? "") === "1";
    if (!confirmed) {
      redirect(`/admin/sellers/${sellerId}/delete?error=${encodeURIComponent("لازم تأكيد الحذف الأول.")}`);
    }
    try {
      await adminDeleteSeller(sellerId, {
        deleteProducts: String(formData.get("delete_product") ?? "") === "1",
        confirm: true,
      });
    } catch (failure) {
      const text = failure instanceof ApiError ? failure.message : "تعذّر حذف البائع.";
      redirect(`/admin/sellers/${sellerId}/delete?error=${encodeURIComponent(text)}`);
    }
    redirect(`/admin/sellers?sellerDeleted=${sellerId}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="البائع"
        meta={info ? [info.seller, info.store].filter(Boolean).join(" · ") : undefined}
        action={
          <Link href="/admin/sellers" className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {failed ? <ErrorNote>تعذّر قراءة بيانات البائع.</ErrorNote> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={remove} className="space-y-4 rounded-lg border border-line p-4">
        <ul className="list-disc space-y-1 pe-5 text-sm text-ink-soft">
          <li>خطط الاشتراك الخاصة بالبائع</li>
          <li>منتجات البائع</li>
          <li>طلبات البائع</li>
          <li>عمولات وفواتير البائع</li>
          <li>مدونة البائع</li>
          <li>تنزيلات البائع</li>
          <li>تقييمات البائع</li>
          <li>رسائل العملاء للبائع</li>
          <li>أسعار الشحن</li>
        </ul>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="delete_product" value="1" className="size-4" />
          حذف المنتجات
          {info ? <span className="text-xs text-muted">({info.products} منتج)</span> : null}
        </label>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="confirm" value="1" required className="size-4" />
          <span>أوافق على حذف كل بيانات البائع</span>
        </label>
        <p className={`${fieldLabel} block`}>الحذف نهائي ومفيش رجوع فيه.</p>

        <div className="flex items-center gap-2">
          <button type="submit" className={btnDanger}>
            تأكيد الحذف
          </button>
          <Link href="/admin/sellers" className={btnSecondary}>
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
