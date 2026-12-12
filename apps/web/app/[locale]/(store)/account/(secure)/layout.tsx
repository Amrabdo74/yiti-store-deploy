import { redirect } from "next/navigation";
import { AccountNav } from "@/components/store/account-nav";
import { getSessionCustomerId } from "@/lib/session";
import { localeHref, normalizeLocale } from "@/lib/i18n/config";

// Every page under here reads the session cookie, so none of them is prerendered.
export const instant = false;

/**
 * The shell around every account page: the sidebar, and the guard.
 *
 * The old store sent a visitor who was not signed in to the login page instead
 * of showing them an account page, and brought them back afterwards; that is
 * what the guard here does. The login, registration, forgotten-password and
 * reset pages live outside this group so they stay reachable when signed out.
 */
export default async function SecureAccountLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const customerId = await getSessionCustomerId();
  if (customerId === null) {
    redirect(localeHref(locale, `/account/login?next=${encodeURIComponent("/account")}`));
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <AccountNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
