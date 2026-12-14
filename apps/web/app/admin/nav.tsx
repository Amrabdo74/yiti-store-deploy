"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "./logout";

type Item = { href: string; label: string; icon: keyof typeof ICONS; route?: string | null };
type Group = { title: string; items: Item[] };

const ICONS = {
  home: "M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9Z",
  orders: "M8 4h8a1 1 0 0 1 1 1v15l-5-2-5 2V5a1 1 0 0 1 1-1Zm2 4h4M10 12h4",
  products: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4",
  reviews: "m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4L4.2 9.7l5.4-.8L12 4Z",
  returns: "M4 10h9a5 5 0 0 1 0 10H8M4 10l4-4M4 10l4 4",
  customers: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0",
  content: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm3 4h8M8 12h8M8 16h5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.2-1.7l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2.9-1.7L14.2 2h-4l-.4 2.7a8 8 0 0 0-2.9 1.7l-2.3-1-2 3.4 2 1.5a8 8 0 0 0 0 3.4l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 2.9 1.7l.4 2.7h4l.4-2.7a8 8 0 0 0 2.9-1.7l2.3 1 2-3.4-2-1.5c.13-.55.2-1.12.2-1.7Z",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0M17 8h4M19 6v4",
} as const;

/**
 * The dashboard's sections, grouped the way the old admin groups them.
 *
 * One rail down the side, always in the same order, so a screen is found in the
 * same place every time. It folds to icons on a wide screen and becomes a drawer
 * on a phone.
 */
