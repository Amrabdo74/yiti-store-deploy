import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getVendorProfile } from "@/lib/vendor-session";
import { Notice } from "../admin/ui";

export const metadata: Metadata = { title: "لوحة التحكم" };
/** Reads the seller's session per request; nothing here is prerendered. */
export const instant = false;

/**
 * The seller's dashboard, as the old panel draws it.
 *
 * Three titled columns of round icons: what belongs to the seller's account,
 * what belongs to the shop, and what belongs to the money. The labels and their
 * order are the old panel's; a screen we have not built yet is a plain label
 * rather than a link to a page that does not exist.
 */
type Tile = { label: string; href: string | null; tone: "green" | "amber" | "ink"; icon: string };

const ICON = {
  orders: "M8 4h8a1 1 0 0 1 1 1v15l-5-2-5 2V5a1 1 0 0 1 1-1Z",
  messages: "M4 6h16v10H9l-5 4V6Z",
  enquiries: "M4 5h16v11H9l-5 4V5Z",
  plan: "M4 6h16v12H4V6Zm0 4h16",
  reviews: "m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4L4.2 9.7l5.4-.8L12 4Z",
  downloads: "M12 3v10m0 0-4-4m4 4 4-4M4 17v3h16v-3",
  view: "M12 5c5 0 9 4.5 9 7s-4 7-9 7-9-4.5-9-7 4-7 9-7Zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  store: "M4 9h16l-1 11H5L4 9Zm3 0V6a5 5 0 0 1 10 0v3",
  products: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4",
  blog: "M5 4h14v16H5V4Zm3 4h8M8 12h8M8 16h5",
  comments: "M5 5h14v9H10l-5 4V5Z",
  bulk: "M12 3v10m0 0-4-4m4 4 4-4M4 17v3h16v-3",
  payments: "M3 7h18v10H3V7Zm0 4h18",
  commissions: "M6 18 18 6M8 6h.01M16 18h.01",
  invoices: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Z",
  shipping: "M3 7h11v10H3V7Zm11 4h4l3 3v3h-7v-6Z",
  returns: "M4 10h9a5 5 0 0 1 0 10H8M4 10l4-4M4 10l4 4",
  coupons: "M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V8Z",
};

const COLUMNS: { title: string; tiles: Tile[] }[] = [
  {
    title: "حساب البائع",
    tiles: [
      { label: "طلبات المبيعات", href: "/seller/orders", tone: "green", icon: ICON.orders },
      { label: "رسائل إدارة المتجر", href: "/seller/messages", tone: "green", icon: ICON.messages },
      { label: "استفسارات العملاء", href: "/seller/enquiries", tone: "green", icon: ICON.enquiries },
      { label: "خطة الاشتراك", href: "/seller/subscription", tone: "green", icon: ICON.plan },
      { label: "التقييمات", href: "/seller/reviews", tone: "green", icon: ICON.reviews },
      { label: "إدارة التنزيلات", href: null, tone: "green", icon: ICON.downloads },
    ],
  },
  {
    title: "متجر البائع",
    tiles: [
      { label: "عرض المتجر", href: null, tone: "amber", icon: ICON.view },
      { label: "معلومات المتجر", href: "/seller/store", tone: "amber", icon: ICON.store },
      { label: "إدارة المنتجات", href: "/seller/products", tone: "amber", icon: ICON.products },
      { label: "المدونة", href: "/seller/blog", tone: "amber", icon: ICON.blog },
      { label: "تعليقات المدونة", href: "/seller/blog-comments", tone: "amber", icon: ICON.comments },
      { label: "تحميل المنتج بالجملة", href: null, tone: "amber", icon: ICON.bulk },
    ],
  },
  {
    title: "مدفوعات البائع",
    tiles: [
      { label: "المدفوعات", href: "/seller/payments", tone: "ink", icon: ICON.payments },
      { label: "العمولات", href: "/seller/commissions", tone: "ink", icon: ICON.commissions },
      { label: "فواتير العمولات", href: null, tone: "ink", icon: ICON.invoices },
      { label: "اسعار الشحن", href: "/seller/shipping", tone: "ink", icon: ICON.shipping },
      { label: "منتجات مرجعة", href: null, tone: "ink", icon: ICON.returns },
      { label: "فاتورة الاشتراك", href: "/seller/subscription-invoices", tone: "ink", icon: ICON.invoices },
      { label: "كوبونات البائع", href: null, tone: "ink", icon: ICON.coupons },
    ],
  },
];

const TONE: Record<Tile["tone"], string> = {
  green: "border-[#2e9e44] text-[#2e9e44]",
  amber: "border-[#d68b00] text-[#d68b00]",
  ink: "border-[#1d2b36] text-[#1d2b36]",
};

export default async function SellerDashboard() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const store = profile.store;

  return (
    <>
      <div className="border-b border-line pb-3">
        <h1 className="text-[26px] font-light text-ink">لوحة التحكم</h1>
        <p className="mt-1 text-xs text-muted">
          <span className="text-ink-soft">لوحة التحكم</span>
        </p>
      </div>

      {store && !store.status ? (
        <div className="mt-4">
          <Notice>المتجر لسه مستني موافقة إدارة يتي. البيانات ظاهرة هنا، والنشر للعملاء بيبدأ بعد الموافقة.</Notice>
        </div>
      ) : null}

      <div className="mt-6 grid gap-8 md:grid-cols-3">
        {COLUMNS.map((column) => (
          <section key={column.title}>
            <h2 className="border-b-2 border-[#0f2f3f]/70 pb-2 text-[15px] font-medium text-ink">{column.title}</h2>
            <ul className="mt-4 space-y-3">
              {column.tiles.map((tile) => {
                const body = (
                  <span className="flex items-center gap-3">
                    <span className={`flex size-11 items-center justify-center rounded-full border-2 bg-surface ${TONE[tile.tone]}`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-5">
                        <path d={tile.icon} />
                      </svg>
                    </span>
                    <span className="text-[13px] text-[#1a5f8a]">{tile.label}</span>
                  </span>
                );
                return (
                  <li key={tile.label}>
                    {tile.href ? (
                      <Link href={tile.href} className="block transition-opacity hover:opacity-80">
                        {body}
                      </Link>
                    ) : (
                      <span className="block text-ink-soft/70" title="لسه مش مبني">
                        {body}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
