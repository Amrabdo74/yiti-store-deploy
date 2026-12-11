import { CartProvider } from "@/components/store/cart-provider";
import { SavedProvider } from "@/components/store/saved-provider";
import { normalizeLocale } from "@/lib/i18n/config";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";

export default async function StoreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  return (
    <CartProvider>
      <SavedProvider>
      <div className="flex flex-1 flex-col">
        <SiteHeader locale={locale} />
        <main className="flex-1">{children}</main>
        <SiteFooter locale={locale} />
      </div>
      </SavedProvider>
    </CartProvider>
  );
}
