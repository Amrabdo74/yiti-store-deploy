import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminSetCountryStatus,
  adminSetCurrencyStatus,
  adminSetLanguageStatus,
  adminState,
  adminStoreSettings,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "اللغات والعملات والدول" };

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
 * What the storefront offers in languages, currencies and countries.
 *
 * These are switches with a visible effect: a closed language cannot be
 * browsed, a closed currency cannot be paid in, a closed country cannot be
 * delivered to. The store's own language and currency cannot be closed at all,
 * and neither can the last one left open.
 */
export default async function StoreSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function toggleLanguage(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const status = String(formData.get("status")) === "1";
    if (!Number.isInteger(id)) return;
    await run(() => adminSetLanguageStatus(id, status), "/admin/store-settings");
  }

  async function toggleCurrency(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const status = String(formData.get("status")) === "1";
    if (!Number.isInteger(id)) return;
    await run(() => adminSetCurrencyStatus(id, status), "/admin/store-settings");
  }

  async function toggleCountry(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const status = String(formData.get("status")) === "1";
    if (!Number.isInteger(id)) return;
    await run(() => adminSetCountryStatus(id, status), "/admin/store-settings");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="اللغات والعملات والدول" meta="اللي المتجر بيعرضه للزائر: لغات البيع، عملات الدفع، ودول التوصيل." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body toggleLanguage={toggleLanguage} toggleCurrency={toggleCurrency} toggleCountry={toggleCountry} />
      </Suspense>
    </div>
  );
}

type Actions = {
  toggleLanguage: (formData: FormData) => Promise<void>;
  toggleCurrency: (formData: FormData) => Promise<void>;
  toggleCountry: (formData: FormData) => Promise<void>;
};

async function Body(actions: Actions) {
  let data;
  try {
    data = await adminStoreSettings();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }
  const { languages, currencies, countries } = data;
  const openCountries = countries.filter((country) => country.status).length;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">اللغات ({languages.length})</h2>
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اللغة</th>
                <th className={th}>الكود</th>
                <th className={th}>الحالة</th>
                <th className={th}> </th>
              </tr>
            </thead>
            <tbody>
              {languages.map((language) => (
                <tr key={language.id}>
                  <td className={`${td} font-medium text-ink`} data-label="اللغة">
                    {language.name}
                    {language.isDefault ? <span className="ms-2 text-xs text-muted">(الافتراضية)</span> : null}
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="الكود">
                    {language.code}
                  </td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={language.status ? "ok" : "neutral"}>{language.status ? "مفتوحة" : "مقفولة"}</StatusPill>
                  </td>
                  <td className={td}>
                    <form action={actions.toggleLanguage}>
                      <input type="hidden" name="id" value={language.id} />
                      <input type="hidden" name="status" value={language.status ? "0" : "1"} />
                      <button
                        type="submit"
                        disabled={language.isDefault}
                        className="text-xs text-brand-700 hover:underline disabled:cursor-not-allowed disabled:text-muted"
                      >
                        {language.status ? "اقفل" : "افتح"}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">العملات ({currencies.length})</h2>
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>العملة</th>
                <th className={th}>الكود</th>
                <th className={th}>القيمة</th>
                <th className={th}>الحالة</th>
                <th className={th}> </th>
              </tr>
            </thead>
            <tbody>
              {currencies.map((currency) => (
                <tr key={currency.id}>
                  <td className={`${td} font-medium text-ink`} data-label="العملة">
                    {currency.title}
                    {currency.isStore ? <span className="ms-2 text-xs text-muted">(عملة المتجر)</span> : null}
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="الكود">
                    {currency.code}
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="القيمة">
                    {currency.value}
                  </td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={currency.status ? "ok" : "neutral"}>{currency.status ? "مفتوحة" : "مقفولة"}</StatusPill>
                  </td>
                  <td className={td}>
                    <form action={actions.toggleCurrency}>
                      <input type="hidden" name="id" value={currency.id} />
                      <input type="hidden" name="status" value={currency.status ? "0" : "1"} />
                      <button
                        type="submit"
                        disabled={currency.isStore}
                        className="text-xs text-brand-700 hover:underline disabled:cursor-not-allowed disabled:text-muted"
                      >
                        {currency.status ? "اقفل" : "افتح"}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">
          الدول ({openCountries} مفتوحة من {countries.length})
        </h2>
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الدولة</th>
                <th className={th}>الكود</th>
                <th className={th}>مناطق</th>
                <th className={th}>الحالة</th>
                <th className={th}> </th>
              </tr>
            </thead>
            <tbody>
              {countries.map((country) => (
                <tr key={country.id}>
                  <td className={`${td} font-medium text-ink`} data-label="الدولة">{country.name}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="الكود">
                    {country.isoCode}
                  </td>
                  <td className={`${td} text-ink-soft`} data-label="مناطق">{country.zoneCount}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={country.status ? "ok" : "neutral"}>{country.status ? "مفتوحة" : "مقفولة"}</StatusPill>
                  </td>
                  <td className={td}>
                    <form action={actions.toggleCountry}>
                      <input type="hidden" name="id" value={country.id} />
                      <input type="hidden" name="status" value={country.status ? "0" : "1"} />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        {country.status ? "اقفل" : "افتح"}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