const GROUPS: Group[] = [
  {
    title: "نظرة عامة",
    items: [{ href: "/admin", label: "نظرة عامة", icon: "home" }],
  },
  {
    title: "البيع",
    items: [
      { href: "/admin/orders", route: "sale/order", label: "الطلبات", icon: "orders" },
      { href: "/admin/returns", route: "sale/return", label: "المرتجعات", icon: "returns" },
      { href: "/admin/vouchers", route: "sale/voucher", label: "كروت الهدايا", icon: "orders" },
      { href: "/admin/coupons", route: "marketing/coupon", label: "الكوبونات", icon: "orders" },
    ],
  },
  {
    title: "الكتالوج",
    items: [
      { href: "/admin/products", route: "catalog/product", label: "المنتجات", icon: "products" },
      { href: "/admin/categories", route: "catalog/category", label: "الأقسام", icon: "products" },
      { href: "/admin/manufacturers", route: "catalog/manufacturer", label: "الماركات", icon: "products" },
      { href: "/admin/filters", route: "catalog/filter", label: "الفلاتر", icon: "products" },
      { href: "/admin/attributes", route: "catalog/attribute", label: "الخصائص", icon: "products" },
      { href: "/admin/options", route: "catalog/option", label: "خيارات المنتج", icon: "products" },
      { href: "/admin/stock-units", route: "localisation/stock_status", label: "المخزون والوحدات", icon: "products" },
    ],
  },
  {
    title: "العملاء",
    items: [
      { href: "/admin/customers", route: "customer/customer", label: "العملاء", icon: "customers" },
      { href: "/admin/customer-groups", route: "customer/customer_group", label: "مجموعات العملاء", icon: "customers" },
      { href: "/admin/group-permissions", route: "extension/extension/payment", label: "طرق الدفع والشحن للمجموعات", icon: "customers" },
      { href: "/admin/user-groups", route: "user/user_permission", label: "مجموعات المدراء", icon: "users" },
      { href: "/admin/approvals", route: "customer/customer_approval", label: "موافقات العملاء", icon: "customers" },
      { href: "/admin/rewards", route: "customer/customer", label: "نقاط المكافآت", icon: "reviews" },
      { href: "/admin/messages", route: "marketing/contact", label: "الرسائل", icon: "reviews" },
    ],
  },
  {
    title: "المحتوى",
    items: [
      { href: "/admin/pages", route: "catalog/information", label: "الصفحات", icon: "content" },
      { href: "/admin/banners", route: "design/banner", label: "البانرات", icon: "content" },
      { href: "/admin/layouts", route: "design/layout", label: "الليّاوتس", icon: "content" },
      { href: "/admin/seo-urls", route: "design/seo_url", label: "روابط SEO", icon: "content" },
      { href: "/admin/downloads", route: "catalog/download", label: "ملفات التحميل", icon: "content" },
      { href: "/admin/newsletter", route: "marketing/marketing", label: "النشرة البريدية", icon: "content" },
      { href: "/admin/reviews", route: "catalog/review", label: "التقييمات", icon: "reviews" },
      { href: "/admin/blog", route: "journal3/blog_post", label: "المدونة", icon: "reviews" },
    ],
  },
  {
    title: "المتجر",
    items: [
      { href: "/admin/sellers", route: "extension/purpletree_multivendor/vendor", label: "البائعون", icon: "products" },
      { href: "/admin/vendors", route: "extension/purpletree_multivendor/vendor", label: "المتاجر", icon: "products" },
      { href: "/admin/commissions", route: "extension/purpletree_multivendor/vendor", label: "العمولات", icon: "settings" },
      { href: "/admin/commission-invoices", route: "extension/purpletree_multivendor/vendor", label: "فواتير العمولات", icon: "settings" },
      { href: "/admin/category-commissions", route: "extension/purpletree_multivendor/vendor", label: "عمولة الأقسام", icon: "settings" },
      { href: "/admin/plans", route: "extension/purpletree_multivendor/vendor", label: "خطط الاشتراك", icon: "settings" },
      { href: "/admin/plan-invoice-statuses", route: "extension/purpletree_multivendor/vendor", label: "حالات فواتير الخطط", icon: "settings" },
      { href: "/admin/pending-plan-invoices", route: "extension/purpletree_multivendor/vendor", label: "الفواتير المعلقة", icon: "settings" },
      { href: "/admin/seller-areas", route: "extension/purpletree_multivendor/vendor", label: "مناطق البائع", icon: "settings" },
      { href: "/admin/seller-contacts", route: "extension/purpletree_multivendor/vendor", label: "رسائل العملاء", icon: "settings" },
      { href: "/admin/vendor-custom-fields", route: "extension/purpletree_multivendor/vendor", label: "الحقول المخصصة للبائع", icon: "settings" },
      { href: "/admin/vendor-emails", route: "extension/purpletree_multivendor/vendor", label: "بريد البائع", icon: "settings" },
      { href: "/admin/vendor-zones", route: "extension/purpletree_multivendor/vendor", label: "مناطق البائع (الإدارة)", icon: "settings" },
      { href: "/admin/online", route: "report/online", label: "المتواجدون الآن", icon: "orders" },
      { href: "/admin/statistics", route: "report/statistics", label: "إحصائيات", icon: "orders" },
      { href: "/admin/bulk-upload", route: "extension/purpletree_multivendor/bulkproductupload", label: "تحميل المنتجات بالجملة", icon: "orders" },
      { href: "/admin/waclient-settings", route: "extension/module/waclient", label: "إعدادات WA Client", icon: "orders" },
      { href: "/admin/backup", route: "tool/backup", label: "نسخة احتياطية / استعادة", icon: "orders" },
      { href: "/admin/db-update", route: "tool/upgrade", label: "تحديث قاعدة البيانات", icon: "orders" },
      { href: "/admin/theme-editor", route: "design/theme", label: "محرر القوالب", icon: "orders" },
      { href: "/admin/installer", route: "extension/installer", label: "مثبت الموديولات", icon: "orders" },
      { href: "/admin/marketplace", route: "marketplace/extension", label: "شراء الإضافات", icon: "orders" },
      { href: "/admin/google-ads", route: "extension/advertise/google_ads", label: "إعلانات جوجل", icon: "orders" },
      { href: "/admin/waclient-send", route: "extension/module/waclient/contact", label: "إرسال رسالة واتساب", icon: "orders" },
      { href: "/admin/reports", route: "extension/report/sale_order", label: "التقارير", icon: "orders" },
      { href: "/admin/tax-classes", route: "localisation/tax_class", label: "نوع الضريبة", icon: "settings" },
      { href: "/admin/tax-rates", route: "localisation/tax_rate", label: "سعر الضريبة", icon: "settings" },
      { href: "/admin/order-statuses", route: "localisation/order_status", label: "حالات الطلب", icon: "settings" },
      { href: "/admin/return-reasons", route: "localisation/return_reason", label: "أسباب الإرجاع", icon: "settings" },
      { href: "/admin/return-actions", route: "localisation/return_action", label: "تحرير إرجاع المنتج", icon: "settings" },
      { href: "/admin/return-statuses", route: "localisation/return_status", label: "أسباب الإرجاع (حالات المرتجع)", icon: "settings" },
      { href: "/admin/countries", route: "localisation/country", label: "الدول", icon: "settings" },
      { href: "/admin/zones", route: "localisation/zone", label: "المناطق", icon: "settings" },
      { href: "/admin/geo-zones", route: "localisation/geo_zone", label: "المناطق الجغرافية", icon: "settings" },
      { href: "/admin/languages", route: "localisation/language", label: "اللغات", icon: "settings" },
      { href: "/admin/locations", route: "localisation/location", label: "عنوان متجرنا", icon: "settings" },
      { href: "/admin/voucher-themes", route: "sale/voucher_theme", label: "قالب القسيمة", icon: "settings" },
      { href: "/admin/marketing", route: "marketing/marketing", label: "تتبع نظام التسويق", icon: "settings" },
      { href: "/admin/custom-fields", route: "customer/custom_field", label: "حقول مخصصة", icon: "settings" },
      { href: "/admin/currencies", route: "localisation/currency", label: "العملات", icon: "settings" },
      { href: "/admin/store-settings", route: "localisation/language", label: "اللغات والعملات", icon: "settings" },
      { href: "/admin/settings", route: "setting/setting", label: "الإعدادات", icon: "settings" },
      { href: "/admin/mail", route: "setting/setting", label: "البريد الإلكتروني", icon: "settings" },
      { href: "/admin/users", route: "user/user", label: "المستخدمون", icon: "users" },
      { href: "/admin/api-users", route: "user/api", label: "مستخدمو API", icon: "users" },
    ],
  },
];

