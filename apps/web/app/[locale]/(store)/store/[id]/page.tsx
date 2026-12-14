import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { StoreTabs } from "@/components/store/store-tabs";
import { parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { loadStoreData, parseId, type LoadState } from "@/lib/catalog-load";
import { getStore, listStoreProducts, type StorePage } from "@/lib/api/stores";
import { productImageUrl } from "@/lib/images";
import { plainText } from "@/lib/format";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";

const SECTION = "mx-auto w-full max-w-6xl px-4";

/** Reads the shop table per request, so the route renders on demand. */
export const instant = false;

type StorePageData = {
  store: StorePage;
  listing: Awaited<ReturnType<typeof listStoreProducts>>;
};

type Props = {
  params: Promise<{ id: string; locale: string }>;
  searchParams: Promise<SearchParamsInput>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { id: rawId, locale } = await params;
  const t = translator(normalizeLocale(locale));
  const id = parseId(rawId);
  if (id === null) return { title: t("متجر غير موجود") };

  const state = await loadStoreData<StorePage>("store:meta", async (): Promise<LoadState<StorePage>> => {
    const store = await getStore(id);
    return store ? { status: "ready", data: store } : { status: "empty" };
  });

  if (state.status !== "ready") return { title: t("متجر") };
  return {
    title: state.data.name,
    description: plainText(state.data.description, 160) || undefined,
    alternates: { canonical: canonicalFor(normalizeLocale(locale), `/store/${id}`) },
  };
}

export default async function StorePageView({ params, searchParams }: Props) {
  const { id: rawId, locale } = await params;
  const t = translator(normalizeLocale(locale));
  const id = parseId(rawId);
  if (id === null) notFound();

  const filters = parseCatalogParams(await searchParams);

  const state = await loadStoreData<StorePageData>("store", async ({ languageId, lang }) => {
    const store = await getStore(id);
    if (!store) return { status: "empty" };

    const listing = await listStoreProducts(id, {
      languageId,
      lang,
      page: filters.page,
      perPage: filters.perPage,
      sort: filters.sort,
      inStock: filters.inStock,
    });
    return { status: "ready", data: { store, listing } };
  });

  if (state.status === "empty") notFound();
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
        <DataUnavailable section={t("المتجر")} />
      </div>
    );
  }

  const { store, listing } = state.data;
  const logo = productImageUrl(store.logo);
  const banner = productImageUrl(store.banner);
  const socials = [
    { label: "فيسبوك", href: store.social.facebook },
    { label: "إنستجرام", href: store.social.instagram },
    { label: "تويتر", href: store.social.twitter },
    { label: "واتساب", href: store.social.whatsapp },
    { label: "الموقع", href: store.social.website },
  ].filter((entry): entry is { label: string; href: string } => Boolean(entry.href));

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs
        label={t("مسار التصفح")}
        items={[
          { label: t("الرئيسية"), href: "/" },
          { label: t("المتاجر"), href: "/stores" },
          { label: store.name },
        ]}
      />

      <header className="mt-5 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
        {banner ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={banner} alt={`بانر ${store.name}`} className="h-36 w-full object-cover sm:h-52" />
        ) : null}
        <div className="flex flex-wrap items-start gap-4 p-5">
          <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-canvas">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={`شعار ${store.name}`} className="size-full object-cover" />
            ) : (
              <span className="text-xl font-semibold text-brand-800">{store.name.slice(0, 1)}</span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{store.name}</h1>
              {/* The old header always prints the shop's rating under its name, and a
                  shop with no reviews shows its own default: (0.0). */}
              <span className="text-sm text-muted" dir="ltr">
                (0.0)
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              {[store.city, store.area, store.country].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
              <Badge tone="neutral">
                {store.productCount.toLocaleString("en-OM")} {t("منتج")}
              </Badge>
              {store.phone ? <span dir="ltr">{store.phone}</span> : null}
            </p>
          </div>
        </div>
        {store.description ? (
          <p className="border-t border-line px-5 py-4 text-sm leading-7 text-muted">
            {plainText(store.description, 600)}
          </p>
        ) : null}
      </header>

      {/* The old store page keeps the shop's description, its two policies, the way
          to reach it and its reviews in tabs under the header, not stacked cards. */}
      <StoreTabs
        tabs={[
          {
            key: "about",
            label: `${t("حول")} ${store.name}`,
            content: (
              <div className="space-y-4">
                {store.description ? (
                  <p>{plainText(store.description, 900)}</p>
                ) : (
                  <p className="text-muted">{t("البائع ماضافش وصف للمتجر لسه.")}</p>
                )}
                {store.timings.length > 0 ? (
                  <ul className="space-y-1">
                    {store.timings.map((time) => (
                      <li key={`${time.day}-${time.open}`} className="flex items-center justify-between gap-3">
                        <span>{time.day}</span>
                        <span dir="ltr">
                          {time.open} - {time.close}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ),
          },
          {
            key: "shipping",
            label: t("سياسة الإرساليات"),
            content: store.shippingPolicy ? (
              <p>{plainText(store.shippingPolicy, 900)}</p>
            ) : (
              <p className="text-muted">{t("البائع ماضافش سياسة إرساليات لسه.")}</p>
            ),
          },
          {
            key: "returns",
            label: t("سياسة الإسترجاع"),
            content: store.returnPolicy ? (
              <p>{plainText(store.returnPolicy, 900)}</p>
            ) : (
              <p className="text-muted">{t("البائع ماضافش سياسة استرجاع لسه.")}</p>
            ),
          },
          {
            key: "contact",
            label: t("إتصل بالبائع"),
            content: (
              <div className="space-y-3">
                {store.phone ? (
                  <p dir="ltr" className="text-ink">
                    {store.phone}
                  </p>
                ) : null}
                {store.email ? (
                  <p dir="ltr" className="text-ink">
                    {store.email}
                  </p>
                ) : null}
                {socials.length > 0 ? (
                  <ul className="flex flex-wrap gap-2">
                    {socials.map((entry) => (
                      <li key={entry.label}>
                        <a
                          href={entry.href}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="inline-block rounded-full border border-line px-3 py-1.5 text-xs text-ink-soft hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800"
                        >
                          {entry.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {!store.phone && !store.email && socials.length === 0 ? (
                  <p className="text-muted">{t("البائع ماضافش بيانات تواصل لسه.")}</p>
                ) : null}
              </div>
            ),
          },
          {
            key: "reviews",
            label: `${t("المراجعات")} (0)`,
            content: <p className="text-muted">{t("مفيش مراجعات للبائع ده لحد الآن.")}</p>,
          },
        ]}
      />

      <div className="mt-8">
        <ProductResults
          t={t}
          locale={locale}
          pathname={`/store/${id}`}
          filters={filters}
          result={listing}
          emptyTitle={t("مفيش منتجات في المتجر ده")}
          emptyDescription={t("المتجر لسه مضافش منتجات معتمدة.")}
        />
      </div>
    </div>
  );
}
