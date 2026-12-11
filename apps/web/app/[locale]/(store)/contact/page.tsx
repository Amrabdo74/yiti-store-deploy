import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { ContactForm } from "@/components/store/contact-form";
import { siteConfig } from "@/lib/site";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const t = translator(normalizeLocale((await params).locale));
  return { title: t("اتصل بنا") };
}

const { contact } = siteConfig;

/**
 * Contact page: the same details the old store publishes, under its own
 * heading, and the message form the old page carries. A message is stored in
 * the store's own database and read from the dashboard.
 */
export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = translator(normalizeLocale((await params).locale));
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t("الرئيسية"), href: "/" }, { label: t("اتصل بنا") }]} />

      <div className="mt-6 max-w-3xl">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("اتصل بنا")}</h1>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold text-ink">{t("العنوان")}</h2>
            <address className="mt-2 space-y-1 text-sm leading-7 not-italic text-ink-soft">
              <p>{contact.addressLine}</p>
              <p>
                {contact.country} - {contact.city}
              </p>
            </address>
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold text-ink">{t("التواصل")}</h2>
            <ul className="mt-2 space-y-1 text-sm leading-7 text-ink-soft">
              <li>
                {t("تليفون")}:{" "}
                <a href={`tel:+${contact.phone}`} dir="ltr" className="text-brand-700 hover:underline">
                  {contact.phoneDisplay}
                </a>
              </li>
              <li>{t("فاكس")}: {contact.fax}</li>
            </ul>
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:col-span-2">
            <h2 className="text-sm font-semibold text-ink">{t("أوقات العمل")}</h2>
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

        <section className="mt-8 max-w-2xl rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-ink">{t("ابعت لنا رسالة")}</h2>
          <div className="mt-3">
            <ContactForm
              labels={{
                name: t("الاسم"),
                email: t("البريد الإلكتروني"),
                phone: t("رقم الهاتف"),
                message: t("رسالتك"),
                send: t("إرسال"),
                done: t("وصلتنا رسالتك، وهنرد عليك في أقرب وقت."),
              }}
            />
          </div>
        </section>
    </div>
  );
}
