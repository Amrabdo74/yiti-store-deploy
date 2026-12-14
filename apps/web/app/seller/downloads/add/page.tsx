import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerCreateDownloadRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../../admin/ui";

export const metadata: Metadata = { title: "إضافة تنزيل" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string }> };

/**
 * إدارة التنزيلات, the old seller downloads/add: a name per language, the file itself, and a mask.
 *
 * The old form validates every language's name at 3–64 characters, the mask at 3–128, and refuses a filename
 * that is not a file in the store's download directory (`catalog/controller/extension/account/
 * purpletree_multivendor/downloads.php:499-520`); the file is uploaded here and written into that directory by the
 * API, then `oc_download`, its descriptions and the shop's link are written — the old `addDownload()`.
 */
export default async function SellerDownloadAddPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { error } = await searchParams;

  async function upload(formData: FormData) {
    "use server";
    const nameAr = String(formData.get("nameAr") ?? "").trim();
    const nameEn = String(formData.get("nameEn") ?? "").trim();
    const mask = String(formData.get("mask") ?? "").trim();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      redirect(`/seller/downloads/add?error=${encodeURIComponent("اختار الملف اللي هيتحمّل.")}`);
    }
    const forward = new FormData();
    forward.append("file", file, file.name);
    forward.append("nameAr", nameAr);
    forward.append("nameEn", nameEn || nameAr);
    forward.append("mask", mask);
    let created = 0;
    try {
      const result = await sellerCreateDownloadRequest(token!, forward);
      created = result.downloadId;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      const message = failure instanceof ApiError ? failure.message : "تعذّر حفظ الملف.";
      redirect(`/seller/downloads/add?error=${encodeURIComponent(message)}`);
    }
    // Outside the try: redirect() throws, and a caught redirect turns a saved file into an error page.
    redirect(`/seller/downloads?added=${created}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="إضافة تنزيل"
        meta={profile.store?.name ?? profile.email}
        action={
          <Link href="/seller/downloads" className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={upload} className="space-y-3 rounded-lg border border-line p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم التنزيل (عربي)</span>
            <input name="nameAr" required minLength={3} maxLength={64} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اسم التنزيل (إنجليزي)</span>
            <input name="nameEn" required minLength={3} maxLength={64} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الملف</span>
            <input name="file" type="file" required className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>القناع (mask)</span>
            <input name="mask" required minLength={3} maxLength={128} className={input} dir="ltr" placeholder="guide.pdf" />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>
            حفظ
          </button>
          <Link href="/seller/downloads" className={btnSecondary}>
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
