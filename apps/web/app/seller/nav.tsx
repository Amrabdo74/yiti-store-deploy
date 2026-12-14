import Link from "next/link";
import { redirect } from "next/navigation";
import { endVendorSession } from "@/lib/vendor-session";

/**
 * The seller panel's rail, link for link with the old seller area.
 *
 * The old panel is a dark rail down the right side with the seller's own menu:
 * the dashboard, a summary, the shop's information, then the sales and catalog
 * groups, then the shop's mail, reviews, blog and subscription. The labels and
 * their order are the old ones; an item we have not built yet is a plain label
 * rather than a link to a page that does not exist.
 */
type Item = { label: string; href: string | null; icon: Icon };
type Group = { label: string; items: Item[] };

type Icon =
  | "dashboard"
  | "summary"
  | "store"
  | "sales"
  | "catalog"
  | "shipping"
  | "bulk"
  | "enquiries"
  | "messages"
  | "reviews"
  | "blog"
  | "comments"
  | "plan"
  | "invoice"
  | "remove";

const ICONS: Record<Icon, string> = {
  dashboard: "M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9Z",
  summary: "M4 6h16M4 12h16M4 18h10",
  store: "M4 9h16l-1 11H5L4 9Zm3 0V6a5 5 0 0 1 10 0v3",
  sales: "M8 4h8a1 1 0 0 1 1 1v15l-5-2-5 2V5a1 1 0 0 1 1-1Z",
  catalog: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4",
  shipping: "M3 7h11v10H3V7Zm11 4h4l3 3v3h-7v-6Z",
  bulk: "M12 3v10m0 0-4-4m4 4 4-4M4 17v3h16v-3",
  enquiries: "M4 5h16v11H9l-5 4V5Z",
  messages: "M4 6h16v10H9l-5 4V6Z",
  reviews: "m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4L4.2 9.7l5.4-.8L12 4Z",
  blog: "M5 4h14v16H5V4Zm3 4h8M8 12h8M8 16h5",
  comments: "M5 5h14v9H10l-5 4V5Z",
  plan: "M4 6h16v12H4V6Zm0 4h16",
  invoice: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Z",
  remove: "M6 7h12M9 7V4h6v3m-8 0 1 13h8l1-13",
};

const GROUPS: Group[] = [
  {
    label: "",
    items: [
      { label: "لوحة التحكم", href: "/seller", icon: "dashboard" },
      { label: "ملخص", href: "/seller/summary", icon: "summary" },
      { label: "معلومات المتجر", href: null, icon: "store" },
    ],
  },
  {
    label: "مبيعات",
    items: [
      { label: "طلبات المبيعات", href: "/seller/orders", icon: "sales" },
      { label: "المدفوعات", href: "/seller/payments", icon: "invoice" },
      { label: "العمولات", href: "/seller/commissions", icon: "summary" },
      { label: "فواتير العمولات", href: "/seller/commission-invoices", icon: "invoice" },
      { label: "منتجات مرجعة", href: "/seller/returns", icon: "sales" },
      { label: "كوبونات البائع", href: "/seller/coupons", icon: "summary" },
    ],
  },
  {
    label: "فهرس",
    items: [
      { label: "إدارة المنتجات", href: "/seller/products", icon: "catalog" },
      { label: "صفات المنتج", href: "/seller/attributes", icon: "catalog" },
      { label: "أنواع مواصفات", href: "/seller/attribute-groups", icon: "catalog" },
      { label: "خيارات المنتج", href: "/seller/options", icon: "catalog" },
      { label: "إدارة التنزيلات", href: "/seller/downloads", icon: "catalog" },
    ],
  },
  {
    label: "",
    items: [
      { label: "اسعار الشحن", href: "/seller/shipping", icon: "shipping" },
      { label: "تحميل المنتج بالجملة", href: "/seller/bulk", icon: "bulk" },
      { label: "استفسارات العملاء", href: "/seller/enquiries", icon: "enquiries" },
      { label: "رسائل الإدارة", href: "/seller/messages", icon: "messages" },
      { label: "التقييمات", href: "/seller/reviews", icon: "reviews" },
      { label: "المدونة", href: "/seller/blog", icon: "blog" },
      { label: "تعليقات المدونة", href: "/seller/blog-comments", icon: "comments" },
      { label: "خطة الاشتراك", href: "/seller/subscription", icon: "plan" },
      { label: "فاتورة الاشتراك", href: "/seller/subscription-invoices", icon: "invoice" },
      { label: "الاشتراكات", href: "/seller/subscriptions", icon: "invoice" },
      { label: "قم بإزالة البائع", href: "/seller/remove", icon: "remove" },
    ],
  },
];

function Glyph({ name }: { name: Icon }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-[17px] shrink-0 opacity-80">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The seller's own top bar: the shop's logo, the language switch and the way out. */
export function SellerNav({ signedIn, storeName }: { signedIn: boolean; storeName?: string }) {
  async function signOut() {
    "use server";
    await endVendorSession();
    redirect("/seller/login");
  }

  return (
    <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5">
      <div className="flex items-center gap-3">
        {signedIn ? (
          <Link href="/seller/profile" className="text-xs text-ink-soft hover:text-ink">
            معلومات حسابي
          </Link>
        ) : null}
        {signedIn ? (
          <form action={signOut}>
            <button type="submit" className="text-xs text-ink-soft hover:text-danger-700">
              تسجيل الخروج
            </button>
          </form>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden text-xs text-muted sm:inline">{storeName ?? "متجر البائع"}</span>
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-50 text-brand-800">
          <Glyph name="store" />
        </span>
        <Link href="/seller" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/yiti-logo.png" alt="يتي" className="h-8 w-auto max-w-[3rem] object-contain" />
        </Link>
      </div>
    </header>
  );
}

/** The dark rail, in the old panel's order and with its labels. */
export function SellerRail() {
  return (
    <aside className="w-full shrink-0 bg-[#0f2f3f] text-white/85 md:w-64">
      <p className="bg-[#0b2431] px-4 py-3 text-sm font-semibold text-white">لوحة تحكم البائع</p>
      <nav className="py-1">
        {GROUPS.map((group, index) => (
          <div key={`${group.label}-${index}`}>
            {group.label ? (
              <p className="mt-2 flex items-center justify-between px-4 py-1.5 text-[13px] text-white/60">
                <span>{group.label}</span>
                <span aria-hidden className="text-white/30">‹</span>
              </p>
            ) : null}
            <ul>
              {group.items.map((item) => (
                <li key={item.label}>
                  {item.href ? (
                    <Link href={item.href} className="flex items-center gap-2.5 px-4 py-2 text-[13px] transition-colors hover:bg-white/10 hover:text-white">
                      <Glyph name={item.icon} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  ) : (
                    <span className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-white/45" title="لسه مش مبني">
                      <Glyph name={item.icon} />
                      <span className="truncate">{item.label}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
