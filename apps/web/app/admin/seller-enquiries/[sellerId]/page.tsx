import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSendSellerMessage, adminSellerEnquiryThread, adminState } from "@/lib/api/admin";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, dateBidi, dateCell, decodeEntities, fieldLabel, input, when } from "../../ui";

export const metadata: Metadata = { title: "رسائل البائع" };
export const instant = false;

type Props = {
  params: Promise<{ sellerId: string }>;
  searchParams: Promise<{ error?: string; sent?: string }>;
};

/**
 * The page the old list's eye opens: the message box at the top, then that seller's whole thread
 * under it, newest first — the old sellerenquiries/sendsellermessage form with getSellerMessage's
 * list beneath the compose box.
 *
 * Nothing here is clamped. The list shortens each seller's latest message to three lines, so this is
 * where the whole of a long message can be read.
 */
export default async function AdminSellerEnquiryThreadPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { sellerId } = await params;
  const id = Number(sellerId);
  const { error, sent } = await searchParams;

  let thread: Awaited<ReturnType<typeof adminSellerEnquiryThread>> | null = null;
  let failed = false;
  try {
    thread = await adminSellerEnquiryThread(id);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function send(formData: FormData) {
    "use server";
    const message = String(formData.get("message") ?? "").trim();
    if (!message) {
      redirect(`/admin/seller-enquiries/${id}?error=${encodeURIComponent("اكتب الرسالة الأول.")}`);
    }
    try {
      await adminSendSellerMessage(id, message);
    } catch (failure) {
      const text = failure instanceof ApiError ? failure.message : "تعذّر حفظ الرسالة.";
      redirect(`/admin/seller-enquiries/${id}?error=${encodeURIComponent(text)}`);
    }
    redirect(`/admin/seller-enquiries/${id}?sent=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="رسائل البائع"
        meta={
          thread
            ? [thread.seller, thread.store, thread.email].filter(Boolean).join(" · ")
            : undefined
        }
        action={
          <Link href="/admin/seller-enquiries" className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {failed ? <ErrorNote>تعذّر قراءة رسائل البائع.</ErrorNote> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {sent ? <Notice>تم حفظ الرسالة للبائع.</Notice> : null}

      <form action={send} className="space-y-3 rounded-lg border border-line p-4">
        <label className="block">
          <span className={fieldLabel}>الرسالة</span>
          <textarea name="message" rows={6} maxLength={3000} className={input} placeholder="اكتب الرسالة للبائع" />
        </label>
        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>
            إرسال رسائل
          </button>
          <Link href="/admin/seller-enquiries" className={btnSecondary}>
            إلغاء
          </Link>
        </div>
      </form>

      {thread && thread.messages.length > 0 ? (
        <ul className="space-y-2">
          {thread.messages.map((message) => (
            <li
              key={message.id}
              className={`rounded-[var(--radius-card)] border border-line p-3 ${
                message.from === "store" ? "bg-brand-50/40" : "bg-surface"
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted">
                <span>{message.from === "store" ? "من المتجر" : "من البائع"}</span>
                <span className={dateCell} dir="ltr" style={dateBidi}>
                  {when(message.dateAdded)}
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm text-ink" dir="auto">
                {decodeEntities(message.message)}
              </p>
            </li>
          ))}
        </ul>
      ) : thread ? (
        <p className="rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface px-4 py-8 text-center text-sm text-muted">
          مفيش رسائل من البائع ده.
        </p>
      ) : null}
    </div>
  );
}
