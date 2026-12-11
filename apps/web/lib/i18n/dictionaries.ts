import type { Locale } from "./config";

/**
 * Interface copy, keyed by the Arabic the store already shows.
 *
 * Arabic renders its own key, so the Arabic store is unchanged by construction;
 * English reads this table and falls back to the Arabic when a key is missing,
 * which keeps a half-translated screen honest instead of blank.
 */
const en: Record<string, string> = {
  // Header and menu
  "التنقل الرئيسي": "Main navigation",
  "كل المنتجات": "All Products",
  "الأقسام": "Categories",
  "وصل حديثًا": "New Arrivals",
  "حسابي": "My Account",
  "السلة": "Cart",
  "البراندات": "Brands",
  "الأقسام والقائمة": "Categories and menu",
  "إغلاق القائمة": "Close menu",
  "إغلاق": "Close",
  "اللغة": "Language",

  // Search
  "البحث في المتجر": "Search the store",
  "ابحث عن منتج أو كود…": "Search for a product or code…",
  "اكتب اسم المنتج أو الكود…": "Type a product name or code…",
  "كلمة البحث": "Search term",
  "بحث": "Search",
  "نتائج البحث": "Search results",
  "عرض كل النتائج": "View all results",
  "بيدوّر…": "Searching…",
  "البحث مش متاح دلوقتي، جرّب تاني.": "Search is unavailable right now, try again.",
  "نتيجة": "results",
  "مفيش نتائج لـ": "No results for",

  // Footer
  "روابط": "Links",
  "المتجر": "Store",
  "تواصل معنا": "Contact us",
  "تليفون": "Phone",
  "فاكس": "Fax",
  "سلطنة عمان": "Sultanate of Oman",
  "مسقط": "Muscat",
  "جميع الحقوق محفوظة. الأسعار بالريال العماني": "All rights reserved. Prices in Omani Rial",
  "الأسعار معروضة بثلاث خانات عشرية.": "Prices are shown with three decimal places.",
  "تسوق إلكتروني في سلطنة عمان | عروض وتخفيضات":
    "Online shopping in Oman | offers and discounts",

  // Home
  "كل الجديد": "All new",
  "عرض الكل": "View all",
  "المنتجات": "Products",
  "منتج": "products",
  "مفيش أقسام": "No categories",
  "الداتابيز مفيهاش أقسام منشورة لحد الآن.":
    "The database has no published categories yet.",
  "المتجر مفيهوش منتجات مفعّلة لحد الآن.": "The store has no active products yet.",
  "مفيش منتجات في الأقسام": "No products in the categories",
  "الأقسام موجودة لكن مفيهاش منتجات منشورة لحد الآن.":
    "The categories exist but have no published products yet.",
};

export function translate(locale: Locale, source: string): string {
  if (locale === "ar") return source;
  return en[source] ?? source;
}

export function translator(locale: Locale) {
  return (source: string) => translate(locale, source);
}

export type Translate = ReturnType<typeof translator>;
