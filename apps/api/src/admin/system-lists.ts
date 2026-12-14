import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The store's own system lists: installed modifications and the event hooks.
 *
 * A modification is a row the extension installer writes (name, author, version,
 * status); it is switched on and off here, never typed in, because its XML is
 * what the store actually runs. An event is a code with a trigger and an action,
 * and the old admin edits its status and sort order.
 */
export type ModificationRow = {
  id: number;
  name: string;
  author: string;
  version: string;
  status: boolean;
  dateAdded: string;
};

export type EventRow = { id: number; code: string; status: boolean; sortOrder: number };

/** The installer stores some authors and versions with HTML in them; the list shows the words. */
function plain(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function modificationRows(): Promise<ModificationRow[]> {
  const rows = await db.modification.findMany({
    select: { modification_id: true, name: true, author: true, version: true, status: true, date_added: true },
    orderBy: { modification_id: "asc" },
    take: 200,
  });
  return rows.map((row) => ({
    id: row.modification_id,
    name: plain(row.name),
    author: plain(row.author),
    version: plain(row.version),
    status: row.status,
    dateAdded: row.date_added.toISOString(),
  }));
}

export async function setModificationStatus(id: number, status: boolean): Promise<void> {
  const row = await db.modification.findUnique({ where: { modification_id: id }, select: { modification_id: true } });
  if (!row) throw apiError(404, "not_found", "التعديل مش موجود.");
  await db.modification.update({ where: { modification_id: id }, data: { status } });
}

export async function deleteModification(id: number): Promise<void> {
  await db.modification.delete({ where: { modification_id: id } });
}

export async function eventRows(): Promise<EventRow[]> {
  const rows = await db.event.findMany({
    select: { event_id: true, code: true, status: true, sort_order: true },
    orderBy: [{ sort_order: "asc" }, { event_id: "asc" }],
    take: 300,
  });
  return rows.map((row) => ({ id: row.event_id, code: row.code, status: row.status, sortOrder: row.sort_order }));
}

export async function createEvent(code: string, sortOrder = 0): Promise<number> {
  const row = await db.event.create({
    data: { code, trigger: "", action: "", status: true, sort_order: sortOrder },
    select: { event_id: true },
  });
  return row.event_id;
}

export async function updateEvent(id: number, input: { code?: string; status?: boolean; sortOrder?: number }): Promise<void> {
  const row = await db.event.findUnique({ where: { event_id: id }, select: { event_id: true } });
  if (!row) throw apiError(404, "not_found", "الحدث مش موجود.");
  await db.event.update({
    where: { event_id: id },
    data: {
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
    },
  });
}

export async function deleteEvent(id: number): Promise<void> {
  await db.event.delete({ where: { event_id: id } });
}

/** A cart left behind, one row per customer, as the old «السلات المتروكة» lists them. */
export type CartHistoryRow = {
  customerId: number;
  customer: string;
  email: string;
  phone: string;
  products: string;
  quantity: number;
};

export async function cartHistoryRows(): Promise<CartHistoryRow[]> {
  const carts = await db.cart.findMany({
    select: { customer_id: true, product_id: true, quantity: true },
    orderBy: { cart_id: "desc" },
    take: 2000,
  });

  const customerIds = [...new Set(carts.map((row) => row.customer_id).filter((id) => id > 0))];
  const productIds = [...new Set(carts.map((row) => row.product_id))];

  const [customers, products, names, language] = await Promise.all([
    customerIds.length
      ? db.customer.findMany({
          where: { customer_id: { in: customerIds } },
          select: { customer_id: true, firstname: true, lastname: true, email: true, telephone: true },
        })
      : [],
    productIds.length
      ? db.product.findMany({ where: { product_id: { in: productIds } }, select: { product_id: true } })
      : [],
    productIds.length
      ? db.productDescription.findMany({
          where: { product_id: { in: productIds } },
          select: { product_id: true, name: true, language_id: true },
        })
      : [],
    db.language.findFirst({ select: { language_id: true }, orderBy: { sort_order: "asc" } }),
  ]);

  const languageId = language?.language_id ?? 0;
  const productName = new Map<number, string>();
  for (const row of names) {
    if (!productName.has(row.product_id) || row.language_id === languageId) productName.set(row.product_id, row.name);
  }
  const customerById = new Map(customers.map((row) => [row.customer_id, row]));

  const grouped = new Map<number, CartHistoryRow>();
  for (const cart of carts) {
    const customer = customerById.get(cart.customer_id);
    if (!customer) continue; // a guest cart has no customer to show
    const label = `${productName.get(cart.product_id) ?? `منتج #${cart.product_id}`} × ${cart.quantity}`;
    const existing = grouped.get(cart.customer_id);
    if (existing) {
      existing.products = `${existing.products}، ${label}`;
      existing.quantity += cart.quantity;
    } else {
      grouped.set(cart.customer_id, {
        customerId: cart.customer_id,
        customer: `${customer.firstname} ${customer.lastname}`.trim(),
        email: customer.email,
        phone: customer.telephone,
        products: label,
        quantity: cart.quantity,
      });
    }
  }

  return [...grouped.values()].slice(0, 200);
}

/** A WhatsApp message the store sent or tried to send. */
export type WaclientHistoryRow = {
  id: number;
  phone: string;
  message: string;
  sendState: string;
  state: string;
  dateAdded: string;
};

export async function waclientHistoryRows(): Promise<WaclientHistoryRow[]> {
  const rows = await db.waclientHistory.findMany({
    select: {
      id: true,
      phone: true,
      message: true,
      message_text: true,
      status: true,
      message_status: true,
      date_added: true,
    },
    orderBy: { id: "desc" },
    take: 200,
  });
  return rows.map((row) => ({
    id: row.id,
    phone: row.phone,
    message: (row.message || row.message_text || "").slice(0, 200),
    sendState: row.message_status,
    state: row.status,
    dateAdded: row.date_added.toISOString(),
  }));
}

/** An extension type with the extensions the store has of it, as الاضافات lists them. */
export type ExtensionGroup = { type: string; label: string; items: { code: string; enabled: boolean }[] };

/** The type names the old admin prints, keyed by the value in oc_extension. */
const EXTENSION_TYPES = new Map<string, string>([
  ["analytics", "التحليلات"],
  ["captcha", "كلمة التحقق"],
  ["fraud", "مكافحة الاحتيال"],
  ["feed", "التغذية"],
  ["module", "موديول"],
  ["payment", "الدفع"],
  ["shipping", "الشحن"],
  ["theme", "القالب"],
  ["total", "الإجمالي"],
  ["other", "أخرى"],
]);

export async function extensionGroups(): Promise<ExtensionGroup[]> {
  const [rows, settings] = await Promise.all([
    db.extension.findMany({ select: { type: true, code: true }, orderBy: [{ type: "asc" }, { code: "asc" }] }),
    db.setting.findMany({
      where: { key: { endsWith: "_status" } },
      select: { code: true, key: true, value: true },
    }),
  ]);

  // An extension is on when its own "<type>_<code>_status" setting says 1.
  const enabled = new Set<string>();
  for (const row of settings) {
    if (row.value === "1") {
      const prefix = row.key.replace(/_status$/, "");
      enabled.add(`${row.code}:${prefix}`);
    }
  }

  const byType = new Map<string, { code: string; enabled: boolean }[]>();
  for (const row of rows) {
    const list = byType.get(row.type) ?? [];
    list.push({ code: row.code, enabled: enabled.has(`${row.type}:${row.type}_${row.code}`) || enabled.has(`${row.type}:${row.code}`) });
    byType.set(row.type, list);
  }

  return [...byType.entries()]
    .map(([type, items]) => ({ type, label: EXTENSION_TYPES.get(type) ?? type, items }))
    .sort((a, b) => a.label.localeCompare(b.label, "ar"));
}
