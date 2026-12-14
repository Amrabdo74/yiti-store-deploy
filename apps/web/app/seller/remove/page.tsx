import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerRemoveStoreRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { ErrorNote, PageHeader, btnSecondary } from "../../admin/ui";

export const metadata: Metadata = { title: "قم بإزالة البائع" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string }> };

/**
 * قم بإزالة البائع.
 *
 * The old panel does this on the click itself, with no page and no question, and
 * answers with «تمت إزالة حسابك بنجاح!». We keep the same effect, the shop is
 * marked removed and switched off, but behind one button so a mis-click in the
 * rail cannot close a shop.
 */
export default async function SellerRemovePage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { error } = await searchParams;

  async function remove() {
    "use server";
    const currentToken = await vendorToken();
    if (!currentToken) redirect("/seller/login");
    try {
      await sellerRemoveStoreRequest(currentToken);
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/seller/remove?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    redirect("/seller/login");
  }

  return (
    <>
      <PageHeader title="قم بإزالة البائع" meta="إغلاق متجرك على يتي." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <p className="text-sm text-ink">
          لو ضغطت الزر تحت، متجرك بيتشال من يتي ومن قايمة المتاجر، ومنتجاتك ما تبقاش ظاهرة للعملاء.
          حساب العميل بتاعك بيفضل موجود، وتقدر تكلّم الإدارة لو حبيت ترجع تبيع تاني.
        </p>
        <div className="mt-4 flex items-center gap-2">
          <form action={remove}>
            <button type="submit" className="rounded-[var(--radius-card)] bg-danger-700 px-3 py-1.5 text-sm text-white hover:bg-danger-700/90">
              إزالة المتجر
            </button>
          </form>
          <a href="/seller" className={btnSecondary}>
            رجوع للوحة
          </a>
        </div>
      </section>

    </>
  );
}
