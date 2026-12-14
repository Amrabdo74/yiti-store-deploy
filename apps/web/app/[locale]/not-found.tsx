import { LocaleLink } from "@/lib/i18n/link";
import { buttonClasses } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import { loadStoreData } from "@/lib/catalog-load";
import { getTopLevelCategories, type TopCategory } from "@/lib/api/categories";
import { apiFetch } from "@/lib/api/client";
import { logFailure } from "@/lib/log";

// It reads the category list, so it is rendered per request rather than frozen at build time.
export const instant = false;

/**
 * The page a visitor lands on when a link is wrong.
 *
 * The old store's own 404 (`error/not_found_404.twig` with the page404 module): the breadcrumb,
 * the heading and the same sentence as a paragraph, the shop's categories as a square list, a
 * «متابعة →» button back to the front page, and the 404 picture beside them. Same words, same
 * order, same two columns.
 */
export default async function NotFound() {
  const t = await getT();
  const state = await loadStoreData<TopCategory[]>("notfound:categories", async ({ languageId, lang }) => {
    const categories = await getTopLevelCategories(languageId, lang);
    return categories.length > 0 ? { status: "ready", data: categories } : { status: "empty" };
  });
  const categories = state.status === "ready" ? state.data : [];

  // The old page's picture, from the same setting its 404 module used. Empty, or a value that
  // points at nothing, draws nothing rather than a broken image.
  let picture = "";
  try {
    picture = (await apiFetch<{ image: string }>("/api/store/page404-image")).image;
  } catch (error) {
    logFailure("notfound:picture", error);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <nav aria-label={t("مسار التنقل")} className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted">
        <LocaleLink href="/" className="hover:text-ink">
          {t("الصفحة الرئيسية")}
        </LocaleLink>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className={picture ? "" : "lg:col-span-2"}>
          <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("الصفحة المطلوبة لا يمكن العثور عليها !")}</h1>
          <p className="mt-4 text-sm leading-7 text-ink-soft">{t("الصفحة المطلوبة لا يمكن العثور عليها !")}</p>
          {categories.length > 0 ? (
            <ul className="mt-5 list-square space-y-1 ps-5 text-sm text-ink-soft [list-style-type:square]">
              {categories.map((category) => (
                <li key={category.id}>
                  <LocaleLink href={`/category/${category.id}`} className="hover:text-brand-700">
                    {category.name}
                  </LocaleLink>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-6 flex justify-end">
            <LocaleLink href="/" className={buttonClasses()}>
              {t("متابعة")} &rarr;
            </LocaleLink>
          </div>
        </div>
        {picture ? (
          <div className="hidden items-start justify-center lg:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/image/${picture}`} alt="" className="h-auto w-full max-w-sm" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
