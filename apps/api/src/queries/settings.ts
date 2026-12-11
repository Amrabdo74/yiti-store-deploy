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
  const rows = await db.setting.findMany({
    where: { code: "shipping_flat" },
    select: { key: true, value: true },
  });

  const values = new Map(rows.map((row) => [row.key, row.value]));
  const enabled = values.get("shipping_flat_status") === "1";
  const cost = Number(values.get("shipping_flat_cost") ?? "0");
  // The module stores its label per language under a suffixed key; the exact
  // suffix differs between module versions, so the row for this language wins
  // and any other title row is the fallback.
  const titleKeys = [...values.keys()].filter((key) => /^shipping_flat_title/.test(key));
  const title =
    values.get(`shipping_flat_title_${languageId}`) ??
    values.get("shipping_flat_title") ??
    (titleKeys.length > 0 ? values.get(titleKeys[0]) : undefined) ??
    // The module keeps no title row here; this is the label the old checkout
    // quotes for the same method ("شحن بواسطة يتي").
    "شحن بواسطة يتي";

  if (!enabled || !Number.isFinite(cost) || cost <= 0) {
    return { enabled: false, code: "flat.flat", title, cost: 0 };
  }

  return { enabled: true, code: "flat.flat", title, cost };
}
