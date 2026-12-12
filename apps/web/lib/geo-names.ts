import type { Locale } from "./i18n/config";

/**
 * Country, region and shipping-method names in both languages.
 *
 * The old store keeps one name per country and per region, and its rows are a
 * mixture: some are English, some Arabic. A page has to print them in the
 * language it is showing, so the names the store sells to are listed here in
 * both languages and looked up by the stored name. A name that is not listed is
 * printed exactly as stored rather than guessed at.
 */
type Pair = { ar: string; en: string };

const COUNTRIES: Pair[] = [
  { ar: "العراق", en: "Iraq" },
  { ar: "الإمارات", en: "United Arab Emirates" },
  { ar: "الكويت", en: "Kuwait" },
  { ar: "المملكة العربية السعودية", en: "Saudi Arabia" },
  { ar: "الولايات المتحدة", en: "United States" },
  { ar: "عمان", en: "Oman" },
  { ar: "قطر", en: "Qatar" },
  { ar: "مصر", en: "Egypt" },
  { ar: "البحرين", en: "Bahrain" },
  { ar: "اليمن", en: "Yemen" },
];

const OMAN_ZONES: Pair[] = [
  { ar: "مسقط", en: "Muscat" },
  { ar: "ظفار", en: "Dhofar" },
  { ar: "مسندم", en: "Musandam" },
  { ar: "الباطنة", en: "Al Batinah" },
  { ar: "الداخلية", en: "Ad Dakhiliyah" },
  { ar: "الظاهرة", en: "Ad Dhahirah" },
  { ar: "الوسطى", en: "Al Wusta" },
  { ar: "الشرقية", en: "Ash Sharqiyah" },
];

const EGYPT_ZONES: Pair[] = [
  { ar: "القاهرة", en: "Cairo" },
  { ar: "الإسكندرية", en: "Alexandria" },
  { ar: "الجيزة", en: "Giza" },
  { ar: "القليوبية", en: "Qalyubia" },
  { ar: "بورسعيد", en: "Port Said" },
  { ar: "السويس", en: "Suez" },
  { ar: "الإسماعيلية", en: "Ismailia" },
  { ar: "دمياط", en: "Damietta" },
  { ar: "الدقهلية", en: "Dakahlia" },
  { ar: "الشرقية", en: "Sharqia" },
  { ar: "الغربية", en: "Gharbia" },
  { ar: "كفر الشيخ", en: "Kafr El Sheikh" },
  { ar: "المنوفية", en: "Monufia" },
  { ar: "البحيرة", en: "Beheira" },
  { ar: "المنيا", en: "Minya" },
  { ar: "أسيوط", en: "Asyut" },
  { ar: "سوهاج", en: "Sohag" },
  { ar: "قنا", en: "Qena" },
  { ar: "الأقصر", en: "Luxor" },
  { ar: "أسوان", en: "Aswan" },
  { ar: "البحر الأحمر", en: "Red Sea" },
  { ar: "الوادي الجديد", en: "New Valley" },
  { ar: "مطروح", en: "Matrouh" },
  { ar: "شمال سيناء", en: "North Sinai" },
  { ar: "جنوب سيناء", en: "South Sinai" },
  { ar: "بني سويف", en: "Beni Suef" },
  { ar: "الفيوم", en: "Fayoum" },
];

/** The store's own shipping method, which the old store names in Arabic. */
const SHIPPING_METHODS: Pair[] = [
  { ar: "شحن بواسطة يتي", en: "Shipping by Yiti" },
  { ar: "الشحن بواسطة يتي", en: "Shipping by Yiti" },
];

/**
 * A name as it is compared: the store's rows differ in the little things
 * (الامارات / الإمارات), so the hamza forms, the taa marbuta and the spacing are
 * all levelled before a lookup.
 */
function key(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u0640\u064B-\u0652]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ");
}

const INDEX = new Map<string, Pair>();
for (const pair of [...COUNTRIES, ...OMAN_ZONES, ...EGYPT_ZONES, ...SHIPPING_METHODS]) {
  INDEX.set(key(pair.ar), pair);
  INDEX.set(key(pair.en), pair);
}

/** The name in the language being read, or the stored name when it is not listed. */
export function localizeName(stored: string, locale: Locale): string {
  // The Arabic store prints a name exactly as its row stores it, which is what
  // the old store does: some of its rows are English and stay English there.
  if (locale !== "en") return stored;
  return INDEX.get(key(stored))?.en ?? stored;
}
