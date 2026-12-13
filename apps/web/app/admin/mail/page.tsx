import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminMailSettings,
  adminSaveMailSettings,
  adminState,
  adminTestMail,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import {
  ErrorNote,
  Notice,
  PageHeader,
  SectionTitle,
  StatusPill,
  btnPrimary,
  btnSecondary,
  fieldLabel,
  input,
} from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "البريد الإلكتروني" };

const BACK = "/admin/mail";

/**
 * The store's outgoing mail.
 *
 * The old admin's Mail tab is one card: the engine, the SMTP host and account,
 * the port, and where alerts go. The values are the store's own rows, so the
 * storefront, the dashboard and the old admin all read one configuration. The
 * password is write-only here: the screen says whether one is stored and can
 * replace it, and never shows it.
 */
export default async function MailPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; tested?: string; testError?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { saved, error, tested, testError } = await searchParams;

  async function save(formData: FormData) {
    "use server";
    const text = (name: string) => String(formData.get(name) ?? "").trim();
    try {
      await adminSaveMailSettings({
        engine: text("engine") === "smtp" ? "smtp" : "mail",
        host: text("host"),
        username: text("username"),
        password: String(formData.get("password") ?? ""),
        port: text("port"),
        timeout: text("timeout"),
        encryption: (text("encryption") as "" | "ssl" | "tls") ?? "",
        from: text("from"),
        storeName: text("storeName"),
        alert: formData.get("alert") === "on",
        alertEmail: text("alertEmail"),
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
    revalidatePath(BACK);
    redirect(`${BACK}?saved=1`);
  }

  async function test(formData: FormData) {
    "use server";
    const to = String(formData.get("to") ?? "").trim();
    if (to === "") redirect(`${BACK}?testError=${encodeURIComponent("اكتب بريد للاختبار.")}`);
    try {
      const result = await adminTestMail(to);
      if (!result.sent) redirect(`${BACK}?testError=${encodeURIComponent(result.reason ?? "الإرسال فشل.")}`);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`${BACK}?testError=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
    redirect(`${BACK}?tested=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="البريد الإلكتروني"
        meta="الإرسال اللي المتجر بيستخدمه في تأكيد الطلب، استعادة كلمة المرور، ورسائل صفحة اتصل بنا."
      />
      {saved ? <Notice>تم الحفظ. الإرسال الجاي بيستخدم الإعدادات دي.</Notice> : null}
      {error ? <ErrorNote>تعذّر الحفظ: {error}</ErrorNote> : null}
      {tested ? <Notice>تم إرسال رسالة الاختبار. راجع البريد.</Notice> : null}
      {testError ? <ErrorNote>الاختبار فشل: {testError}</ErrorNote> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body save={save} test={test} />
      </Suspense>
    </div>
  );
}

async function Body({
  save,
  test,
}: {
  save: (formData: FormData) => Promise<void>;
  test: (formData: FormData) => Promise<void>;
}) {
  let settings: Awaited<ReturnType<typeof adminMailSettings>>;
  try {
    settings = await adminMailSettings();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <SectionTitle>إعدادات الإرسال</SectionTitle>
          <span className="flex items-center gap-2">
            <StatusPill tone={settings.configured ? "ok" : "warn"}>
              {settings.configured ? "جاهز للإرسال" : "مش جاهز"}
            </StatusPill>
            <StatusPill tone={settings.passwordSet ? "ok" : "warn"}>
              {settings.passwordSet ? "كلمة المرور محفوظة" : "مفيش كلمة مرور"}
            </StatusPill>
          </span>
        </div>
        <form action={save} className="space-y-3 p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>طريقة الإرسال</span>
              <select name="engine" defaultValue={settings.engine} className={input}>
                <option value="smtp">SMTP</option>
                <option value="mail">mail()</option>
              </select>
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>سيرفر SMTP</span>
              <input name="host" defaultValue={settings.host} dir="ltr" className={input} placeholder="smtp.example.com" />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>اسم المستخدم</span>
              <input name="username" defaultValue={settings.username} dir="ltr" className={input} placeholder="mail@yitistore.com" />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>كلمة المرور</span>
              <input
                name="password"
                type="password"
                dir="ltr"
                className={input}
                placeholder={settings.passwordSet ? "محفوظة — اتركها فاضية عشان تفضل" : "اكتب كلمة المرور"}
                autoComplete="new-password"
              />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>المنفذ</span>
              <input name="port" defaultValue={settings.port} dir="ltr" inputMode="numeric" className={input} placeholder="587" />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>التشفير</span>
              <select name="encryption" defaultValue={settings.encryption} className={input}>
                <option value="">بدون (يبدأ عادي ويترقّى)</option>
                <option value="ssl">SSL</option>
                <option value="tls">TLS</option>
              </select>
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>المهلة (ثانية)</span>
              <input name="timeout" defaultValue={settings.timeout} dir="ltr" inputMode="numeric" className={input} placeholder="5" />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>بريد المتجر (المرسل)</span>
              <input name="from" defaultValue={settings.from} dir="ltr" className={input} placeholder="info@yitistore.com" />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>اسم المتجر في الرسالة</span>
              <input name="storeName" defaultValue={settings.storeName} className={input} placeholder="يتي" />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>بريد التنبيهات (أكثر من واحد بفاصلة)</span>
              <input name="alertEmail" defaultValue={settings.alertEmail} dir="ltr" className={input} placeholder="orders@yitistore.com, owner@yitistore.com" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="alert" defaultChecked={settings.alert} className="size-4" />
            المتجر يبعت تنبيه على كل طلب جديد
          </label>
          <button type="submit" className={btnPrimary}>
            حفظ إعدادات البريد
          </button>
        </form>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <div className="border-b border-line px-3.5 py-2.5">
          <SectionTitle>تجربة الإرسال</SectionTitle>
        </div>
        <form action={test} className="space-y-3 p-3.5">
          <p className="text-xs text-muted">
            رسالة واحدة على البريد اللي تكتبه، بالإعدادات المحفوظة. لو الإرسال مش جاهز، الرسالة مش هتتبعت والسبب هيظهر فوق.
          </p>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>ابعت التجربة إلى</span>
            <input name="to" dir="ltr" className={input} placeholder="you@example.com" defaultValue={settings.from} />
          </label>
          <button type="submit" className={btnSecondary}>
            ابعت رسالة تجربة
          </button>
        </form>
        <div className="border-t border-line px-3.5 py-2.5 text-xs text-muted">
          <p>
            الحقول دي هي نفس صفوف المتجر اللي بيقراها المتجر وقت الإرسال، فمفيش إعداد تاني بيتظبط في مكان تاني.
          </p>
          {settings.keys.length > 0 ? (
            <p className="mt-1" dir="ltr">
              {settings.keys.join(" · ")}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
