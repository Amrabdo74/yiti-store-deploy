/**
 * The old admin's sidebar, link for link, in the order it shows them.
 *
 * The rule for this rebuild is replicate, not redesign, so this file is the
 * inventory itself: the labels are the old labels, the nesting is the old
 * nesting, and the order is the old order. `href` is the page in our dashboard
 * that answers the same link, or null when we have not built that screen yet -
 * null renders as a plain label, never as a link to a page that does not exist.
 */

export type OldNavItem = { label: string; href: string | null; children?: OldNavItem[] };

export const OLD_ADMIN_NAV: OldNavItem[] = [
  { label: "إشعارات الويب", href: "/admin" },
  {
    label: "Journal",
    href: null,
    children: [
      { label: "Variables", href: null },
      { label: "Styles", href: null },
      { label: "Skins", href: null },
      { label: "Header", href: null },
      { label: "Footer", href: null },
      { label: "Layouts", href: "/admin/layouts" },
      { label: "Modules", href: null },
      { label: "Product Extras", href: null },
      {
        label: "Blog",
        href: null,
        children: [
          { label: "Settings", href: null },
          { label: "Categories", href: null },
          { label: "Posts", href: null },
          { label: "Comments", href: null },
        ],
      },
      {
        label: "System",
        href: null,
        children: [
          { label: "Newsletter", href: "/admin/newsletter" },
          { label: "Form E-Mails", href: null },
          { label: "Import / Export", href: null },
          { label: "System", href: null },
        ],
      },
    ],
  },
  {
    label: "الأقسام والمنتجات",
    href: null,
    children: [
      { label: "الأقسام", href: "/admin/categories" },
      { label: "المنتجات", href: "/admin/products" },
      { label: "المدفوعات المتكررة", href: "/admin/recurring" },
      { label: "الفلاتر", href: "/admin/filters" },
      {
        label: "مواصفات المنتجات",
        href: null,
        children: [
          { label: "مواصفات المنتجات", href: "/admin/attributes" },
          { label: "أنواع المواصفات", href: "/admin/attribute-groups" },
          { label: "خيارات المنتجات", href: "/admin/product-options" },
          { label: "الشركات", href: "/admin/manufacturers" },
          { label: "ملفات التنزيل", href: "/admin/downloads" },
          { label: "التقييم", href: "/admin/reviews" },
          { label: "معلومات", href: "/admin/pages" },
        ],
      },
    ],
  },
  {
    label: "الاضافات",
    href: null,
    children: [
      { label: "شراء الاضافات", href: null },
      { label: "مثبت الموديولات", href: null },
      { label: "الاضافات", href: "/admin/extensions" },
      { label: "ادارة التعديلات", href: "/admin/modifications" },
      { label: "الاحداث", href: "/admin/events" },
    ],
  },
  {
    label: "WA Client",
    href: null,
    children: [
      { label: "إعدادات عامة", href: null },
      { label: "السلات المتروكة", href: "/admin/cart-history" },
      { label: "الرسائل المُرسلة", href: "/admin/waclient-history" },
      { label: "إرسال واتس آب", href: null },
    ],
  },
  {
    label: "تصميم",
    href: null,
    children: [
      { label: "صفحات", href: "/admin/layouts" },
      { label: "محرر القوالب", href: null },
      { label: "تحرير اللغات", href: "/admin/translation" },
      { label: "البنرات", href: "/admin/banners" },
      { label: "رابط السيو", href: "/admin/seo" },
    ],
  },
  {
    label: "المبيعات",
    href: null,
    children: [
      { label: "الطلبات", href: "/admin/orders" },
      { label: "طلبات المدفوعات المتكررة", href: "/admin/order-recurring" },
      { label: "إرجاع المنتجات", href: "/admin/returns" },
      {
        label: "قسائم الهدايا",
        href: null,
        children: [
          { label: "قسائم الهدايا", href: "/admin/vouchers" },
          { label: "قوالب القسائم", href: null },
        ],
      },
    ],
  },
  {
    label: "العملاء",
    href: null,
    children: [
      { label: "العملاء", href: "/admin/customers" },
      { label: "مجموعة العملاء", href: "/admin/customer-groups" },
      { label: "الموافقة للعملاء", href: "/admin/customer-approvals" },
      { label: "خانات العملاء", href: null },
    ],
  },
  {
    label: "التسويق",
    href: null,
    children: [
      { label: "التسويق", href: null },
      { label: "قسائم التخفيض", href: "/admin/coupons" },
      { label: "إرسال واتس آب", href: null },
      { label: "Google Shopping", href: null, children: [{ label: "يتي | Yiti", href: null }] },
    ],
  },
  {
    label: "الإعدادات",
    href: null,
    children: [
      { label: "الاعدادات", href: "/admin/settings" },
      {
        label: "المدراء",
        href: null,
        children: [
          { label: "المدراء", href: "/admin/users" },
          { label: "مجموعات المدراء", href: "/admin/user-groups" },
          { label: "واجهة برمجة - API", href: "/admin/api-users" },
        ],
      },
      {
        label: "الأوضاع",
        href: null,
        children: [
          { label: "عنوان متجرنا", href: "/admin/settings" },
          { label: "اللغات", href: "/admin/languages" },
          { label: "العملات", href: "/admin/languages" },
          { label: "حالة التوفر", href: "/admin/stock-statuses" },
          { label: "حالة الطلبات", href: "/admin/order-statuses" },
          {
            label: "إرجاع المنتجات",
            href: null,
            children: [
              { label: "حالة الإرجاع", href: "/admin/returns" },
              { label: "تحرير الإرجاع", href: null },
              { label: "أسباب الإرجاع", href: null },
            ],
          },
          { label: "الدول", href: "/admin/languages" },
          { label: "المناطق", href: null },
          { label: "المناطق الجغرافية", href: null },
          {
            label: "الضرائب",
            href: null,
            children: [
              { label: "فئات الضريبة", href: "/admin/taxes" },
              { label: "أسعار الضريبة", href: "/admin/taxes" },
              { label: "نوع الطول", href: "/admin/units" },
              { label: "نوع الوزن", href: "/admin/units" },
            ],
          },
        ],
      },
      {
        label: "الأدوات",
        href: null,
        children: [
          { label: "نسخة احتياطية/استعادة", href: null },
          { label: "ملفات التنزيل", href: "/admin/downloads" },
          { label: "تقرير الاخطاء", href: null },
        ],
      },
    ],
  },
  {
    label: "التجار المتعددين",
    href: null,
    children: [
      { label: "إعدادات", href: "/admin/settings" },
      { label: "البائعين", href: "/admin/vendors" },
      { label: "المتاجر", href: "/admin/vendors" },
      { label: "الحقول المخصصة للبائع", href: null },
      { label: "منتجات البائعين", href: "/admin/seller-products" },
      { label: "طلبات البائعين", href: "/admin/seller-orders" },
      { label: "فواتير العمولات", href: null },
      { label: "العمولات", href: null },
      { label: "تقيمات البائعين", href: "/admin/seller-reviews" },
      { label: "استفسارات العملاء", href: null },
      { label: "رسائل البائع", href: "/admin/seller-enquiries" },
      { label: "منطقة البائع", href: null },
      {
        label: "مدونة البائع",
        href: null,
        children: [
          { label: "مدونة", href: null },
          { label: "تعليقات", href: null },
          { label: "العمولات حسب الفئة", href: null },
          { label: "اسعار الشحن", href: null },
          { label: "تحميل المنتج بالجملة", href: null },
          { label: "خطة الاشتراك", href: null },
          { label: "في انتظار فاتورة الاشتراك", href: null },
          { label: "اشتراكات البائع", href: "/admin/seller-subscriptions" },
          { label: "حالة الفاتورة لخطة الاشتراك", href: null },
          { label: "نماذج رسائل البريد", href: null },
          { label: "ترقية قاعدة البيانات", href: null },
        ],
      },
    ],
  },
  {
    label: "التقارير",
    href: null,
    children: [
      { label: "التقارير", href: "/admin/reports" },
      { label: "المتواجدون الآن", href: "/admin/reports" },
      { label: "إحصائيات", href: "/admin/reports" },
      { label: "إشعارات الويب", href: null },
    ],
  },
];
