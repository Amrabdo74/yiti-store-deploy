import type { Locale } from "./config";

/**
 * Interface copy, keyed by the Arabic the store already shows.
 *
 * Arabic renders its own key, so the Arabic store is unchanged by construction;
 * English reads this table and falls back to the Arabic when a key is missing,
 * which keeps a half-translated screen honest instead of blank.
 */
const en: Record<string, string> = {
  "مفيش حساب؟": "No account yet?",
  "إنشاء حساب": "Create an account",
  "عندك حساب؟": "Already have an account?",
  "ادخل بنفس البريد وكلمة السر بتاعت حسابك في المتجر.": "Sign in with the email and password of your store account.",
  "حساب واحد بيتابع بيه طلباتك وعناوينك.": "One account that keeps your orders and addresses together.",
  "كل الماركات المسجّلة في المتجر.": "Every brand registered in the store.",
  "الماركات": "Brands",
  "مفيش ماركات": "No brands",
  "جدول الماركات فاضي في الداتابيز.": "The brands table is empty.",
  "الصفحات": "Pages",
  "الصفحة مش موجودة": "Page not found",
  "الرابط اللي فتحته مش موجود، أو المنتج/القسم اتشال من المتجر.": "This link does not exist, or the product or category was removed from the store.",
  "إتمام الطلب": "Checkout",
  "ضيف منتجات للسلة الأول، وبعدين تقدر تكمل الطلب.": "Add products to the cart first, then you can place the order.",
  "الاسم الكامل": "Full name",
  "رقم الهاتف": "Phone number",
  "البريد الإلكتروني (اختياري)": "Email (optional)",
  "المدينة": "City",
  "العنوان": "Address",
  "ملاحظات على الطلب (اختياري)": "Order notes (optional)",
  "بيتم إرسال الطلب…": "Sending the order…",
  "تأكيد الطلب": "Place the order",
  "تم تسجيل طلبك رقم": "Your order number is",
  "هنكلمك على رقم الهاتف لتأكيد التوصيل.": "We will call the phone number to confirm delivery.",
  "تفريغ السلة": "Empty the cart",
  "تعديل السلة": "Edit the cart",
  "حسابك": "Your account",
  "الحساب مش متاح": "Account unavailable",
  "الجلسة مش مربوطة بحساب مفعّل. سجّل الدخول تاني.": "This session is not linked to an active account. Sign in again.",
  "تسجيل الدخول": "Sign in",
  "عضو معانا من": "Member since",
  "خروج": "Sign out",
  "آخر الطلبات": "Latest orders",
  "كل الطلبات": "All orders",
  "مفيش طلبات لسه": "No orders yet",
  "أول ما تعمل طلب، هيظهر هنا مع حالته.": "Your first order will show up here with its status.",
  "السلة فاضية": "Your cart is empty",
  "مفيش منتجات في السلة لحد الآن.": "No products in the cart yet.",
  "تصفّح المنتجات": "Browse products",
  "قطعة": "items",
  "إزالة": "Remove",
  "ملخص الطلب": "Order summary",
  "الإجمالي الفرعي": "Subtotal",
  "الإجمالي": "Total",
  "متابعة الدفع": "Continue to checkout",
  "متابعة التصفح": "Continue shopping",
  "كود:": "Code:",
  "أراء العملاء عنا": "What our customers say",
  "هدفنا الوحيد هو توفير الراحه لعملائنا وتجاوز توقعاتهم وفيما يلي بعض تعليقات عملائنا اذا كان لديك ملاحظات اضافية لا تترد في الاتصال بنا":
    "Our only goal is to make shopping comfortable and beat expectations. Here is what some of our customers said; if you have more feedback, do not hesitate to contact us.",
  "منتجات مميزة": "Distinctive products",
  "منتجات رائعة": "Wonderful products",
  "تعامل راقي": "Polite service",
  "منتجات أصلية": "Genuine products",
  // Catalogue chrome
  "الرئيسية": "Home",
  "القسم": "Category",
  "قسم": "Category",
  "المنتج": "Product",
  "منتج": "products",
  "قسم غير موجود": "Category not found",
  "منتج غير موجود": "Product not found",
  "مفيش لغة مفعّلة": "No active language",
  "مفيش منتجات مطابقة": "No matching products",
  "مفيش منتجات في القسم ده": "No products in this category",
  "مفيش نتائج": "No results",
  "جرّب كلمة تانية.": "Try another word.",
  "كل منتجات المتجر، مع الفلترة بالسعر والتوفر والترتيب.":
    "Every published product in the store, filtered by price, availability and order.",
  "جرّب توسّع نطاق السعر أو تشيل فلتر التوفر.": "Widen the price range or drop the availability filter.",
  "مفيش منتجات مفعّلة مطابقة للفلاتر الحالية. جرّب تشيل الفلاتر أو تختار قسم تاني.":
    "No active products match these filters. Try removing them or picking another category.",
  "البحث": "Search",
  "اكتب كلمة البحث": "Type what you are looking for",
  "البحث بيدور في اسم المنتج ووصفه والكود و SKU.":
    "Search looks at the product name, its description, its code and its SKU.",
  "جرّب كلمة أقصر، أو ابحث بكود المنتج، أو تصفّح الأقسام.":
    "Try a shorter word, search by product code, or browse the categories.",
  "الفلاتر": "Filters",
  "السعر (ر.ع.)": "Price (OMR)",
  "من": "From",
  "إلى": "To",
  "المتوفر فقط": "In stock only",
  "أقل سعر": "Minimum price",
  "أعلى سعر": "Maximum price",
  "إزالة الفلاتر": "Clear filters",
  "تطبيق الفلاتر": "Apply filters",
  "ترتيب:": "Sort:",
  "اعرض:": "Show:",
  "السابق": "Previous",
  "التالي": "Next",
  "تصفح الصفحات": "Pages",
  "مسار التصفح": "Breadcrumb",
  "غير متوفر حاليًا": "Out of stock",
  "الأحدث": "Newest",
  "السعر: من الأقل للأعلى": "Price: low to high",
  "السعر: من الأعلى للأقل": "Price: high to low",
  "الأكثر مشاهدة": "Most viewed",
  "صفحة": "page",
  "أضف للسلة": "Add to cart",
  "غير متوفر": "Out of stock",
  "متوفر": "In stock",
  "تمت إضافة": "Added",
  "إلى السلة.": "to the cart.",
  "تقليل الكمية": "Decrease quantity",
  "زيادة الكمية": "Increase quantity",
  "تقييم": "reviews",
  "مفيش تقييمات لسه": "No reviews yet",
  "كود المنتج:": "Product code:",
  "خصم": "Off",
  "الخيارات المتاحة": "Available options",
  "مطلوب": "Required",
  "(خلص)": "(out of stock)",
  "خصومات الكمية": "Quantity discounts",
  "قطعة أو أكثر": "or more",
  "الأقسام:": "Categories:",
  "الوصف": "Description",
  "المواصفات": "Specifications",
  "التقييمات": "Reviews",
  "مفيش تقييمات معتمدة على المنتج ده لحد الآن.": "No approved reviews for this product yet.",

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
