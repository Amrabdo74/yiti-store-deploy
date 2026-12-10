import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { Skeleton } from "@/components/ui/skeleton";
import { INFO_PAGE_SLUGS, getInfoPage } from "@/content/pages";
import { loadStoreData, type LoadState } from "@/lib/catalog-load";
import { getCategoryTree } from "@/lib/queries/categories";
import type { CategoryNode } from "@/lib/queries/types";
import { footerLinks } from "@/lib/site";

export const metadata: Metadata = { title: "Site Map" };

export default function SitemapPage() {
  const pages = INFO_PAGE_SLUGS.map((slug) => getInfoPage(slug)).filter(
    (page): page is NonNullable<typeof page> => page !== null,
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: "الرئيسية", href: "/" }, { label: "Site Map" }]} />
      <h1 className="mt-5 text-2xl font-semibold text-ink sm:text-3xl">Site Map</h1>

      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <section>
          <h2 className="text-sm font-semibold text-ink">المتجر</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            <li><Link href="/" className="hover:text-brand-800">الرئيسية</Link></li>
            <li><Link href="/products" className="hover:text-brand-800">كل المنتجات</Link></li>
            <li><Link href="/search" className="hover:text-brand-800">البحث</Link></li>
            <li><Link href="/brands" className="hover:text-brand-800">Brands</Link></li>
          </ul>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-ink">الصفحات</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {pages.map((page) => (
              <li key={page.slug}>
                <Link href={`/${page.slug}`} className="hover:text-brand-800">{page.title}</Link>
              </li>
            ))}
            <li><Link href="/contact" className="hover:text-brand-800">Contact Us</Link></li>
            <li><Link href="/sitemap" className="hover:text-brand-800">Site Map</Link></li>
          </ul>
        </section>

        <section className="sm:col-span-2 lg:col-span-1">
          <h2 className="text-sm font-semibold text-ink">الأقسام</h2>
          <Suspense fallback={<Skeleton className="mt-3 h-40 w-full" />}>
            <CategoriesSection />
          </Suspense>
        </section>
      </div>

      <p className="mt-10 text-xs text-muted">
        صفحات المتجر: {footerLinks.length} — القائمة في الفوتر.
      </p>
    </div>
  );
}

async function CategoriesSection() {
  const state = await loadStoreData<CategoryNode[]>(
    "sitemap",
    async ({ languageId }): Promise<LoadState<CategoryNode[]>> => {
      const tree = await getCategoryTree({ languageId });
      return { status: "ready", data: tree };
    },
  );

  if (state.status !== "ready") {
    return (
      <div className="mt-3">
        <DataUnavailable section="الأقسام" />
      </div>
    );
  }

  return (
    <ul className="mt-3 space-y-2 text-sm text-ink-soft">
      {state.data.map((category) => (
        <li key={category.id}>
          <CategoryLink category={category} />
        </li>
      ))}
    </ul>
  );
}

function CategoryLink({ category }: { category: CategoryNode }) {
  return (
    <>
      <Link href={`/category/${category.id}`} className="hover:text-brand-800">
        {category.name}
      </Link>
      {category.children.length > 0 ? (
        <ul className="mt-1.5 space-y-1.5 ps-4 text-xs text-muted">
          {category.children.slice(0, 8).map((child) => (
            <li key={child.id}>
              <Link href={`/category/${child.id}`} className="hover:text-brand-800">
                {child.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
