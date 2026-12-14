import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerBlogPostRequest, sellerSaveBlogPostRequest, sellerLanguagesRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../../admin/ui";

export const metadata: Metadata = { title: "مقال المدونة" };
export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

/** The old seller post form: image, SEO keyword, sort order, status, and a text block per language. */
export default async function SellerBlogPostPage({ params, searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { id } = await params;
  const { error } = await searchParams;
  const isNew = id === "new";

  let post: Awaited<ReturnType<typeof sellerBlogPostRequest>> | null = null;
  let languages: { id: number; name: string }[] = [];
  let failed = false;
  try {
    const langs = await sellerLanguagesRequest(token);
    languages = langs.items;
    if (!isNew) post = await sellerBlogPostRequest(token, id);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
    failed = true;
  }
  if (languages.length === 0) languages = [{ id: 1, name: "العربية" }];

  async function save(formData: FormData) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    const descriptions = languages.map((language) => ({
      languageId: language.id,
      title: String(formData.get(`title_${language.id}`) ?? ""),
      description: String(formData.get(`description_${language.id}`) ?? ""),
      metaTitle: String(formData.get(`meta_title_${language.id}`) ?? ""),
      metaKeyword: String(formData.get(`meta_keyword_${language.id}`) ?? ""),
      metaDescription: String(formData.get(`meta_description_${language.id}`) ?? ""),
      postTags: String(formData.get(`post_tags_${language.id}`) ?? ""),
    }));
    try {
      await sellerSaveBlogPostRequest(current, {
        ...(isNew ? {} : { id: Number(id) }),
        image: String(formData.get("image") ?? ""),
        sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
        status: formData.get("status") === "on",
        descriptions,
      });
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حفظ المقال.";
      redirect(`/seller/blog/${id}?error=${encodeURIComponent(message)}`);
    }
    redirect("/seller/blog");
  }

  const byLanguage = new Map((post?.descriptions ?? []).map((row) => [row.languageId, row]));

  return (
    <div className="space-y-4">
      <PageHeader
        title={isNew ? "مقال جديد" : `مقال ${post?.id ?? id}`}
        action={
          <Link href="/seller/blog" className={btnSecondary}>
            رجوع للمدونة
          </Link>
        }
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {failed ? <ErrorNote>تعذّر قراءة المقال الآن.</ErrorNote> : null}

      <form action={save} className="space-y-4">
        <div className="grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className={fieldLabel}>صورة</span>
            <input name="image" defaultValue={post?.image ?? ""} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>روابط السيو</span>
            <input name="keyword" defaultValue="" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input name="sortOrder" type="number" defaultValue={post?.sortOrder ?? 0} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>الحالة</span>
            <select name="status" defaultValue={post?.status === false ? "off" : "on"} className={input}>
              <option value="on">ممكّن</option>
              <option value="off">معطّل</option>
            </select>
          </label>
        </div>

        {languages.map((language) => {
          const text = byLanguage.get(language.id);
          return (
            <section key={language.id} className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <h2 className="text-sm font-semibold text-ink">{language.name}</h2>
              <label className="block">
                <span className={fieldLabel}>عنوان</span>
                <input name={`title_${language.id}`} defaultValue={text?.title ?? ""} className={input} />
              </label>
              <label className="block">
                <span className={fieldLabel}>وصف</span>
                <textarea name={`description_${language.id}`} defaultValue={text?.description ?? ""} rows={6} className={input} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={fieldLabel}>عنوان ميتا تاج</span>
                  <input name={`meta_title_${language.id}`} defaultValue={text?.metaTitle ?? ""} className={input} />
                </label>
                <label className="block">
                  <span className={fieldLabel}>كلمات ميتا تاج</span>
                  <input name={`meta_keyword_${language.id}`} defaultValue={text?.metaKeyword ?? ""} className={input} />
                </label>
                <label className="block">
                  <span className={fieldLabel}>وصف ميتا تاج</span>
                  <input name={`meta_description_${language.id}`} defaultValue={text?.metaDescription ?? ""} className={input} />
                </label>
                <label className="block">
                  <span className={fieldLabel}>الكلمات</span>
                  <input name={`post_tags_${language.id}`} defaultValue={text?.postTags ?? ""} className={input} />
                </label>
              </div>
            </section>
          );
        })}

        <button type="submit" className={btnPrimary}>
          حفظ
        </button>
      </form>
    </div>
  );
}
