import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminReturnStatuses, adminSaveSettings, adminSettings, adminState, adminStatuses } from "@/lib/api/admin";
import {
  ErrorNote,
  Notice,
  PageHeader,
  SectionTitle,
  StatusPill,
  btnPrimary,
  fieldLabel,
  input,
} from "../ui";

export const metadata: Metadata = { title: "الإعدادات" };
export const instant = false;

type Props = { searchParams: Promise<{ saved?: string; error?: string; card?: string }> };

type Status = { id: number; name: string };

/**
 * The store's own settings, in the four groups the storefront actually reads.
 *
 * Money and payment switches carry a confirmation box: they change what every
 * new order costs or whether a card can be charged at all. The Thawani keys are
 * shown as present or missing and can never be typed here.
 */
export default async function AdminSettingsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { saved, error, card } = await searchParams;

  let settings: Awaited<ReturnType<typeof adminSettings>> | null = null;
  let statuses: Status[] = [];
  let returnStatuses: Status[] = [];
  let failed = false;
  try {
    [settings, statuses, returnStatuses] = await Promise.all([
      adminSettings(),
      adminStatuses().catch(() => []),
      adminReturnStatuses().catch(() => []),
    ]);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function save(formData: FormData) {
    "use server";
    const group = String(formData.get("group") ?? "");
    const back = `/admin/settings?card=${encodeURIComponent(group)}`;
    const patch: Record<string, string | string[]> = {};

    const text = (name: string) => String(formData.get(name) ?? "").trim();
    const flag = (name: string) => (formData.get(name) === "on" ? "1" : "0");

    try {
      if (group === "shipping") {
        if (formData.get("confirm") !== "on") redirect(`${back}&error=confirm`);
        patch.shipping_flat_title = text("shipping_flat_title");
        patch.shipping_flat_cost = text("shipping_flat_cost");
        patch.shipping_flat_status = flag("shipping_flat_status");
      } else if (group === "payment") {
        if (formData.get("confirm") !== "on") redirect(`${back}&error=confirm`);
        patch.payment_thawani_status = flag("payment_thawani_status");
        patch.payment_thawani_test = text("payment_thawani_test");
        patch.payment_thawani_order_status_id = text("payment_thawani_order_status_id");
      } else if (group === "invoice") {
        patch.config_invoice_prefix = text("config_invoice_prefix");
        patch.config_complete_status = formData.getAll("config_complete_status").map(String);
      } else if (group === "statuses") {
        patch.config_return_status_id = text("config_return_status_id");
        patch.config_cancel_status_id = text("config_cancel_status_id");
      } else {
        redirect("/admin/settings?error=1");
      }

      await adminSaveSettings(group as "shipping" | "payment" | "invoice" | "statuses", patch);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`${back}&error=1`);
      throw failure;
    }
    redirect(`${back}&saved=1`);
  }

  if (failed || !settings) {
    return (
      <div className="space-y-4">
        <PageHeader title="الإعدادات" meta="—" />
        <ErrorNote>تعذّر تحميل الإعدادات. جرّب تحديث الصفحة.</ErrorNote>
      </div>
    );
  }

  const v = settings.values;
  // The old store keeps this one serialized (["1"]), so the ids are read the
  // same way the order code reads them: every number in the value.
  const completeStatuses = [...(v.config_complete_status ?? "").matchAll(/\d+/g)]
    .map((match) => Number(match[0]))
    .filter((id) => Number.isInteger(id) && id > 0);

  const cardNote = (name: string) =>
    saved && card === name ? (
      <Notice>تم الحفظ. التغيير ساري من الطلب الجاي.</Notice>
    ) : error === "confirm" && card === name ? (
      <ErrorNote>لازم تأكّد التغيير في المربع قبل الحفظ.</ErrorNote>
    ) : error && card === name ? (
      <ErrorNote>تعذّر الحفظ. راجع القيم وجرّب تاني.</ErrorNote>
    ) : null;

  const statusOptions = statuses.map((status) => (
    <option key={status.id} value={status.id}>
      {status.id} — {status.name}
    </option>
  ));

  return (
    <div className="space-y-4">
      <PageHeader
        title="الإعدادات"
        meta="بتتقرأ من المتجر مع كل طلب — مفيش حاجة محتاجة إعادة نشر"
      />

      {saved || error ? null : (
        <p className="text-xs text-muted">
          الحقول المعلّمة «حساس» بتغيّر تكلفة أو تفعيل حقيقي، فلازم تأكيد قبل الحفظ.
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-[var(--radius-card)] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
            <SectionTitle>الشحن</SectionTitle>
            <StatusPill tone={v.shipping_flat_status === "1" ? "ok" : "neutral"}>
              {v.shipping_flat_status === "1" ? "مفعّل" : "مقفول"}
            </StatusPill>
          </div>
          <form action={save} className="space-y-3 p-3.5">
            <input type="hidden" name="group" value="shipping" />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>اسم طريقة الشحن</span>
                <input name="shipping_flat_title" defaultValue={v.shipping_flat_title ?? ""} className={input} />
              </label>
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>تكلفة الشحن (ر.ع.)</span>
                <input
                  name="shipping_flat_cost"
                  defaultValue={v.shipping_flat_cost ?? ""}
                  inputMode="decimal"
                  dir="ltr"
                  className={`${input} text-start`}
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input
                type="checkbox"
                name="shipping_flat_status"
                defaultChecked={v.shipping_flat_status === "1"}
                className="size-4"
              />
              الشحن مضاف على كل طلب
            </label>
            <label className="flex items-start gap-2 rounded-[var(--radius-control)] border border-warn-100 bg-warn-100/60 px-3 py-2 text-xs text-warn-700">
              <input type="checkbox" name="confirm" className="mt-0.5 size-4" />
              <span>أوافق على تغيير تكلفة الشحن أو تفعيله — ده بيأثر على كل طلب جديد.</span>
            </label>
            {cardNote("shipping")}
            <button type="submit" className={btnPrimary}>
              حفظ الشحن
            </button>
          </form>
        </section>

        {/* ---------------------------------------------------------------- */}
        <section className="rounded-[var(--radius-card)] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
            <SectionTitle>الدفع بالبطاقة (ثواني)</SectionTitle>
            <StatusPill tone={v.payment_thawani_status === "1" ? "ok" : "neutral"}>
              {v.payment_thawani_status === "1" ? "مفعّل" : "مقفول"}
            </StatusPill>
          </div>
          <form action={save} className="space-y-3 p-3.5">
            <input type="hidden" name="group" value="payment" />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>بوابة الدفع</span>
                <select
                  name="payment_thawani_test"
                  defaultValue={
                    v.payment_thawani_test === "uat"
                      ? "uat"
                      : v.payment_thawani_test === "production"
                        ? "production"
                        : "live"
                  }
                  className={input}
                >
                  <option value="production">الحقيقية (production)</option>
                  <option value="live">الحقيقية (live)</option>
                  <option value="uat">الاختبار (uat)</option>
                </select>
              </label>
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>حالة الطلب بعد الدفع</span>
                <select
                  name="payment_thawani_order_status_id"
                  defaultValue={v.payment_thawani_order_status_id ?? ""}
                  className={input}
                >
                  <option value="">اختر الحالة</option>
                  {statusOptions}
                </select>
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input
                type="checkbox"
                name="payment_thawani_status"
                defaultChecked={v.payment_thawani_status === "1"}
                className="size-4"
              />
              الدفع بالبطاقة متاح في صفحة الطلب
            </label>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>مفتاح السري:</span>
              <StatusPill tone={settings.keys.secretKey ? "ok" : "danger"}>
                {settings.keys.secretKey ? "موجود" : "ناقص"}
              </StatusPill>
              <span>المفتاح العام:</span>
              <StatusPill tone={settings.keys.publishableKey ? "ok" : "danger"}>
                {settings.keys.publishableKey ? "موجود" : "ناقص"}
              </StatusPill>
              <span className="text-line-strong">·</span>
              <span>المفاتيح بتتظبط من إعدادات المتجر نفسها، مش من الشاشة دي.</span>
            </div>
            <label className="flex items-start gap-2 rounded-[var(--radius-control)] border border-warn-100 bg-warn-100/60 px-3 py-2 text-xs text-warn-700">
              <input type="checkbox" name="confirm" className="mt-0.5 size-4" />
              <span>أوافق على تغيير تفعيل الدفع أو البوابة — ده بيأثر على قدرة العميل على الدفع.</span>
            </label>
            {cardNote("payment")}
            <button type="submit" className={btnPrimary}>
              حفظ الدفع
            </button>
          </form>
        </section>

        {/* ---------------------------------------------------------------- */}
        <section className="rounded-[var(--radius-card)] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
            <SectionTitle>الفواتير</SectionTitle>
            <StatusPill tone="neutral">{completeStatuses.length} حالة مكتملة</StatusPill>
          </div>
          <form action={save} className="space-y-3 p-3.5">
            <input type="hidden" name="group" value="invoice" />
            <label className="block sm:max-w-[220px]">
              <span className={`mb-1 block ${fieldLabel}`}>بادئة رقم الفاتورة</span>
              <input name="config_invoice_prefix" defaultValue={v.config_invoice_prefix ?? ""} dir="ltr" className={`${input} text-start`} />
            </label>
            <div>
              <span className={`mb-1 block ${fieldLabel}`}>
                الحالات اللي بتعتبر الطلب مكتمل وبتاخد رقم فاتورة
              </span>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {statuses.map((status) => (
                  <label key={status.id} className="flex items-center gap-2 text-sm text-ink-soft">
                    <input
                      type="checkbox"
                      name="config_complete_status"
                      value={status.id}
                      defaultChecked={completeStatuses.includes(status.id)}
                      className="size-4"
                    />
                    <span className="min-w-0 truncate">{status.name}</span>
                  </label>
                ))}
              </div>
            </div>
            {cardNote("invoice")}
            <button type="submit" className={btnPrimary}>
              حفظ الفواتير
            </button>
          </form>
        </section>

        {/* ---------------------------------------------------------------- */}
        <section className="rounded-[var(--radius-card)] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
            <SectionTitle>حالات المتجر</SectionTitle>
          </div>
          <form action={save} className="space-y-3 p-3.5">
            <input type="hidden" name="group" value="statuses" />
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>حالة طلب الإرجاع</span>
              <select name="config_return_status_id" defaultValue={v.config_return_status_id ?? ""} className={input}>
                <option value="">اختر الحالة</option>
                {returnStatuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.id} — {status.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>حالة الإلغاء (بترجّع المخزون)</span>
              <select name="config_cancel_status_id" defaultValue={v.config_cancel_status_id ?? ""} className={input}>
                <option value="">اختر الحالة</option>
                {statusOptions}
              </select>
              <span className="mt-1 block text-xs text-muted">
                لما الطلب يوصل الحالة دي، الكميات بترجع للمخزون تلقائيًا.
              </span>
            </label>
            {cardNote("statuses")}
            <button type="submit" className={btnPrimary}>
              حفظ الحالات
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
