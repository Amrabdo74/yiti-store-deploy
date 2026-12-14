import { db } from "../common/db";

/**
 * The store's languages, currencies and countries.
 *
 * These decide what the storefront offers: a language that is off cannot be
 * browsed, a currency that is off cannot be paid in, and a country that is off
 * cannot be delivered to. The default language and the store currency are read
 * from the store's own settings and are never switched off from here, because
 * turning either one off would take the whole store down.
 */

export type AdminLanguageRow = {
  id: number;
  name: string;
  code: string;
  status: boolean;
  isDefault: boolean;
};

export type AdminCurrencyRow = {
  id: number;
  title: string;
  code: string;
  value: number;
  status: boolean;
  isStore: boolean;
};

export type AdminCountryRow = {
  id: number;
  name: string;
  isoCode: string;
  status: boolean;
  zoneCount: number;
};

const SETTING_KEYS = ["config_language", "config_currency"];

async function storeSettings(): Promise<Map<string, string>> {
  const rows = await db.setting.findMany({ where: { key: { in: SETTING_KEYS } }, select: { key: true, value: true } });
  return new Map(rows.map((row) => [row.key, row.value ?? ""]));
}

export async function listLanguages(): Promise<AdminLanguageRow[]> {
  const [rows, settings] = await Promise.all([
    db.language.findMany({ orderBy: [{ sort_order: "asc" }, { language_id: "asc" }] }),
    storeSettings(),
  ]);
  const defaultCode = (settings.get("config_language") ?? "").trim().toLowerCase();
  return rows.map((row) => ({
    id: row.language_id,
    name: row.name,
    code: row.code,
    status: row.status,
    isDefault: defaultCode !== "" && row.code.toLowerCase() === defaultCode,
  }));
}

export async function setLanguageStatus(id: number, status: boolean): Promise<void> {
  const languages = await listLanguages();
  const target = languages.find((language) => language.id === id);
  if (!target) throw new Error("language-missing");
  if (!status && target.isDefault) throw new Error("default-language");
  if (!status && languages.filter((language) => language.status).length <= 1) throw new Error("last-language");
  await db.language.update({ where: { language_id: id }, data: { status } });
}

export async function listCurrencies(): Promise<AdminCurrencyRow[]> {
  const [rows, settings] = await Promise.all([
    db.currency.findMany({ orderBy: { currency_id: "asc" } }),
    storeSettings(),
  ]);
  const storeCode = (settings.get("config_currency") ?? "").trim().toUpperCase();
  return rows.map((row) => ({
    id: row.currency_id,
    title: row.title,
    code: row.code,
    value: Number(row.value),
    status: row.status,
    isStore: storeCode !== "" && row.code.toUpperCase() === storeCode,
  }));
}

export async function setCurrencyStatus(id: number, status: boolean): Promise<void> {
  const currencies = await listCurrencies();
  const target = currencies.find((currency) => currency.id === id);
  if (!target) throw new Error("currency-missing");
  if (!status && target.isStore) throw new Error("store-currency");
  if (!status && currencies.filter((currency) => currency.status).length <= 1) throw new Error("last-currency");
  await db.currency.update({
    where: { currency_id: id },
    data: { status, date_modified: new Date() },
  });
}

export async function listCountries(): Promise<AdminCountryRow[]> {
  const [rows, counts] = await Promise.all([
    db.country.findMany({ orderBy: { name: "asc" } }),
    db.zone.groupBy({ by: ["country_id"], _count: { zone_id: true } }),
  ]);
  const countByCountry = new Map(counts.map((row) => [row.country_id, row._count.zone_id]));
  return rows.map((row) => ({
    id: row.country_id,
    name: row.name,
    isoCode: row.iso_code_2,
    status: row.status,
    zoneCount: countByCountry.get(row.country_id) ?? 0,
  }));
}

export async function setCountryStatus(id: number, status: boolean): Promise<void> {
  await db.country.update({ where: { country_id: id }, data: { status } });
}

/**
 * One row of oc_setting, as the old admin wrote it.
 *
 * The storefront needs a few values the old modules kept here — the 404 picture is one — and
 * they are read by key, exactly as the old module read `module_page404_image`.
 */
export async function readSetting(key: string): Promise<string> {
  const row = await db.setting.findFirst({ where: { key }, select: { value: true } });
  return (row?.value ?? "").trim();
}
