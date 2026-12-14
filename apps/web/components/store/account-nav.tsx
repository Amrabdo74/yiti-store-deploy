import { getT } from "@/lib/i18n/server";
import { signOut } from "@/app/[locale]/(store)/account/actions";
import { AccountNavLinks } from "./account-nav-links";

/**
 * The account sidebar.
 *
 * The old store put the same column beside every account page, in this order:
 * the details, the password, the address book, the wish list, the orders, the
 * returns, then the way out. Each page here is one of those, and the sidebar
 * sits in the account layout so no page has to remember to draw it.
 */
export async function AccountNav() {
  const t = await getT();

  const items = [
    { href: "/account/edit", label: t("تعديل بيانات الحساب") },
    { href: "/account/password", label: t("تغيير كلمة السر") },
    { href: "/account/addresses", label: t("دفتر العناوين") },
    { href: "/wishlist", label: t("قائمة المفضلة") },
    { href: "/account/orders", label: t("الطلبات") },
    { href: "/account/downloads", label: t("التنزيلات") },
    { href: "/account/reward-points", label: t("نقاط المكافآت") },
    { href: "/account/transactions", label: t("المعاملات") },
    { href: "/account/newsletter", label: t("إعدادات النشرة") },
    { href: "/account/returns", label: t("المرتجعات") },
    { href: "/account/delete", label: t("حذف الحساب") },
  ];

  return (
    <aside className="h-fit rounded-[var(--radius-card)] border border-line bg-surface p-3 lg:sticky lg:top-24">
      <AccountNavLinks items={items} />
      <div className="my-2 border-t border-line" />
      <form action={signOut}>
        <button
          type="submit"
          className="block w-full rounded-[var(--radius-control)] px-3 py-2 text-start text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-ink"
        >
          {t("تسجيل خروج")}
        </button>
      </form>
    </aside>
  );
}
