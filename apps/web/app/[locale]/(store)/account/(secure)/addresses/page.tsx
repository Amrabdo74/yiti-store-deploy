import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { getSessionCustomerId } from "@/lib/session";
import { ApiError } from "@/lib/api/client";
import { addAddress, deleteAddress, listAddresses, listCountries } from "@/lib/api/account";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("دفتر العناوين") };
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

export default async function AddressesPage({ params, searchParams }: Props) {
  const t = translator(normalizeLocale((await params).locale));
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");
  const { saved, error } = await searchParams;

  const [addresses, countries] = await Promise.all([listAddresses(), listCountries()]);
  const countryName = new Map(countries.map((country) => [country.id, country.name]));
  const zoneName = new Map(countries.flatMap((country) => country.zones.map((zone) => [zone.id, zone.name] as const)));

  async function create(formData: FormData) {
    "use server";
    try {
      await addAddress({
        firstname: String(formData.get("firstname") ?? "").trim(),
        lastname: String(formData.get("lastname") ?? "").trim(),
        company: String(formData.get("company") ?? "").trim(),
        address1: String(formData.get("address1") ?? "").trim(),
        address2: String(formData.get("address2") ?? "").trim(),
        city: String(formData.get("city") ?? "").trim(),
        postcode: String(formData.get("postcode") ?? "").trim(),
        countryId: Number(formData.get("countryId") ?? "0"),
        zoneId: Number(formData.get("zoneId") ?? "0"),
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect("/account/addresses?error=1");
      throw failure;
    }
    redirect("/account/addresses?saved=1");
  }

  async function remove(formData: FormData) {
    "use server";
    const addressId = Number(formData.get("addressId") ?? "0");
    if (!Number.isInteger(addressId) || addressId <= 0) redirect("/account/addresses?error=1");
    try {
      await deleteAddress(addressId);
    } catch (failure) {
      if (failure instanceof ApiError) redirect("/account/addresses?error=1");
      throw failure;
    }
    redirect("/account/addresses?saved=1");
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink">{t("دفتر العناوين")}</h1>
      <p className="mt-1 text-sm text-muted">{t("العناوين اللي بتستخدمها في الطلبات.")}</p>

      {saved ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm text-ink-soft">
          {t("تم الحفظ.")}
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          {t("تعذّر تنفيذ الطلب. راجع البيانات وجرّب تاني.")}
        </p>
      ) : null}

      <ul className="mt-6 space-y-3">
        {addresses.map((address) => (
          <li key={address.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium text-ink">
                  {address.firstname} {address.lastname}
                  {address.company ? ` — ${address.company}` : ""}
                </div>
                <div className="mt-1 text-ink-soft">
                  {address.address1}
                  {address.address2 ? `، ${address.address2}` : ""}، {address.city}
                  {address.postcode ? ` — ${address.postcode}` : ""}
                </div>
                <div className="mt-1 text-muted">
                  {countryName.get(address.countryId) ?? ""}
                  {zoneName.get(address.zoneId) ? ` — ${zoneName.get(address.zoneId)}` : ""}
                </div>
              </div>
              <form action={remove}>
                <input type="hidden" name="addressId" value={address.id} />
                <button type="submit" className="text-sm text-accent-600 hover:underline">
                  {t("حذف")}
                </button>
              </form>
            </div>
          </li>
        ))}
        {addresses.length === 0 ? (
          <li className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted">
            {t("مفيش عناوين محفوظة بعد.")}
          </li>
        ) : null}
      </ul>

      <section className="mt-8 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <h2 className="text-lg font-semibold text-ink">{t("إضافة عنوان")}</h2>
        <form action={create} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-ink-soft">{t("الاسم الأول")}</span>
            <input name="firstname" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">{t("اسم العائلة")}</span>
            <input name="lastname" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-ink-soft">{t("الشركة (اختياري)")}</span>
            <input name="company" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-ink-soft">{t("العنوان")}</span>
            <input name="address1" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-ink-soft">{t("تفاصيل إضافية (اختياري)")}</span>
            <input name="address2" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">{t("المدينة")}</span>
            <input name="city" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">{t("الرمز البريدي (اختياري)")}</span>
            <input name="postcode" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">{t("الدولة")}</span>
            <select name="countryId" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2">
              <option value="">{t("اختر الدولة")}</option>
              {countries.map((country) => (
                <option key={country.id} value={country.id}>{country.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">{t("المنطقة")}</span>
            <select name="zoneId" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2">
              <option value="0">{t("بدون")}</option>
              {countries.map((country) => (
                <optgroup key={country.id} label={country.name}>
                  {country.zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>{zone.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="rounded-[var(--radius-card)] bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
              {t("حفظ العنوان")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
