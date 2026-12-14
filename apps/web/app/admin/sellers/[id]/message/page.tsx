import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSendSellerMessage, adminSellerPlan, adminState } from "@/lib/api/admin";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../../ui";

export const metadata: Metadata = { title: "إرسال رسالة" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; sent?: string }>;
};

/**
 * إرسال رسالة, the old sellerenquiries/sendsellermessage form: one message box and a send
 * button. The message is stored against the seller and appears in their own رسائل البائع list.
 *
 * The old flow also emailed the seller. That half is not built on purpose: nothing here sends
 * mail to a real seller, so the screen stores the message and stops.
 */
export default async function AdminSellerMessagePage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const sellerId = Number(id);
  const { error, sent } = await searchParams;

  let seller: Awaited<ReturnType<typeof adminSellerPlan>> | null = null;
  try {
    seller = await adminSellerPlan(sellerId);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    seller = null;
  }

  async function send(formData: FormData) {
    "use server";
    const message = String(formData.get("message") ?? "").trim();
    if (!message) {
      redirect(`/admin/sellers/${sellerId}/message?error=${encodeURIComponent("اكتب الرسالة الأول.")}`);
    }
    try {
      await adminSendSellerMessage(sellerId, message);
    } catch (failure) {
      const text = failure instanceof ApiError ? failure.message : "تعذّر حفظ الرسالة.";
      redirect(`/admin/sellers/${sellerId}/message?error=${encodeURIComponent(text)}`);
    }
    redirect(`/admin/sellers/${sellerId}/message?sent=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="إرسال رسالة"
        meta={seller ? `${seller.sellerName}${seller.storeName ? ` · ${seller.storeName}` : ""}` : undefined}
        action={
          <Link href="/admin/sellers" className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {sent ? <Notice>تم حفظ الرسالة للبائع. مفيش بريد بيتبعت من الشاشة دي.</Notice> : null}

      <form action={send} className="space-y-3 rounded-lg border border-line p-4">
        <label className="block">
          <span className={fieldLabel}>الرسالة</span>
          <textarea name="message" rows={8} maxLength={3000} className={input} placeholder="اكتب الرسالة للبائع" />
        </label>
        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>
            إرسال رسائل
          </button>
          <Link href="/admin/sellers" className={btnSecondary}>
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
