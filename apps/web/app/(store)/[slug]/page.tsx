import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfoPageView } from "@/components/store/info-page-view";
import { INFO_PAGE_SLUGS, getInfoPage } from "@/content/pages";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return INFO_PAGE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getInfoPage((await params).slug);
  return page ? { title: page.title } : { title: "صفحة" };
}

export default async function InformationPage({ params }: Props) {
  const page = getInfoPage((await params).slug);
  if (!page) notFound();
  return <InfoPageView page={page} />;
}
