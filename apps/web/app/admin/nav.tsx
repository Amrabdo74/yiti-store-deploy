"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin/orders", label: "الطلبات" },
  { href: "/admin/products", label: "المنتجات" },
  { href: "/admin/reviews", label: "التقييمات" },
  { href: "/admin/returns", label: "المرتجعات" },
];

/** The admin nav: one line, and the screen you are on is marked. */
export function AdminNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm">
      {ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "rounded-full bg-brand-50 px-3 py-1.5 font-medium text-brand-800"
                : "rounded-full px-3 py-1.5 text-ink-soft hover:bg-canvas hover:text-brand-800"
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
