import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfoPageView } from "@/components/store/info-page-view";
import { INFO_PAGE_SLUGS, getInfoPage } from "@/content/pages";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";

type Props = { params: Promise<{ slug: string; locale: string }> };

export function generateStaticParams() {
  return INFO_PAGE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params as { slug: string; locale: string };
  const page = getInfoPage(slug);
  return page ? { title: translator(normalizeLocale(locale))(page.title) } : { title: "صفحة" };
}

export default async function InformationPage({ params }: Props) {
  const { slug, locale } = await params;
  const page = getInfoPage(slug);
  if (!page) notFound();
  const t = translator(normalizeLocale(locale));
  return <InfoPageView page={page} title={t(page.title)} />;
}
