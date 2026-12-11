import type { Metadata } from "next";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { loadStoreData } from "@/lib/catalog-load";
import { listOffers } from "@/lib/api/products";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  return {
    title: t("العروض"),
    description: t("كل المنتجات اللي عليها خصم دلوقتي في يتي."),
    alternates: { canonical: canonicalFor(locale, "/offers") },
  };
}

/** The old store's SAVE 30% page: everything with a discount running now. */
export default async function OffersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParamsInput>;
}) {
  const { locale } = await params;
  const t = translator(normalizeLocale(locale));
  const filters = parseCatalogParams(await searchParams);

  const state = await loadStoreData<Awaited<ReturnType<typeof listOffers>>>("offers", async ({ languageId }) => {
    const listing = await listOffers({ languageId, page: filters.page, perPage: filters.perPage });
    return { status: "ready", data: listing };
  });

  if (state.status === "no-language") {
    return (
      <div className={`${SECTION} py-16`}>
        <EmptyState title="مفيش لغة مفعّلة" description="جدول oc_language مفيهوش لغة بحالة مفعّلة." />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className={`${SECTION} py-16`}>
        <DataUnavailable section={t("العروض")} />
      </div>
    );
  }

  // An empty offers list is a normal day, not a missing page: the listing
  // renders its own "no offers right now" state.
  const listing =
    state.status === "ready"
      ? state.data
      : { items: [], page: 1, perPage: 12, total: 0, totalPages: 1 };

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <header className="border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("العروض")}</h1>
        <p className="mt-2 text-sm text-muted">
          {listing.total.toLocaleString("en-OM")} {t("منتج عليه خصم دلوقتي")}
        </p>
      </header>

      <div className="mt-8">
        <ProductResults
          t={t}
          locale={locale}
          pathname="/offers"
          filters={filters}
          result={listing}
          emptyTitle={t("مفيش عروض دلوقتي")}
          emptyDescription={t("مفيش منتجات عليها خصم شغال في الوقت الحالي. شوف كل المنتجات.")}
        />
      </div>
    </div>
  );
}
