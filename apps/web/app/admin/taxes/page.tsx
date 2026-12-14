import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminAddTaxRule,
  adminCreateTaxClass,
  adminCreateTaxRate,
  adminDeleteTaxClass,
  adminDeleteTaxRate,
  adminDeleteTaxRule,
  adminState,
  adminTaxes,
  adminUpdateTaxClass,
  adminUpdateTaxRate,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "نوع الضريبة" };

const BASED_LABELS: Record<string, string> = {
  store: "عنوان المتجر",
  payment: "عنوان الدفع",
  shipping: "عنوان الشحن",
};

async function run(action: () => Promise<unknown>, back: string) {
  "use server";
  try {
    await action();
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`${back}?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath(back);
  redirect(`${back}?ok=1`);
}

/**
 * Tax rates and the classes that group them.
 *
 * A product carries a class, the class lists rates, and a rate is a percentage
 * or a fixed amount for a geo zone. Nothing here changes an existing order: a
 * placed order keeps the tax it was charged.
 */
export default async function TaxesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; section?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error, section } = await searchParams;
  // The old store has two screens here — سعر الضريبة and نوع الضريبة — so this page serves one at a time.
  const showRates = section !== "classes";
  const showClasses = section !== "rates";

  async function createRate(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    const rate = Number(formData.get("rate"));
    const type = String(formData.get("type") ?? "P");
    const geoZoneId = Number(formData.get("geoZoneId") ?? 0);
    if (name === "" || !Number.isFinite(rate)) {
      redirect(`/admin/taxes?error=${encodeURIComponent("اسم النسبة وقيمتها مطلوبين.")}`);
    }
    await run(() => adminCreateTaxRate({ name, rate, type, geoZoneId }), "/admin/taxes");
  }

  async function updateRate(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const rate = Number(formData.get("rate"));
    const type = String(formData.get("type") ?? "P");
    const geoZoneId = Number(formData.get("geoZoneId") ?? 0);
    if (!Number.isInteger(id) || name === "" || !Number.isFinite(rate)) return;
    await run(() => adminUpdateTaxRate(id, { name, rate, type, geoZoneId }), "/admin/taxes");
  }

  async function deleteRate(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteTaxRate(id), "/admin/taxes");
  }

  async function createClass(formData: FormData) {
    "use server";
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    if (title === "") redirect(`/admin/taxes?error=${encodeURIComponent("اسم الفئة مطلوب.")}`);
    await run(() => adminCreateTaxClass({ title, description }), "/admin/taxes");
  }

  async function updateClass(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    if (!Number.isInteger(id) || title === "") return;
    await run(() => adminUpdateTaxClass(id, { title, description }), "/admin/taxes");
  }

  async function deleteClass(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteTaxClass(id), "/admin/taxes");
  }

  async function addRule(formData: FormData) {
    "use server";
    const classId = Number(formData.get("classId"));
    const rateId = Number(formData.get("rateId"));
    const based = String(formData.get("based") ?? "store");
    if (!Number.isInteger(classId) || !Number.isInteger(rateId) || rateId <= 0) {
      redirect(`/admin/taxes?error=${encodeURIComponent("اختار نسبة قبل الإضافة.")}`);
    }
    await run(() => adminAddTaxRule(classId, { rateId, based }), "/admin/taxes");
  }

  async function deleteRule(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteTaxRule(id), "/admin/taxes");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={section === "classes" ? "نوع الضريبة" : "سعر الضريبة"}
        meta="النسب الضريبية وفئاتها — كل منتج بيتسجّل على فئة، والفئة بتحدد النسب اللي بتتطبق."
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body createRate={createRate}
          updateRate={updateRate}
          deleteRate={deleteRate}
          createClass={createClass}
          updateClass={updateClass}
          deleteClass={deleteClass}
          addRule={addRule}
          deleteRule={deleteRule} showRates={showRates} showClasses={showClasses} />
      </Suspense>
    </div>
  );
}

type Actions = {
  createRate: (formData: FormData) => Promise<void>;
  updateRate: (formData: FormData) => Promise<void>;
  deleteRate: (formData: FormData) => Promise<void>;
  createClass: (formData: FormData) => Promise<void>;
  updateClass: (formData: FormData) => Promise<void>;
  deleteClass: (formData: FormData) => Promise<void>;
  addRule: (formData: FormData) => Promise<void>;
  deleteRule: (formData: FormData) => Promise<void>;
};

type BodyProps = Actions & { showRates: boolean; showClasses: boolean };

async function Body({ showRates, showClasses, ...actions }: BodyProps) {
  let data;
  try {
    data = await adminTaxes();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }
  const { rates, classes, zones } = data;

  return (
    <div className="space-y-8">
      {showRates ? (
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">النسب الضريبية</h2>

        <form action={actions.createRate} className="flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم</span>
            <input name="name" required maxLength={32} className={`${input} w-40`} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>القيمة</span>
            <input name="rate" type="number" step="0.0001" required className={`${input} w-28`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>النوع</span>
            <select name="type" defaultValue="P" className={`${input} w-32`}>
              <option value="P">نسبة %</option>
              <option value="F">مبلغ ثابت</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>المنطقة الجغرافية</span>
            <select name="geoZoneId" defaultValue="0" className={`${input} w-48`}>
              <option value="0">كل المناطق</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة نسبة
          </button>
        </form>

        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>النسبة</th>
                <th className={th}>القيمة</th>
                <th className={th}>النوع</th>
                <th className={th}>المنطقة</th>
                <th className={th}>فئات بتستخدمها</th>
                <th className={th}>تحرير</th>
                <th className={th}> </th>
              </tr>
            </thead>
            <tbody>
              {rates.length === 0 ? (
                <tr>
                  <td className={`${td} text-muted`} colSpan={7}>
                    مفيش نسب ضريبية مسجّلة.
                  </td>
                </tr>
              ) : (
                rates.map((rate) => (
                  <tr key={rate.id}>
                    <td className={`${td} font-medium text-ink`} data-label="النسبة">{rate.name}</td>
                    <td className={`${td} text-ink-soft`} dir="ltr" data-label="القيمة">
                      {rate.type === "P" ? `${rate.rate}%` : rate.rate}
                    </td>
                    <td className={`${td} text-ink-soft`} data-label="النوع">{rate.type === "P" ? "نسبة" : "مبلغ ثابت"}</td>
                    <td className={`${td} text-ink-soft`} data-label="المنطقة">{rate.geoZone || "كل المناطق"}</td>
                    <td className={`${td} text-ink-soft`} data-label="فئات بتستخدمها">{rate.usedByClasses}</td>
                    <td className={td} data-label="تحرير">
                      <form action={actions.updateRate} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="id" value={rate.id} />
                        <input name="name" defaultValue={rate.name} maxLength={32} className={`${input} w-32`} />
                        <input
                          name="rate"
                          type="number"
                          step="0.0001"
                          defaultValue={rate.rate}
                          className={`${input} w-24`}
                          dir="ltr"
                        />
                        <select name="type" defaultValue={rate.type} className={`${input} w-28`}>
                          <option value="P">نسبة %</option>
                          <option value="F">مبلغ ثابت</option>
                        </select>
                        <select name="geoZoneId" defaultValue="0" className={`${input} w-36`}>
                          <option value="0">كل المناطق</option>
                          {zones.map((zone) => (
                            <option key={zone.id} value={zone.id}>
                              {zone.name}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="text-xs text-brand-700 hover:underline">
                          حفظ
                        </button>
                      </form>
                    </td>
                    <td className={td}>
                      <form action={actions.deleteRate}>
                        <input type="hidden" name="id" value={rate.id} />
                        <ConfirmButton label="حذف" message={`حذف النسبة «${rate.name}»؟`} />
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      ) : null}
      {showClasses ? (
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">نوع الضريبة</h2>

        <form action={actions.createClass} className="flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الفئة</span>
            <input name="title" required maxLength={32} className={`${input} w-48`} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الوصف</span>
            <input name="description" maxLength={255} className={`${input} w-64`} />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة فئة
          </button>
        </form>

        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>عنوان نوع الضريبة</th>
                <th className={th}>تحرير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {classes.map((taxClass) => (
                <tr key={taxClass.id}>
                  <td className={`${td} text-ink`} data-label="عنوان نوع الضريبة">{taxClass.title || "—"}</td>
                  <td className={td} data-label="تحرير">
                    <details>
                      <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                          <form action={actions.updateClass} className="flex flex-wrap items-end gap-2">
                            <input type="hidden" name="id" value={taxClass.id} />
                            <label className="space-y-1">
                              <span className={fieldLabel}>عنوان نوع الضريبة</span>
                              <input name="title" defaultValue={taxClass.title} maxLength={32} className={`${input} w-44`} />
                            </label>
                            <label className="space-y-1">
                              <span className={fieldLabel}>الوصف</span>
                              <input name="description" defaultValue={taxClass.description} maxLength={255} className={`${input} w-56`} />
                            </label>
                            <button type="submit" className={btnPrimary}>
                              حفظ
                            </button>
                          </form>
                          <form action={actions.deleteClass}>
                            <input type="hidden" name="id" value={taxClass.id} />
                            <ConfirmButton label="حذف الفئة" message={`حذف فئة «${taxClass.title}»؟`} />
                          </form>
                        </div>

                        <table className="w-full text-sm">
                          <thead>
                            <tr>
                              <th className={`${th} text-xs`}>النسبة</th>
                              <th className={`${th} text-xs`}>القيمة</th>
                              <th className={`${th} text-xs`}>الأساس</th>
                              <th className={`${th} text-xs`}> </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {taxClass.rules.map((rule) => (
                              <tr key={rule.id}>
                                <td className={`${td} text-ink`} data-label="النسبة">{rule.rateName}</td>
                                <td className={`${td} text-ink-soft`} dir="ltr" data-label="القيمة">
                                  {rule.rate}
                                </td>
                                <td className={`${td} text-ink-soft`} data-label="الأساس">{BASED_LABELS[rule.based] ?? rule.based}</td>
                                <td className={td}>
                                  <form action={actions.deleteRule}>
                                    <input type="hidden" name="id" value={rule.id} />
                                    <ConfirmButton label="شيل" message="شيل النسبة من الفئة دي؟" />
                                  </form>
                                </td>
                              </tr>
                            ))}
                            {taxClass.rules.length === 0 ? (
                              <tr>
                                <td className={`${td} text-muted`} colSpan={4}>
                                  مفيش نسب مربوطة بالفئة دي.
                                </td>
                              </tr>
                            ) : null}
                          </tbody>
                        </table>

                        <form action={actions.addRule} className="flex flex-wrap items-end gap-2">
                          <input type="hidden" name="classId" value={taxClass.id} />
                          <select name="rateId" defaultValue="0" className={`${input} w-48`}>
                            <option value="0">اختار نسبة</option>
                            {rates.map((rate) => (
                              <option key={rate.id} value={rate.id}>
                                {rate.name} ({rate.type === "P" ? `${rate.rate}%` : rate.rate})
                              </option>
                            ))}
                          </select>
                          <select name="based" defaultValue="store" className={`${input} w-40`}>
                            {Object.entries(BASED_LABELS).map(([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                          <button type="submit" className="pb-2 text-xs text-brand-700 hover:underline">
                            اربط النسبة
                          </button>
                        </form>
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
              {classes.length === 0 ? (
                <tr>
                  <td className={`${td} text-muted`} colSpan={2}>
                    مفيش فئات ضريبية لسه.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
      ) : null}
    </div>
  );
}
