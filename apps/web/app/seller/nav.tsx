import Link from "next/link";
import { endVendorSession } from "@/lib/vendor-session";
import { redirect } from "next/navigation";

/**
 * The seller header. One link today; the product, order and commission screens
 * join it as their phases land.
 */
export function SellerNav({ signedIn }: { signedIn: boolean }) {
  async function signOut() {
    "use server";
    await endVendorSession();
    redirect("/seller/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-2.5">
        <Link href="/seller" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/yiti-logo.png" alt="يتي" className="h-8 w-auto max-w-[3rem] object-contain" />
          <span className="text-sm font-semibold text-brand-800">لوحة البائع</span>
        </Link>
        {signedIn ? (
        <nav className="ms-4 hidden items-center gap-1 sm:flex">
          <Link href="/seller" className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-canvas hover:text-brand-800">
            متجري
          </Link>
          <Link href="/seller/products" className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-canvas hover:text-brand-800">
            منتجاتي
          </Link>
          <Link href="/seller/orders" className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-canvas hover:text-brand-800">
            أوردراتي
          </Link>
          <Link href="/seller/payments" className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-canvas hover:text-brand-800">
            المدفوعات
          </Link>
          <Link href="/seller/commissions" className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-canvas hover:text-brand-800">
            عمولتي
          </Link>
        </nav>
        ) : null}
        {signedIn ? (
        <form action={signOut} className="ms-auto">
          <button
            type="submit"
            className="rounded-[var(--radius-control)] border border-line px-2.5 py-1.5 text-xs text-ink-soft hover:border-danger-100 hover:bg-danger-100 hover:text-danger-700"
          >
            خروج
          </button>
        </form>
        ) : null}
      </div>
    </header>
  );
}
