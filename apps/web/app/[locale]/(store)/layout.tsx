import { CartProvider } from "@/components/store/cart-provider";
import { CurrencyProvider } from "@/components/store/currency-provider";
import { listCurrencies } from "@/lib/api/currencies";
import { SavedProvider } from "@/components/store/saved-provider";
import { normalizeLocale } from "@/lib/i18n/config";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";

/**
 * The layout reads the currency table on every request, so the storefront renders
 * on demand rather than being frozen at build time. The prerender guard asks for
 * this declaration wherever a route reads runtime data.
 */
export const instant = false;

export default async function StoreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  // The store's currencies come from the old store's own table, so the header's
  // picker and every price read the same rates.
  const currencies = await listCurrencies();
  return (
    <CurrencyProvider currencies={currencies}>
    <CartProvider>
      <SavedProvider>
      <div className="flex flex-1 flex-col">
        <SiteHeader locale={locale} />
        <main className="flex-1">{children}</main>
        <SiteFooter locale={locale} />
      </div>
      </SavedProvider>
    </CartProvider>
    </CurrencyProvider>
  );
}