function Glyph({ name, className = "size-[18px]" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`${className} shrink-0`}>
      <path d={ICONS[name]} />
    </svg>
  );
}

/**
 * The rail.
 *
 * Wide screens keep it beside the content and can fold it to icons; the choice is
 * remembered. A phone opens the same groups in a drawer, because a rail would eat
 * the width a table needs.
 */
export function AdminNav({ allowed }: { allowed?: string[] | null }) {
  const pathname = usePathname() ?? "";
  const bare = pathname.startsWith("/admin/login") || pathname.startsWith("/admin/setup");
  const [open, setOpen] = useState(false);
  const [folded, setFolded] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const stored = window.localStorage.getItem("yiti-admin-rail");
    if (stored === "folded") setFolded(true);
  }, []);

  const toggleFold = () => {
    setFolded((value) => {
      window.localStorage.setItem("yiti-admin-rail", value ? "open" : "folded");
      return !value;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  if (bare) return null;

  // A group limited to some routes only sees those screens, which is what the old
  // admin does. `null` is the store's administrator group: it sees everything.
  const visible = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => allowed == null || item.route == null || allowed.includes(item.route)),
  })).filter((group) => group.items.length > 0);

  const sections = (
    <nav className="flex-1 overflow-y-auto overscroll-contain px-2 py-3">
      {visible.map((group) => (
        <div key={group.title} className="mb-3 last:mb-0">
          <p className={`px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted ${folded ? "md:sr-only" : ""}`}>
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={item.label}
                    className={`flex items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-[13px] transition-colors ${
                      active
                        ? "bg-brand-50 font-semibold text-brand-800"
                        : "text-ink-soft hover:bg-canvas hover:text-ink"
                    } ${folded ? "md:justify-center" : ""}`}
                  >
                    <Glyph name={item.icon} />
                    <span className={`truncate ${folded ? "md:hidden" : ""}`}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* The rail, wide screens only. */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-e border-line bg-surface transition-[width] duration-150 md:flex ${
          folded ? "w-[68px]" : "w-[248px]"
        }`}
      >
        <div className="flex items-center gap-2 border-b border-line px-3 py-3">
          <Link href="/admin" className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/yiti-logo.png" alt="يتي" className="h-8 w-auto max-w-[2.5rem] object-contain" />
            <span className={`truncate text-sm font-semibold text-brand-800 ${folded ? "md:hidden" : ""}`}>لوحة تحكم يتي</span>
          </Link>
        </div>
        {sections}
        <div className="border-t border-line p-2">
          <button
            type="button"
            onClick={toggleFold}
            aria-label={folded ? "توسيع القائمة" : "تصغير القائمة"}
            className="flex w-full items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-xs text-ink-soft hover:bg-canvas"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden className="size-[18px] shrink-0">
              <path d={folded ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} />
            </svg>
            <span className={folded ? "md:hidden" : ""}>تصغير</span>
          </button>
          <form action={logout}>
            <button
              type="submit"
              className={`mt-1 flex w-full items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-xs text-ink-soft hover:bg-danger-100 hover:text-danger-700 ${
                folded ? "md:justify-center" : ""
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-[18px] shrink-0">
                <path d="M15 12H4m0 0 3.5-3.5M4 12l3.5 3.5M10 5h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8" />
              </svg>
              <span className={folded ? "md:hidden" : ""}>خروج</span>
            </button>
          </form>
        </div>
      </aside>

      {/* The phone bar: the same drawer, opened from here. */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-surface px-3 py-2 md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="أقسام اللوحة"
          className="flex size-9 items-center justify-center rounded-[var(--radius-control)] text-ink-soft hover:bg-canvas"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden className="size-5">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <Link href="/admin" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/yiti-logo.png" alt="يتي" className="h-7 w-auto max-w-[2rem] object-contain" />
          <span className="text-sm font-semibold text-brand-800">لوحة تحكم يتي</span>
        </Link>
      </header>

      {open ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button type="button" aria-label="إغلاق" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/40" />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="أقسام اللوحة"
            className="absolute inset-y-0 end-0 flex w-[82%] max-w-xs flex-col border-s border-line bg-surface shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
              <span className="text-sm font-semibold text-brand-800">لوحة تحكم يتي</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className="flex size-8 items-center justify-center rounded-[var(--radius-control)] text-ink-soft hover:bg-canvas"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="size-4">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {sections}
            <div className="border-t border-line p-2">
              <form action={logout}>
                <button type="submit" className="flex w-full items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-xs text-ink-soft hover:bg-danger-100 hover:text-danger-700">
                  خروج
                </button>
              </form>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
