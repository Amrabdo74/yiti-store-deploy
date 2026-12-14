import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminBlogCreate, adminBlogPost, adminBlogRows, adminBlogUpdate, adminState } from "@/lib/api/admin";
import { btnPrimary, btnSecondary, fieldLabel, input } from "../../ui";

export const metadata: Metadata = { title: "تحرير مقال" };
export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

/**
 * One blog post, field for field as the old admin's form: title, body and the meta
 * fields for every shop language, the picture, the categories it is filed under, and
 * the two switches the old form carries (published, comments allowed).
 */
export default async function AdminBlogPostPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const { error } = await searchParams;
  const isNew = id === "new";
  const postId = Number(id) || 0;

  let post: Awaited<ReturnType<typeof adminBlogPost>>["post"] | null = null;
  let categories: { id: number; name: string }[] = [];
  try {
    if (isNew) {
      categories = (await adminBlogRows()).categories;
    } else {
      const loaded = await adminBlogPost(postId);
      post = loaded.post;
      categories = loaded.categories;
    }
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    if (failure instanceof ApiError && failure.status === 404) redirect("/admin/blog");
    throw failure;
  }

  async function save(formData: FormData) {
    "use server";
    const text = (key: string) => String(formData.get(key) ?? "");
    const languageIds = [...formData.entries()]
      .filter(([key]) => /^name_\d+$/.test(key))
      .map(([key]) => Number(key.slice(5)))
      .filter((value) => Number.isInteger(value) && value > 0);
    const payload = {
      image: text("image").trim(),
      status: formData.get("status") === "on",
      comments: formData.get("comments") === "on",
      sortOrder: Number(text("sortOrder")) || 0,
      names: languageIds.map((languageId) => ({ languageId, name: text(`name_${languageId}`) })),
      bodies: languageIds.map((languageId) => ({ languageId, description: text(`body_${languageId}`) })),
      metas: languageIds.map((languageId) => ({
        languageId,
        metaTitle: text(`metaTitle_${languageId}`),
        metaKeywords: text(`metaKeywords_${languageId}`),
        metaDescription: text(`metaDescription_${languageId}`),
        keyword: text(`keyword_${languageId}`),
        tags: text(`tags_${languageId}`),
      })),
      categoryIds: formData.getAll("categoryIds").map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0),
    };
    // The redirects stay outside the try: redirect() throws its own signal, and a
    // catch around it turns a successful save into an error page.
    let createdId = 0;
    try {
      if (isNew) {
        const created = await adminBlogCreate(payload);
        createdId = created.id;
      } else {
        await adminBlogUpdate(postId, payload);
      }
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
      if (failure instanceof ApiError && failure.status === 400) redirect(`/admin/blog/${id}?error=name`);
      redirect(`/admin/blog/${id}?error=1`);
    }
    revalidatePath("/admin/blog");
    revalidatePath("/blog");
    redirect(isNew ? `/admin/blog/${createdId}?error=` : "/admin/blog?ok=saved");
  }

  const languageIds = post ? post.names.map((row) => row.languageId) : [1, 2];
  const sortedLanguages = [...languageIds].sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-ink">{isNew ? "إضافة مقال" : "تحرير مقال"}</h1>
        <Link href="/admin/blog" className={btnSecondary}>
          رجوع
        </Link>
      </div>
      {error === "name" ? <p className="text-xs text-accent-600">اسم المقال مطلوب.</p> : null}
      {error && error !== "name" ? <p className="text-xs text-accent-600">تعذّر حفظ المقال.</p> : null}

      <form action={save} className="space-y-4">
        {sortedLanguages.map((languageId) => {
          const name = post?.names.find((row) => row.languageId === languageId)?.name ?? "";
          const body = post?.bodies.find((row) => row.languageId === languageId)?.description ?? "";
          const meta = post?.metas.find((row) => row.languageId === languageId);
          const label = languageId === 2 ? "العربية" : languageId === 1 ? "English" : `#${languageId}`;
          return (
            <fieldset key={languageId} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <legend className="px-1 text-sm font-semibold text-ink">{label}</legend>
              <label className="block space-y-1">
                <span className={fieldLabel}>العنوان</span>
                <input name={`name_${languageId}`} defaultValue={name} className={input} maxLength={256} />
              </label>
              <label className="block space-y-1">
                <span className={fieldLabel}>النص</span>
                <textarea name={`body_${languageId}`} defaultValue={body} rows={8} className={input} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className={fieldLabel}>عنوان الميتا</span>
                  <input name={`metaTitle_${languageId}`} defaultValue={meta?.metaTitle ?? ""} className={input} maxLength={256} />
                </label>
                <label className="block space-y-1">
                  <span className={fieldLabel}>كلمات الميتا</span>
                  <input name={`metaKeywords_${languageId}`} defaultValue={meta?.metaKeywords ?? ""} className={input} maxLength={256} />
                </label>
                <label className="block space-y-1">
                  <span className={fieldLabel}>وصف الميتا</span>
                  <input name={`metaDescription_${languageId}`} defaultValue={meta?.metaDescription ?? ""} className={input} maxLength={256} />
                </label>
                <label className="block space-y-1">
                  <span className={fieldLabel}>الكلمة المفتاحية (الرابط)</span>
                  <input name={`keyword_${languageId}`} defaultValue={meta?.keyword ?? ""} className={input} dir="ltr" maxLength={256} />
                </label>
                <label className="block space-y-1">
                  <span className={fieldLabel}>الوسوم</span>
                  <input name={`tags_${languageId}`} defaultValue={meta?.tags ?? ""} className={input} maxLength={256} />
                </label>
              </div>
            </fieldset>
          );
        })}

        <div className="grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={fieldLabel}>الصورة</span>
            <input name="image" defaultValue={post?.image ?? ""} className={input} dir="ltr" maxLength={256} />
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input name="sortOrder" type="number" defaultValue={post?.sortOrder ?? 0} className={input} dir="ltr" />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="status" defaultChecked={post ? post.status : true} className="size-4" />
            منشور
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="comments" defaultChecked={post ? post.comments : true} className="size-4" />
            السماح بالتعليقات
          </label>
          <div className="sm:col-span-2 space-y-2">
            <span className={fieldLabel}>الأقسام</span>
            <div className="flex flex-wrap gap-3">
              {categories.map((category) => (
                <label key={category.id} className="flex items-center gap-2 text-sm text-ink-soft">
                  <input
                    type="checkbox"
                    name="categoryIds"
                    value={category.id}
                    defaultChecked={post?.categories.some((row) => row.id === category.id) ?? false}
                    className="size-4"
                  />
                  {category.name}
                </label>
              ))}
            </div>
          </div>
        </div>

        <button type="submit" className={btnPrimary}>
          حفظ
        </button>
      </form>
    </div>
  );
}
