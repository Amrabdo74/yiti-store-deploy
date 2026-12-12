import type { Metadata } from "next";
import { translator } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/server";
import { HistoryPage } from "../_history-page";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: translator(await getLocale())("المعاملات") };
}

export default function Page() {
  return (
    <HistoryPage
      title="المعاملات"
      pick={(history) => history.transactions}
      emptyTitle="مفيش معاملات لسه"
      emptyBody="أي مبلغ يتضاف أو يتخصم من رصيدك هيظهر هنا."
    />
  );
}
