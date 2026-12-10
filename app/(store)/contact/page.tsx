import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = { title: "Contact Us" };

const { contact } = siteConfig;

/** Contact page: the same details the old store publishes. */
export default function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: "الرئيسية", href: "/" }, { label: "Contact Us" }]} />

      <div className="mt-6 max-w-3xl">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">Contact Us</h1>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold text-ink">العنوان</h2>
            <address className="mt-2 space-y-1 text-sm leading-7 not-italic text-ink-soft">
              <p>{contact.addressLine}</p>
              <p>
                {contact.country} - {contact.city}
              </p>
            </address>
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold text-ink">التواصل</h2>
            <ul className="mt-2 space-y-1 text-sm leading-7 text-ink-soft">
              <li>
                Telephone:{" "}
                <a href={`tel:+${contact.phone}`} dir="ltr" className="text-brand-700 hover:underline">
                  {contact.phoneDisplay}
                </a>
              </li>
              <li>Fax: {contact.fax}</li>
            </ul>
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:col-span-2">
            <h2 className="text-sm font-semibold text-ink">Opening Times</h2>
            <ul className="mt-2 divide-y divide-line text-sm text-ink-soft">
              {contact.hours.map((entry) => (
                <li key={entry.day} className="flex items-center justify-between py-2">
                  <span>{entry.day}</span>
                  <span className="text-muted">{entry.time}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
