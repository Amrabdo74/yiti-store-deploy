import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminWaclientSettings } from "@/lib/api/admin";
import { ErrorNote, Notice, PageHeader, SectionTitle, btnPrimary, fieldLabel, input } from "../ui";

export const metadata: Metadata = { title: "إرسال رسالة واتساب" };
export const instant = false;

/** إرسال رسالة واتساب: the old screen's fields, in its order. */
export default async function WaclientSendPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const query = await searchParams;
  let connected = false;
  try {
    const settings = await adminWaclientSettings();
    connected = settings.status && settings.token !== "" && settings.instance !== "";
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
  }

  async function send() {
    "use server";
    // Nothing is sent: there is no WhatsApp gateway connected to the new store yet,
    // and the screen says so rather than pretending a message went out.
    redirect("/admin/waclient-send?sent=0");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="إرسال رسالة واتساب" />

      {query.sent === "0" ? (
        <Notice>
          البوابة مش متصلة، فمفيش رسالة اتبعتت. اضبط رمز الوصول ومعرف الإنستانس في إعدادات WA Client الأول.
        </Notice>
      ) : null}

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>إرسال واتس آب</SectionTitle>
        <form action={send} className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={fieldLabel}>إلى</span>
            <select name="to" className={input} defaultValue="number">
              <option value="number">إرسال بالأرقام</option>
              <option value="customer_all">جميع العملاء</option>
              <option value="customer_group">مجموعة العملاء</option>
              <option value="customer">العملاء</option>
              <option value="affiliate_all">جميع الشركاء</option>
              <option value="product">المنتجات</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>من</span>
            <select name="store" className={input} defaultValue="0">
              <option value="0">الافتراضي</option>
            </select>
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className={fieldLabel}>إرسال بالأرقام</span>
            <input name="number" className={input} dir="ltr" placeholder="201024038668,201024038668" />
            <span className="text-xs text-muted">
              أرقام الهواتف التي ترغب في إرسال الرسائل إليها. (مفصولة بفواصل)
            </span>
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className={fieldLabel}>رسالة واتس آب</span>
            <textarea name="message" rows={5} className={input} />
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>رابط الملف المرفق</span>
            <input name="file" className={input} dir="ltr" />
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>تأخير عشوائي (ثانية)</span>
            <input name="delay" className={input} dir="ltr" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimary}>إرسال</button>
          </div>
        </form>
        {connected ? null : (
          <p className="mt-3 text-xs text-muted">بوابة واتساب مش متصلة، فالزر مش هيبعت حاجة لحد ما تتوصل.</p>
        )}
      </div>
    </div>
  );
}
