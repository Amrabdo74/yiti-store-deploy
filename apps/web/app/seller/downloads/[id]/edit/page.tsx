import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerDownloadRequest, sellerUpdateDownloadRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../../../admin/ui";

export const metadata: Metadata = { title: "تعديل تنزيل" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

/**
 * إدارة التنزيلات, the old seller downloads/edit: the same form as the add, filled from the row.
 *
 * The old form keeps the stored filename in a field of its own, refuses a name under 3 or over 64 characters,
 * a filename that is not a file in the store's download directory, and a mask under 3 or over 128 — the shared
 * `validateForm()` on `catalog/controller/extension/account/purpletree_multivendor/downloads.php:499-520`, and
 * `editDownload()` rewrites `oc_download` plus one `oc_download_description` per language. A new upload replaces
 * the stored file; leaving it empty keeps the current one.
 */
export default async function SellerDownloadEditPage({ params, searchParams }: Props) {
  const { id } = await params;
  const downloadId = Number(id);
  if (!Number.isInteger(downloadId) || downloadId <= 0) notFound();
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { error } = await searchParams;

  let file: Awaited<ReturnType<typeof sellerDownloadRequest>>;
  try {
    file = await sellerDownloadRequest(token, downloadId);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
    notFound();
  }

  async function save(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const nameAr = String(formData.get("nameAr") ?? "").trim();
    const nameEn = String(formData.get("nameEn") ?? "").trim();
    const mask = String(formData.get("mask") ?? "").trim();
    const upload = formData.get("file");
    const forward = new FormData();
    forward.append("nameAr", nameAr);
    forward.append("nameEn", nameEn);
    forward.append("mask", mask);
    if (upload instanceof File && upload.size > 0) forward.append("file", upload, upload.name);
    try {
      await sellerUpdateDownloadRequest(current, downloadId, forward);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
      const message = failure instanceof ApiError ? failure.message : "تعذّر حفظ الملف.";
      redirect(`/seller/downloads/${downloadId}/edit?error=${encodeURIComponent(message)}`);
    }
    // Outside the try: redirect() throws, and a caught redirect turns a saved file into an error page.
    redirect(`/seller/downloads?updated=${downloadId}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="تعديل تنزيل"
        meta={profile.store?.name ?? profile.email}
        action={
          <Link href="/seller/downloads" className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={save} className="space-y-3 rounded-lg border border-line p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم التنزيل (عربي)</span>
            <input name="nameAr" required minLength={3} maxLength={64} defaultValue={file.nameAr} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اسم التنزيل (إنجليزي)</span>
            <input name="nameEn" required minLength={3} maxLength={64} defaultValue={file.nameEn} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الملف الحالي</span>
            <input value={file.filename} readOnly disabled className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>ملف بديل (اختياري)</span>
            <input name="file" type="file" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>القناع (mask)</span>
            <input name="mask" required minLength={3} maxLength={128} defaultValue={file.mask} className={input} dir="ltr" />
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
