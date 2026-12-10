import Link from "next/link";
import { footerLinks, siteConfig } from "@/lib/site";

/**
 * Footer: the same pages and the same contact details as the old store.
 */
export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-900 text-white">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <Link href="/" aria-label={siteConfig.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={siteConfig.logo}
              alt={siteConfig.name}
              className="h-12 w-auto"
              width={1200}
              height={1400}
            />
          </Link>
          <p className="max-w-xs text-xs leading-6 text-white/60">{siteConfig.description}</p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">روابط</p>
          <ul className="space-y-2 text-xs">
            {footerLinks.slice(0, 4).map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-white/70 transition-colors hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">المتجر</p>
          <ul className="space-y-2 text-xs">
            {footerLinks.slice(4).map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-white/70 transition-colors hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/products" className="text-white/70 transition-colors hover:text-white">
                All Products
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">تواصل معنا</p>
          <ul className="space-y-2 text-xs leading-6 text-white/70">
            <li>{siteConfig.contact.addressLine}</li>
            <li>
              {siteConfig.contact.country} - {siteConfig.contact.city}
            </li>
            <li>
              تليفون:{" "}
              <a
                href={`tel:+${siteConfig.contact.phone}`}
                dir="ltr"
                className="inline-block text-white transition-colors hover:text-white/80"
              >
                {siteConfig.contact.phoneDisplay}
              </a>
            </li>
            <li>فاكس: {siteConfig.contact.fax}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-4 text-[11px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {siteConfig.name} — جميع الحقوق محفوظة. الأسعار بالريال العماني ({siteConfig.currency}).
          </p>
          <p>الأسعار معروضة بثلاث خانات عشرية.</p>
        </div>
      </div>
    </footer>
  );
}
