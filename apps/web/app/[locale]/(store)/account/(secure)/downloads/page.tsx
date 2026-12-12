import type { Metadata } from "next";
import { translator } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/server";
import { HistoryPage } from "../_history-page";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: translator(await getLocale())("التنزيلات") };
}

export default function Page() {
  return (
    <HistoryPage
      title="التنزيلات"
      pick={(history) => history.downloads}
      emptyTitle="مفيش تنزيلات"
      emptyBody="المنتجات اللي بتتحمّل هتظهر هنا بعد الشراء."
    />
  );
}
