import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfoPageView } from "@/components/store/info-page-view";
import { blocksFromHtml, fixedTitle, getInfoPage, getInfoPageId, type InfoPage } from "@/content/pages";
import { loadStoreData, type LoadState } from "@/lib/catalog-load";
import { getInformationPage } from "@/lib/api/information";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";

/** The page text is read per request, like the rest of the store. */
export const instant = false;

type Props = { params: Promise<{ slug: string; locale: string }> };

/**
 * The page the store keeps in its own information table, in the language being
 * browsed. The captured copy is the fallback for a page that is missing from
 * the table, so nothing renders empty.
 */
async function loadPage(slug: string): Promise<LoadState<InfoPage>> {
  const captured = getInfoPage(slug);
  const id = getInfoPageId(slug);
  if (id === null) return captured ? { status: "ready", data: captured } : { status: "empty" };

  return loadStoreData<InfoPage>("information", async ({ lang }): Promise<LoadState<InfoPage>> => {
    const remote = await getInformationPage(id, { lang });
    if (remote && remote.description.trim() !== "") {
      return {
        status: "ready",
        data: {
          slug,
          titleEn: fixedTitle(remote.title),
          title: fixedTitle(remote.title),
          blocks: blocksFromHtml(remote.description, remote.title),
          direction: /[\u0600-\u06FF]/.test(remote.description) ? "rtl" : "ltr",
        },
      };
    }
    return captured ? { status: "ready", data: captured } : { status: "empty" };
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params;
  const t = translator(normalizeLocale(locale));
  const state = await loadPage(slug);
  // A page the store does not have is a 404, and it is decided here rather than
  // in the body: metadata is resolved before the response starts streaming, so
  // the status is the real one instead of a 200 with a not-found body.
  if (state.status !== "ready") notFound();
  const title = normalizeLocale(locale) === "en" ? state.data.titleEn : state.data.title;
  return { title: t(title), alternates: { canonical: canonicalFor(normalizeLocale(locale), `/${slug}`) } };
}

export default async function InformationPage({ params }: Props) {
  const { slug, locale } = await params;
  const state = await loadPage(slug);
  if (state.status !== "ready") notFound();
  const t = translator(normalizeLocale(locale));
  const title = normalizeLocale(locale) === "en" ? state.data.titleEn : state.data.title;
  return <InfoPageView page={state.data} title={title} />;
}
