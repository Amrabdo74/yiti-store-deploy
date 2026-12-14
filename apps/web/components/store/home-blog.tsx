import { listBlogPosts, type BlogPostRow } from "@/lib/api/blog";
import { loadStoreData } from "@/lib/catalog-load";
import { LocaleLink } from "@/lib/i18n/link";
import type { Translate } from "@/lib/i18n/dictionaries";
import { SafeImage } from "@/components/store/safe-image";
import { productImageUrl } from "@/lib/images";

/**
 * «أحدث التدونيات» — the latest blog posts row the old home page prints above the
 * customer reviews. It reads the same blog tables the المدونة pages read.
 */
export async function HomeBlog({ t }: { t: Translate }) {
  const state = await loadStoreData<BlogPostRow[]>("home:blog", async ({ languageId, lang }) => {
    const listing = await listBlogPosts({ languageId, lang, perPage: 3 });
    return listing.items.length > 0 ? { status: "ready" as const, data: listing.items } : { status: "empty" as const };
  });

  if (state.status !== "ready") return null;

  return (
    <section id="blog" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pt-12">
      <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
        <h2 className="text-xl font-semibold text-ink sm:text-2xl">{t("أحدث التدونيات")}</h2>
        <LocaleLink href="/blog" className="text-sm text-brand-700">
          {t("كل المقالات")}
        </LocaleLink>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-3">
        {state.data.map((post) => (
          <article key={post.id} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            <LocaleLink href={`/blog/${post.slug}`} className="block">
              {post.image ? (
                <SafeImage
                  src={productImageUrl(post.image)}
                  alt={post.title}
                  className="aspect-[16/9] w-full object-cover"
                  fallbackClassName="flex aspect-[16/9] w-full items-center justify-center bg-canvas"
                />
              ) : null}
              <div className="space-y-2 p-4">
                <h3 className="text-sm font-semibold text-ink">{post.title}</h3>
                <p className="text-xs text-muted">{post.excerpt}</p>
              </div>
            </LocaleLink>
          </article>
        ))}
      </div>
    </section>
  );
}
