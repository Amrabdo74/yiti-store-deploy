import { STORE_NAME_SHORT } from "@yiti/shared";
import { db } from "../common/db";

export type ShippingQuote = {
  enabled: boolean;
  code: string;
  title: string;
  /** Cost in rials, as the store configured it. */
  cost: number;
};

/**
 * The store's own flat shipping rate, read from its settings rather than
 * hardcoded: the old checkout quotes exactly one method (flat.flat) and the
 * rate lives in oc_setting. A store that has it switched off quotes nothing,
 * so the order total stays the subtotal.
 */
export async function getFlatShippingQuote(languageId: number): Promise<ShippingQuote> {
  const [rows, store] = await Promise.all([
    db.setting.findMany({
      where: { code: "shipping_flat" },
      select: { key: true, value: true },
    }),
    db.store.findFirst({ select: { name: true } }),
  ]);

  const values = new Map(rows.map((row) => [row.key, row.value]));
  const enabled = values.get("shipping_flat_status") === "1";
  const cost = Number(values.get("shipping_flat_cost") ?? "0");
  // The module stores its label per language under a suffixed key; the exact
  // suffix differs between module versions, so the row for this language wins
  // and any other title row is the fallback.
  const titleKeys = [...values.keys()].filter((key) => /^shipping_flat_title/.test(key));
  const rawTitle =
    values.get(`shipping_flat_title_${languageId}`) ??
    values.get("shipping_flat_title") ??
    (titleKeys.length > 0 ? values.get(titleKeys[0]) : undefined) ??
    "";
  // The store never set a shipping title, and an empty string is not nullish, so
  // it is trimmed here: an empty title would print as " بواسطة يتي" with nothing
  // before the word.
  const title = rawTitle.trim() || "الشحن";

  // The old checkout prints the method as "<title> بواسطة <store>"
  // ("شحن بواسطة يتي"), so the same shape is kept here.
  // oc_store is empty in this installation (as it is in the old store), so the
  // store name falls back to the store's own short name instead of dropping
  // the "بواسطة" part of the label.
  const storeName = store?.name?.trim() || STORE_NAME_SHORT;
  const label = storeName !== "" && !title.includes("بواسطة") ? `${title} بواسطة ${storeName}` : title;

  if (!enabled || !Number.isFinite(cost) || cost <= 0) {
    return { enabled: false, code: "flat.flat", title: label, cost: 0 };
  }

  return { enabled: true, code: "flat.flat", title: label, cost };
}
