import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { sellerProfileSaveRequest } from "@/lib/api/vendor";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../admin/ui";

export const metadata: Metadata = { title: "معلومات حسابي" };
/** Reads the seller's session per request; nothing here is prerendered. */
export const instant = false;

const BACK = "/seller/profile";

/**
 * The seller's own account details.
 *
 * The old panel's header opens this as "Seller Profile": the same four fields
 * the store's account editor has, first name, last name, e-mail and the
 * WhatsApp number. Nothing else about the account is editable here, and the
 * e-mail must stay unique across the store.
 */
export default async function SellerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const { saved, error } = await searchParams;

  async function save(formData: FormData) {
    "use server";
    const token = await vendorToken();
    if (!token) redirect("/seller/login");
    const text = (name: string) => String(formData.get(name) ?? "").trim();
    try {
      await sellerProfileSaveRequest(token, {
        firstname: text("firstname"),
        lastname: text("lastname"),
        email: text("email"),
        telephone: text("telephone"),
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
    revalidatePath(BACK);
    redirect(`${BACK}?saved=1`);
  }

  return (
    <>
      <PageHeader title="معلومات حسابي" meta="بياناتك الشخصية" />

      {saved ? (
        <div className="mb-4">
          <Notice>تم حفظ بياناتك.</Notice>
        </div>
      ) : null}
      {error ? (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      <form action={save} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block">
            <span className={fieldLabel}>الاسم الأول *</span>
            <input className={input} name="firstname" defaultValue={profile.firstname} required maxLength={32} />
          </label>
          <label className="block">
            <span className={fieldLabel}>الاسم الأخير *</span>
            <input className={input} name="lastname" defaultValue={profile.lastname} required maxLength={32} />
          </label>
          <label className="block">
            <span className={fieldLabel}>البريد الإلكتروني *</span>
            <input className={input} name="email" type="email" dir="ltr" defaultValue={profile.email} required maxLength={96} />
          </label>
          <label className="block">
            <span className={fieldLabel}>رقم الواتساب *</span>
            <input className={input} name="telephone" type="tel" dir="ltr" defaultValue={profile.telephone} required maxLength={32} />
          </label>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <button type="submit" className={btnPrimary}>
            استمر
          </button>
          <Link href="/seller" className={btnSecondary}>
            ألغِ
          </Link>
        </div>
      </form>
    </>
  );
}
