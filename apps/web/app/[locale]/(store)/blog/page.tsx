import type { Metadata } from "next";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { listBlogCategories, listBlogPosts } from "@/lib/api/blog";
import { loadStoreData } from "@/lib/catalog-load";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";
import { SafeImage } from "@/components/store/safe-image";
import { productImageUrl } from "@/lib/images";

const SECTION = "mx-auto w-full max-w-6xl px-4";
const CARD = "overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  return {
    title: t("المدونة"),
    description: t("أحدث المقالات والأخبار من يتي."),
    alternates: { canonical: canonicalFor(locale, "/blog") },
  };
}

function day(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

/** The old store's «المدونة»: the posts list, with its categories as a filter row. */
export default async function BlogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ categoryId?: string; page?: string }>;
}) {
  const { locale } = await params;
  const t = translator(normalizeLocale(locale));
  const query = await searchParams;
  const categoryId = Number(query.categoryId) > 0 ? Number(query.categoryId) : undefined;
  const page = Number(query.page) > 0 ? Number(query.page) : 1;

  const state = await loadStoreData("blog", async ({ languageId, lang }) => {
    const [listing, categories] = await Promise.all([
      listBlogPosts({ languageId, lang, categoryId, page, perPage: 9 }),
      listBlogCategories({ languageId, lang }),
    ]);
    return { status: "ready" as const, data: { listing, categories } };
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
        <DataUnavailable section={t("المدونة")} />
      </div>
    );
  }

  const listing = state.status === "ready" ? state.data.listing : { items: [], total: 0, page: 1, perPage: 9 };
  const categories = state.status === "ready" ? state.data.categories : [];
  const totalPages = Math.max(1, Math.ceil(listing.total / listing.perPage));

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <header className="border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("المدونة")}</h1>
        <p className="mt-2 text-sm text-muted">
          {listing.total.toLocaleString("en-OM")} {t("مقال")}
        </p>
      </header>

      {categories.length > 0 ? (
        <nav className="mt-6 flex flex-wrap gap-2 text-sm">
          <LocaleLink
            href="/blog"
            className={`rounded-[var(--radius-control)] border border-line px-3 py-1.5 ${categoryId ? "text-ink-soft" : "bg-brand-50 text-brand-700"}`}
          >
            {t("كل المقالات")}
          </LocaleLink>
          {categories.map((category) => (
            <LocaleLink
              key={category.id}
              href={`/blog?categoryId=${category.id}`}
              className={`rounded-[var(--radius-control)] border border-line px-3 py-1.5 ${
                categoryId === category.id ? "bg-brand-50 text-brand-700" : "text-ink-soft"
              }`}
            >
              {category.name} ({category.count})
            </LocaleLink>
          ))}
        </nav>
      ) : null}

      {listing.items.length === 0 ? (
        <div className="mt-10">
          <EmptyState title={t("مفيش مقالات لسه")} description={t("المدونة مفيهاش مقالات منشورة دلوقتي.")} />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {listing.items.map((post) => (
            <article key={post.id} className={CARD}>
              <LocaleLink href={`/blog/${post.slug}`} className="block">
                {post.image ? (
                  // The post's own image, served from the store's media path.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={productImageUrl(post.image) ?? ""} alt={post.title} className="aspect-[16/9] w-full object-cover" loading="lazy" />
                ) : null}
                <div className="space-y-2 p-4">
                  <p className="text-xs text-muted" dir="ltr">{day(post.date)}</p>
                  <h2 className="text-base font-semibold text-ink">{post.title}</h2>
                  <p className="text-sm text-muted">{post.excerpt}</p>
                  <span className="inline-block text-sm text-brand-700">{t("اقرأ المزيد")}</span>
                </div>
              </LocaleLink>
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <nav className="mt-10 flex items-center justify-center gap-2 text-sm">
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
            <LocaleLink
              key={number}
              href={`/blog?${new URLSearchParams({ ...(categoryId ? { categoryId: String(categoryId) } : {}), page: String(number) }).toString()}`}
              className={`rounded-[var(--radius-control)] border border-line px-3 py-1.5 ${
                number === listing.page ? "bg-brand-50 text-brand-700" : "text-ink-soft"
              }`}
            >
              {number}
            </LocaleLink>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
