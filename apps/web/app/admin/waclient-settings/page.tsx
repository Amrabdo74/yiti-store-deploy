import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSaveWaclientSettings, adminState, adminWaclientSettings } from "@/lib/api/admin";
import { ErrorNote, Notice, PageHeader, SectionTitle, btnPrimary, fieldLabel, input } from "../ui";

export const metadata: Metadata = { title: "إعدادات WA Client" };
export const instant = false;

/** The tabs the old module settings screen carries, in its order. */
const TABS = [
  "الإعدادات",
  "حالات الطلب",
  "الإشعارات للمشرف",
  "إشعارات العملاء",
  "عربة التسوق المهجورة",
  "التحقق من OTP",
  "الهاتف مع رمز الدولة",
  "اللغة",
  "الدعم",
];

/** إعدادات WA Client: the module's general settings, in the old screen's fields and order. */
export default async function WaclientSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const query = await searchParams;
  let settings: Awaited<ReturnType<typeof adminWaclientSettings>> | null = null;
  let failed = false;
  try {
    settings = await adminWaclientSettings();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function save(formData: FormData) {
    "use server";
    try {
      await adminSaveWaclientSettings({
        status: formData.get("status") === "1",
        token: String(formData.get("token") ?? ""),
        instance: String(formData.get("instance") ?? ""),
        countryCode: String(formData.get("countryCode") ?? ""),
        delay: String(formData.get("delay") ?? ""),
        delayMessages: String(formData.get("delayMessages") ?? ""),
      });
      redirect("/admin/waclient-settings?saved=1");
    } catch {
      redirect("/admin/waclient-settings?saved=0");
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="إعدادات WA Client" />

      <nav className="flex flex-wrap gap-2 text-xs">
        {TABS.map((tab) => (
          <span key={tab} className="rounded-full border border-line px-3 py-1 text-ink-soft">
            {tab}
          </span>
        ))}
      </nav>

      {query.saved === "1" ? <Notice>لقد قمت بتحديث البيانات بنجاح</Notice> : null}
      {query.saved === "0" ? <ErrorNote>تعذّر حفظ الإعدادات.</ErrorNote> : null}
      {failed ? <ErrorNote>تعذّر قراءة إعدادات WA Client.</ErrorNote> : null}

      {settings ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
          <SectionTitle>إعدادات عامة</SectionTitle>
          <form action={save} className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className={fieldLabel}>الحالة</span>
              <select name="status" className={input} defaultValue={settings.status ? "1" : "0"}>
                <option value="1">نعم</option>
                <option value="0">لا</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className={fieldLabel}>رمز الوصول</span>
              <input name="token" className={input} defaultValue={settings.token} dir="ltr" />
            </label>
            <label className="block space-y-1">
              <span className={fieldLabel}>معرف الإنستانس</span>
              <input name="instance" className={input} defaultValue={settings.instance} dir="ltr" />
            </label>
            <label className="block space-y-1">
              <span className={fieldLabel}>رمز الدولة الافتراضي</span>
              <input name="countryCode" className={input} defaultValue={settings.countryCode} dir="ltr" />
            </label>
            <label className="block space-y-1">
              <span className={fieldLabel}>تأخير عشوائي (ثانية)</span>
              <input name="delay" className={input} defaultValue={settings.delay} dir="ltr" />
            </label>
            <label className="block space-y-1">
              <span className={fieldLabel}>وقت التأخير</span>
              <input name="delayMessages" className={input} defaultValue={settings.delayMessages} dir="ltr" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className={btnPrimary}>حفظ</button>
            </div>
          </form>
          <p className="mt-3 text-xs text-muted">
            بوابة واتساب مش متصلة بالمتجر الجديد لسه. الإعدادات بتتحفظ هنا، لكن الإرسال ما بيتمش غير لما البوابة تتوصل.
          </p>
        </div>
      ) : null}
    </div>
  );
}
