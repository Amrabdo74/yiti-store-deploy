import type { Metadata } from "next";
import { translator } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/server";
import { HistoryPage } from "../_history-page";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: translator(await getLocale())("نقاط المكافآت") };
}

export default function Page() {
  return (
    <HistoryPage
      title="نقاط المكافآت"
      pick={(history) => history.rewardPoints}
      emptyTitle="مفيش نقاط لسه"
      emptyBody="أول ما تجمع نقاط من مشترياتك هتظهر هنا."
    />
  );
}
