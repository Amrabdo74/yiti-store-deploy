"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "./logout";

type Item = { href: string; label: string; icon: keyof typeof ICONS };

const ICONS = {
  orders: "M8 4h8a1 1 0 0 1 1 1v15l-5-2-5 2V5a1 1 0 0 1 1-1Zm2 4h4M10 12h4",
  products: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4",
  reviews: "m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4L4.2 9.7l5.4-.8L12 4Z",
  returns: "M4 10h9a5 5 0 0 1 0 10H8M4 10l4-4M4 10l4 4",
  customers: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.2-1.7l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2.9-1.7L14.2 2h-4l-.4 2.7a8 8 0 0 0-2.9 1.7l-2.3-1-2 3.4 2 1.5a8 8 0 0 0 0 3.4l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 2.9 1.7l.4 2.7h4l.4-2.7a8 8 0 0 0 2.9-1.7l2.3 1 2-3.4-2-1.5c.13-.55.2-1.12.2-1.7Z",
} as const;

const ITEMS: Item[] = [
  { href: "/admin", label: "نظرة عامة", icon: "orders" },
  { href: "/admin/orders", label: "الطلبات", icon: "orders" },
  { href: "/admin/products", label: "المنتجات", icon: "products" },
  { href: "/admin/categories", label: "الأقسام", icon: "products" },
  { href: "/admin/manufacturers", label: "الماركات", icon: "products" },
  { href: "/admin/filters", label: "الفلاتر", icon: "products" },
  { href: "/admin/attributes", label: "الخصائص", icon: "products" },
  { href: "/admin/options", label: "خيارات المنتج", icon: "products" },
  { href: "/admin/coupons", label: "الكوبونات", icon: "products" },
  { href: "/admin/vouchers", label: "كروت الهدايا", icon: "products" },
  { href: "/admin/pages", label: "الصفحات", icon: "settings" },
  { href: "/admin/newsletter", label: "النشرة البريدية", icon: "reviews" },
  { href: "/admin/banners", label: "البانرات", icon: "settings" },
  { href: "/admin/seo-urls", label: "روابط SEO", icon: "settings" },
  { href: "/admin/downloads", label: "ملفات التحميل", icon: "settings" },
  { href: "/admin/layouts", label: "الليّاوتس", icon: "settings" },
  { href: "/admin/reviews", label: "التقييمات", icon: "reviews" },
  { href: "/admin/returns", label: "المرتجعات", icon: "returns" },
  { href: "/admin/order-statuses", label: "حالات الطلب", icon: "orders" },
  { href: "/admin/customers", label: "العملاء", icon: "customers" },
  { href: "/admin/customer-groups", label: "مجموعات العملاء", icon: "customers" },
  { href: "/admin/approvals", label: "موافقات العملاء", icon: "customers" },
  { href: "/admin/group-permissions", label: "صلاحيات المجموعات", icon: "customers" },
  { href: "/admin/rewards", label: "نقاط المكافآت", icon: "reviews" },
  { href: "/admin/messages", label: "الرسائل", icon: "reviews" },
  { href: "/admin/reports", label: "التقارير", icon: "orders" },
  { href: "/admin/vendors", label: "البائعون", icon: "products" },
  { href: "/admin/users", label: "المستخدمون", icon: "customers" },
  { href: "/admin/stock-units", label: "المخزون والوحدات", icon: "products" },
  { href: "/admin/taxes", label: "الضرائب", icon: "settings" },
  { href: "/admin/store-settings", label: "اللغات والعملات", icon: "settings" },
  { href: "/admin/settings", label: "الإعدادات", icon: "settings" },
];

function Glyph({ name, className = "size-5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`${className} shrink-0`}>
      <path d={ICONS[name]} />
    </svg>
  );
}

/**
 * The admin's navigation: a bar with the sections on a wide screen, and on a
 * phone a menu button that slides the same sections in from the right.
 */
export function AdminNav() {
  const pathname = usePathname() ?? "";
  const bare = pathname.startsWith("/admin/login") || pathname.startsWith("/admin/setup");
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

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

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2.5">
          {bare ? null : (
            <button
              type="button"
              data-menu
              onClick={() => setOpen(true)}
              aria-label="القائمة"
              aria-expanded={open}
              className="-ms-1 flex size-9 items-center justify-center rounded-[var(--radius-control)] text-ink-soft hover:bg-canvas md:hidden"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="size-5">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          )}

          <Link href="/admin/orders" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/yiti-logo.png" alt="يتي" className="h-8 w-auto max-w-[3rem] object-contain" />
            <span className="hidden text-sm font-semibold text-brand-800 sm:block">لوحة تحكم يتي</span>
          </Link>

          {bare ? null : (
            <>
              <nav className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto md:flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {ITEMS.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        active
                          ? "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-800"
                          : "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-canvas hover:text-brand-800"
                      }
                    >
                      <Glyph name={item.icon} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>

              <form action={logout} className="ms-auto">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-2.5 py-1.5 text-xs text-ink-soft hover:border-danger-100 hover:bg-danger-100 hover:text-danger-700"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4">
                    <path d="M15 12H4m0 0 3.5-3.5M4 12l3.5 3.5M10 5h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8" />
                  </svg>
                  خروج
                </button>
              </form>
            </>
          )}
        </div>
      </header>

      {bare ? null : (
        <>
          <div
            onClick={() => setOpen(false)}
            aria-hidden
            className={`fixed inset-0 z-40 bg-ink/40 transition-opacity md:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="أقسام اللوحة"
            className={`fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85%] flex-col border-e border-line bg-surface shadow-xl transition-transform duration-200 md:hidden ${
              open ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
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

            <nav className="flex-1 overflow-y-auto p-2">
              <ul className="grid gap-1">
                {ITEMS.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={
                          active
                            ? "flex items-center gap-2.5 rounded-[var(--radius-control)] bg-brand-50 px-3 py-2.5 text-sm font-medium text-brand-800"
                            : "flex items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2.5 text-sm text-ink-soft hover:bg-canvas"
                        }
                      >
                        <Glyph name={item.icon} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="border-t border-line p-3">
              <form action={logout}>
                <button type="submit" className="w-full rounded-[var(--radius-control)] border border-line px-3 py-2 text-sm text-danger-700 hover:bg-danger-100">
                  خروج
                </button>
              </form>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
