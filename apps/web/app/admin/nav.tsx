"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "./logout";

type Item = { href: string; label: string; icon: keyof typeof ICONS };

const ICONS = {
  orders: "M8 4h8a1 1 0 0 1 1 1v15l-5-2-5 2V5a1 1 0 0 1 1-1Zm2 4h4M10 12h4",
  products: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4",
  reviews: "m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4L4.2 9.7l5.4-.8L12 4Z",
  returns: "M4 10h9a5 5 0 0 1 0 10H8M4 10l4-4M4 10l4 4",
} as const;

const ITEMS: Item[] = [
  { href: "/admin/orders", label: "الطلبات", icon: "orders" },
  { href: "/admin/products", label: "المنتجات", icon: "products" },
  { href: "/admin/reviews", label: "التقييمات", icon: "reviews" },
  { href: "/admin/returns", label: "المرتجعات", icon: "returns" },
];

function Glyph({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-5 shrink-0">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The admin's top bar: logo, sections, and the signed-in admin. */
export function AdminNav({ username }: { username: string }) {
  const pathname = usePathname() ?? "";
  const bare = pathname.startsWith("/admin/login") || pathname.startsWith("/admin/setup");

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2">
          <Link href="/admin/orders" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/yiti-logo.png" alt="يتي" className="size-9 rounded-full object-contain" />
            <span className="hidden text-sm font-semibold text-brand-800 sm:block">لوحة تحكم يتي</span>
          </Link>

          {bare ? null : (
            <>
              <nav className="hidden flex-1 items-center gap-1 md:flex">
                {ITEMS.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        active
                          ? "flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-800"
                          : "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-canvas hover:text-brand-800"
                      }
                    >
                      <Glyph name={item.icon} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>

              <div className="ms-auto flex items-center gap-2">
                {username ? (
                  <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-ink-soft sm:flex">
                    <span className="size-1.5 rounded-full bg-brand-500" aria-hidden />
                    {username}
                  </span>
                ) : null}
                <form action={logout}>
                  <button type="submit" className="rounded-[var(--radius-control)] px-2 py-1.5 text-xs text-muted hover:bg-canvas hover:text-danger-700">
                    خروج
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </header>

      {bare ? null : (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-4">
            {ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "flex flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-medium text-brand-800"
                        : "flex flex-col items-center gap-0.5 px-1 py-2 text-[11px] text-muted"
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
      )}
    </>
  );
}
