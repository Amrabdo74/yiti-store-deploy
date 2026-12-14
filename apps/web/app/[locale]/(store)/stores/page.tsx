import type { Metadata } from "next";
import { LocaleLink } from "@/lib/i18n/link";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { loadStoreData } from "@/lib/catalog-load";
import { listStores, type StoreListing } from "@/lib/api/stores";
import { productImageUrl } from "@/lib/images";
import { localeHref, normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";
import { Breadcrumbs } from "@/components/store/breadcrumbs";

const SECTION = "mx-auto w-full max-w-6xl px-4";

/** Reads the shop table per request, so the route renders on demand. */
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const t = translator(normalizeLocale((await params).locale));
  return {
    // The old store titles this screen «البائعين», the same word it prints as the heading.
    title: t("البائعين"),
    description: t("كل المتاجر اللي بتبيع على يتي."),
    alternates: { canonical: canonicalFor(normalizeLocale((await params).locale), "/stores") },
  };
}

/** Every published shop, the same list the old store's SHOW STORES menu opened. */
type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
};

const PER_PAGE = 24;

export default async function StoresPage({ params, searchParams }: Props) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const { page: rawPage, q: rawQuery } = await searchParams;
  const page = Math.max(1, Number(rawPage ?? "1") || 1);
  const q = (rawQuery ?? "").trim();

  const state = await loadStoreData<{ items: StoreListing[]; total: number }>("stores", async () => {
    const stores = await listStores({ page, perPage: PER_PAGE, q: q || undefined });
    return stores.items.length > 0 ? { status: "ready", data: stores } : { status: "empty" };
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
        <DataUnavailable section={t("المتاجر")} />
      </div>
    );
  }
  if (state.status === "empty") {
    return (
      <div className={`${SECTION} py-16`}>
        <EmptyState title={t("مفيش متاجر منشورة")} description={t("المتاجر بتظهر هنا بعد ما إدارة يتي تعتمدها.")} />
      </div>
    );
  }

  const { items, total } = state.data;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const from = (page - 1) * PER_PAGE + 1;
  const to = Math.min(total, from + items.length - 1);

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs label={t("مسار التصفح")} items={[{ label: t("الرئيسية"), href: "/" }, { label: t("البائعين") }]} />

      <header className="mt-5 border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("البائعين")}</h1>
      </header>

      {/* The old stores list opens with a plain search box above the grid. */}
      <form action={localeHref(locale, "/stores")} className="mt-6 flex max-w-md gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("بحث")}
          aria-label={t("بحث")}
          className="h-11 w-full border border-line bg-surface px-3 text-sm text-ink"
        />
        <button type="submit" className="h-11 bg-brand-700 px-5 text-sm font-medium text-white">
          {t("بحث")}
        </button>
      </form>

      <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((store) => {
          const logo = productImageUrl(store.logo);
          return (
            <li key={store.id}>
              <LocaleLink
                href={`/store/${store.id}`}
                className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 text-center transition-colors hover:border-brand-200 hover:bg-brand-50"
              >
                <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-canvas">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt={`شعار ${store.name}`} className="size-full object-cover" />
                  ) : (
                    <span className="text-xl font-semibold text-brand-800">{store.name.slice(0, 1)}</span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold text-ink">{store.name}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {[store.city, store.area, store.country].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </LocaleLink>
            </li>
          );
        })}
      </ul>

      <nav className="mt-8 flex items-center justify-between text-sm" aria-label={t("تصفح المتاجر")}>
          {page > 1 ? (
            <LocaleLink
              href={`/stores?page=${page - 1}`}
              className="rounded-[var(--radius-control)] border border-line px-4 py-2 text-ink-soft hover:border-brand-200 hover:bg-brand-50"
            >
              {t("السابق")}
            </LocaleLink>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted">
            {t("عرض")} {from.toLocaleString("en-OM")} {t("الى")} {to.toLocaleString("en-OM")} {t("من")}{" "}
            {total.toLocaleString("en-OM")} ({pages} {t("صفحات")})
          </span>
          {page < pages ? (
            <LocaleLink
              href={`/stores?page=${page + 1}`}
              className="rounded-[var(--radius-control)] border border-line px-4 py-2 text-ink-soft hover:border-brand-200 hover:bg-brand-50"
            >
              {t("التالي")}
            </LocaleLink>
          ) : (
            <span />
          )}
      </nav>
    </div>
  );
}
