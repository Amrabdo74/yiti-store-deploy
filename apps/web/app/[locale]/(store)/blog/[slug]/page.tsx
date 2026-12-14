import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { getBlogPost, postBlogComment, type BlogPostDetail } from "@/lib/api/blog";
import { loadStoreData } from "@/lib/catalog-load";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";
import { SafeImage } from "@/components/store/safe-image";
import { productImageUrl } from "@/lib/images";

const SECTION = "mx-auto w-full max-w-3xl px-4";
const field = "w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm text-ink";

export const instant = false;

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ sent?: string; error?: string }>;
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const normalized = normalizeLocale(locale);
  const t = translator(normalized);
  const state = await loadStoreData<BlogPostDetail>("blog-post", async ({ languageId, lang }) => {
    const post = await getBlogPost(slug, { languageId, lang });
    return post ? { status: "ready" as const, data: post } : { status: "empty" as const };
  });
  if (state.status !== "ready") return { title: t("المدونة") };
  return {
    title: state.data.metaTitle || state.data.title,
    description: state.data.metaDescription || state.data.excerpt,
    alternates: { canonical: canonicalFor(normalized, `/blog/${state.data.slug}`) },
  };
}

function day(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

/** One blog post, its comments, and the comment form — the old store's post page. */
export default async function BlogPostPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  const t = translator(normalizeLocale(locale));
  const { sent, error } = await searchParams;

  const state = await loadStoreData<BlogPostDetail>("blog-post", async ({ languageId, lang }) => {
    const post = await getBlogPost(slug, { languageId, lang });
    return post ? { status: "ready" as const, data: post } : { status: "empty" as const };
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
  if (state.status !== "ready") {
    notFound();
    return null;
  }

  const post = state.data;

  async function send(formData: FormData) {
    "use server";
    const text = (key: string) => String(formData.get(key) ?? "").trim();
    try {
      await postBlogComment(post.id, {
        name: text("name"),
        email: text("email"),
        comment: text("comment"),
        parentId: Number(text("parentId")) || 0,
      });
    } catch {
      revalidatePath(`/blog/${post.slug}`);
      const { redirect } = await import("next/navigation");
      redirect(`/blog/${post.slug}?error=1`);
    }
    revalidatePath(`/blog/${post.slug}`);
    const { redirect } = await import("next/navigation");
    redirect(`/blog/${post.slug}?sent=1`);
  }

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <nav className="text-xs text-muted">
        <LocaleLink href="/" className="hover:text-ink">{t("الصفحة الرئيسية")}</LocaleLink>
        <span className="px-1">/</span>
        <LocaleLink href="/blog" className="hover:text-ink">{t("المدونة")}</LocaleLink>
      </nav>

      <article className="mt-4">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{post.title}</h1>
        <p className="mt-2 text-xs text-muted" dir="ltr">{day(post.date)}</p>
        {post.categories.length > 0 ? (
          <p className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
            {post.categories.map((category) => (
              <LocaleLink key={category.id} href={`/blog?categoryId=${category.id}`} className="hover:text-ink">
                {category.name}
              </LocaleLink>
            ))}
          </p>
        ) : null}
        {post.image ? (
          <SafeImage
            src={productImageUrl(post.image)}
            alt={post.title}
            className="mt-4 w-full rounded-[var(--radius-card)] object-cover"
            fallbackClassName="mt-4 flex aspect-[16/9] w-full items-center justify-center rounded-[var(--radius-card)] bg-canvas"
          />
        ) : null}
        <div
          className="prose-store mt-6 space-y-4 text-sm leading-7 text-ink-soft"
          dangerouslySetInnerHTML={{ __html: post.body }}
        />
      </article>

      <section className="mt-10 border-t border-line pt-6">
        <h2 className="text-lg font-semibold text-ink">
          {t("التعليقات")} ({post.commentCount.toLocaleString("en-OM")})
        </h2>
        {post.comments.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t("مفيش تعليقات منشورة على المقال ده.")}</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {post.comments.map((comment) => (
              <li key={comment.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
                <p className="text-sm font-semibold text-ink">{comment.name}</p>
                <p className="text-xs text-muted" dir="ltr">{day(comment.date)}</p>
                <p className="mt-2 text-sm text-ink-soft">{comment.body}</p>
                {comment.replies.length > 0 ? (
                  <ul className="mt-3 space-y-3 border-s-2 border-line ps-4">
                    {comment.replies.map((reply) => (
                      <li key={reply.id}>
                        <p className="text-sm font-semibold text-ink">{reply.name}</p>
                        <p className="text-xs text-muted" dir="ltr">{day(reply.date)}</p>
                        <p className="mt-1 text-sm text-ink-soft">{reply.body}</p>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <form action={send} className="mt-6 space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h3 className="text-sm font-semibold text-ink">{t("اكتب تعليق")}</h3>
          {sent ? <p className="text-xs text-brand-700">{t("تم إرسال تعليقك، وهيظهر بعد موافقة الإدارة.")}</p> : null}
          {error ? <p className="text-xs text-accent-600">{t("تعذّر إرسال التعليق. جرّب تاني.")}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs text-muted">{t("الاسم")}</span>
              <input name="name" required minLength={2} maxLength={256} className={field} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted">{t("البريد الإلكتروني")}</span>
              <input name="email" type="email" required maxLength={256} className={field} dir="ltr" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-muted">{t("التعليق")}</span>
            <textarea name="comment" required minLength={2} maxLength={4000} rows={4} className={field} />
          </label>
          <button type="submit" className="rounded-[var(--radius-control)] bg-brand-700 px-4 py-2 text-sm text-white">
            {t("إرسال")}
          </button>
        </form>
      </section>
    </div>
  );
}
