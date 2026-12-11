import type { Metadata } from "next";
import Link from "next/link";

export const instant = false;

export const metadata: Metadata = { title: "تم التسجيل" };

/** What happens after the application: the shop waits for the admin. */
export default function RegisterDonePage() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-2xl text-brand-800">✓</span>
      <h1 className="mt-4 text-xl font-semibold text-ink">وصلنا طلبك</h1>
      <p className="mt-2 text-sm leading-7 text-muted">
        اتفتح حساب البائع باسمك، والمتجر اتحفظ في حالة «مستني موافقة». فريق يتي بيراجع البيانات وبيفعّل المتجر، وبعدها تقدر تدخل
        وتضيف منتجاتك وتستقبل أوردرات.
      </p>
      <ol className="mt-6 w-full space-y-2 text-start text-sm text-ink-soft">
        <li className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3">1. مراجعة بيانات المتجر من إدارة يتي.</li>
        <li className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3">2. تفعيل المتجر وظهوره في صفحة المتاجر.</li>
        <li className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3">3. إضافة المنتجات، وهي كمان بتتراجع قبل النشر.</li>
      </ol>
      <div className="mt-6 flex items-center gap-3">
        <Link href="/seller/login" className="rounded-[var(--radius-control)] bg-brand-800 px-5 py-2.5 text-sm text-white">
          دخول لوحة البائع
        </Link>
        <Link href="/" className="rounded-[var(--radius-control)] border border-line px-5 py-2.5 text-sm text-ink-soft">
          رجوع للمتجر
        </Link>
      </div>
    </div>
  );
}
