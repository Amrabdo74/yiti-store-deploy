"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "./logout";

type Item = { href: string; label: string; icon: keyof typeof ICONS };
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
      { href: "/admin/orders", label: "الطلبات", icon: "orders" },
      { href: "/admin/returns", label: "المرتجعات", icon: "returns" },
      { href: "/admin/vouchers", label: "كروت الهدايا", icon: "orders" },
      { href: "/admin/coupons", label: "الكوبونات", icon: "orders" },
    ],
  },
  {
    title: "الكتالوج",
    items: [
      { href: "/admin/products", label: "المنتجات", icon: "products" },
      { href: "/admin/categories", label: "الأقسام", icon: "products" },
      { href: "/admin/manufacturers", label: "الماركات", icon: "products" },
      { href: "/admin/filters", label: "الفلاتر", icon: "products" },
      { href: "/admin/attributes", label: "الخصائص", icon: "products" },
      { href: "/admin/options", label: "خيارات المنتج", icon: "products" },
      { href: "/admin/stock-units", label: "المخزون والوحدات", icon: "products" },
    ],
  },
  {
    title: "العملاء",
    items: [
      { href: "/admin/customers", label: "العملاء", icon: "customers" },
      { href: "/admin/customer-groups", label: "مجموعات العملاء", icon: "customers" },
      { href: "/admin/group-permissions", label: "طرق الدفع والشحن للمجموعات", icon: "customers" },
      { href: "/admin/user-groups", label: "مجموعات المدراء", icon: "users" },
      { href: "/admin/approvals", label: "موافقات العملاء", icon: "customers" },
      { href: "/admin/rewards", label: "نقاط المكافآت", icon: "reviews" },
      { href: "/admin/messages", label: "الرسائل", icon: "reviews" },
    ],
  },
  {
    title: "المحتوى",
    items: [
      { href: "/admin/pages", label: "الصفحات", icon: "content" },
      { href: "/admin/banners", label: "البانرات", icon: "content" },
      { href: "/admin/layouts", label: "الليّاوتس", icon: "content" },
      { href: "/admin/seo-urls", label: "روابط SEO", icon: "content" },
      { href: "/admin/downloads", label: "ملفات التحميل", icon: "content" },
      { href: "/admin/newsletter", label: "النشرة البريدية", icon: "content" },
      { href: "/admin/reviews", label: "التقييمات", icon: "reviews" },
    ],
  },
  {
    title: "المتجر",
    items: [
      { href: "/admin/vendors", label: "البائعون", icon: "products" },
      { href: "/admin/reports", label: "التقارير", icon: "orders" },
      { href: "/admin/taxes", label: "الضرائب", icon: "settings" },
      { href: "/admin/order-statuses", label: "حالات الطلب", icon: "settings" },
      { href: "/admin/store-settings", label: "اللغات والعملات", icon: "settings" },
      { href: "/admin/settings", label: "الإعدادات", icon: "settings" },
      { href: "/admin/mail", label: "البريد الإلكتروني", icon: "settings" },
      { href: "/admin/users", label: "المستخدمون", icon: "users" },
      { href: "/admin/api-users", label: "مستخدمو API", icon: "users" },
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
export function AdminNav() {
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

  const sections = (
    <nav className="flex-1 overflow-y-auto overscroll-contain px-2 py-3">
      {GROUPS.map((group) => (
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
