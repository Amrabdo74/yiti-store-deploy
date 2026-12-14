import { db } from "../common/db";

/**
 * The currencies the store can price in.
 *
 * The old admin's currency editor: the title, the three-letter code, the two
 * symbols, how many decimals to show, the conversion value against the store's
 * default currency, and whether the currency is offered. The value of the
 * default currency is 1 and is never edited from here.
 */

export type AdminCurrency = {
  id: number;
  title: string;
  code: string;
  symbolLeft: string;
  symbolRight: string;
  decimalPlace: string;
  value: number;
  status: boolean;
  dateModified: string;
  orderCount: number;
};

export type CurrencyInput = {
  title: string;
  code: string;
  symbolLeft: string;
  symbolRight: string;
  decimalPlace: string;
  value: number;
  status: boolean;
};

export async function listCurrencies(): Promise<AdminCurrency[]> {
  const [rows, orders] = await Promise.all([
    db.currency.findMany({ orderBy: { title: "asc" } }),
    db.order.groupBy({ by: ["currency_id"], _count: { order_id: true } }),
  ]);
  const orderById = new Map(orders.map((row) => [row.currency_id, row._count.order_id]));
  return rows.map((row) => ({
    id: row.currency_id,
    title: row.title,
    code: row.code,
    symbolLeft: row.symbol_left,
    symbolRight: row.symbol_right,
    decimalPlace: row.decimal_place,
    value: row.value,
    status: row.status,
    dateModified: row.date_modified.toISOString(),
    orderCount: orderById.get(row.currency_id) ?? 0,
  }));
}

export async function createCurrency(input: CurrencyInput): Promise<number> {
  const created = await db.currency.create({
    data: {
      title: input.title,
      code: input.code.toUpperCase(),
      symbol_left: input.symbolLeft,
      symbol_right: input.symbolRight,
      decimal_place: input.decimalPlace,
      value: input.value,
      status: input.status,
      date_modified: new Date(),
    },
    select: { currency_id: true },
  });
  return created.currency_id;
}

export async function updateCurrency(id: number, input: CurrencyInput): Promise<void> {
  await db.currency.update({
    where: { currency_id: id },
    data: {
      title: input.title,
      code: input.code.toUpperCase(),
      symbol_left: input.symbolLeft,
      symbol_right: input.symbolRight,
      decimal_place: input.decimalPlace,
      value: input.value,
      status: input.status,
      date_modified: new Date(),
    },
  });
}

export async function deleteCurrency(id: number): Promise<void> {
  const used = await db.order.count({ where: { currency_id: id } });
  if (used > 0) throw new Error("currency-in-use");
  await db.currency.delete({ where: { currency_id: id } });
}

/** What the storefront needs: the enabled currencies and their rates. */
export type StoreCurrency = {
  code: string;
  title: string;
  symbolLeft: string;
  symbolRight: string;
  decimalPlace: number;
  value: number;
};

/**
 * The storefront's currencies, in the old store's own order.
 *
 * The rates are the old `oc_currency` values carried over unchanged: OMR is the
 * base (value 1) with three decimals and its code after the number, while USD and
 * SAR multiply it and print their symbol first. Disabled rows (the old Euro) stay
 * off the storefront.
 */
export async function listStoreCurrencies(): Promise<StoreCurrency[]> {
  const rows = await db.currency.findMany({
    where: { status: true },
    orderBy: { currency_id: "asc" },
    select: {
      code: true,
      title: true,
      symbol_left: true,
      symbol_right: true,
      decimal_place: true,
      value: true,
    },
  });
  return rows.map((row) => ({
    code: row.code,
    title: row.title.trim(),
    symbolLeft: row.symbol_left,
    symbolRight: row.symbol_right,
    decimalPlace: Number(row.decimal_place) || 2,
    value: row.value,
  }));
}
