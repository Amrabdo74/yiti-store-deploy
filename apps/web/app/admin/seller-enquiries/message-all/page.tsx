import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSendSellerMessageToAll, adminState } from "@/lib/api/admin";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../ui";

export const metadata: Metadata = { title: "إرسال رسالة إلى كل البائع" };
export const instant = false;

type Props = {
  searchParams: Promise<{ error?: string; recipients?: string; mailed?: string }>;
};

/**
 * إرسال رسالة إلى كل البائع, the old رسائل البائع list's green button
 * (sellerenquiries/sendsellermessage&sendtoall=1): one message box, sent to every store.
 *
 * The old flow keeps no record of a send-to-all: it mails each store's address and nothing is stored,
 * so no seller's own رسائل list shows it. That is kept as it is. The mail itself follows the store's
 * config flag, which is off by default, so the screen reports how many sellers it would reach and says
 * plainly when nothing was mailed.
 */
export default async function AdminSellerMessageAllPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { error, recipients, mailed } = await searchParams;
  const reached = recipients === undefined ? null : Number(recipients);
  const sentMail = mailed === "1";

  async function send(formData: FormData) {
    "use server";
    const message = String(formData.get("message") ?? "").trim();
    if (!message) {
      redirect(`/admin/seller-enquiries/message-all?error=${encodeURIComponent("اكتب الرسالة الأول.")}`);
    }
    let result: Awaited<ReturnType<typeof adminSendSellerMessageToAll>>;
    try {
      result = await adminSendSellerMessageToAll(message);
    } catch (failure) {
      const text = failure instanceof ApiError ? failure.message : "تعذّر إرسال الرسالة.";
      redirect(`/admin/seller-enquiries/message-all?error=${encodeURIComponent(text)}`);
    }
    redirect(
      `/admin/seller-enquiries/message-all?recipients=${result.recipients}&mailed=${result.mailed ? "1" : "0"}`,
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="إرسال رسالة إلى كل البائع"
        meta="رسالة واحدة لكل متجر"
        action={
          <Link href="/admin/seller-enquiries" className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {reached !== null ? (
        sentMail ? (
          <Notice>
            تم إرسال الرسالة بالبريد إلى {reached} بائع.
          </Notice>
        ) : (
          <Notice>
            الرسالة جاهزة لـ {reached} بائع، والبريد متوقف من إعدادات المتجر، فمفيش رسالة اتبعتت لحد.
          </Notice>
        )
      ) : null}

      <form action={send} className="space-y-3 rounded-lg border border-line p-4">
        <label className="block">
          <span className={fieldLabel}>الرسالة</span>
          <textarea name="message" rows={8} maxLength={3000} className={input} placeholder="اكتب الرسالة لكل البائعين" />
        </label>
        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>
            إرسال إلى كل البائع
          </button>
          <Link href="/admin/seller-enquiries" className={btnSecondary}>
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
