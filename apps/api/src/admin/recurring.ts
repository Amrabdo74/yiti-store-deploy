import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * Recurring payment profiles and the orders that use them.
 *
 * A profile (oc_recurring) is a name, a price and a billing rhythm; an order
 * that was sold on a profile carries its own copy in oc_order_recurring, which
 * is what the old admin lists as «طلبات المدفوعات المتكررة». The copy is not
 * joined back to the profile: a profile edited later must not rewrite what a
 * customer already agreed to.
 */
export type RecurringRow = {
  id: number;
  name: string;
  sortOrder: number;
  price: number;
  frequency: string;
  duration: number;
  cycle: number;
  status: boolean;
};

export type OrderRecurringRow = {
  id: number;
  orderId: number;
  reference: string;
  customer: string;
  statusName: string;
  dateStart: string;
};

/** The rhythm the old admin shows, spelled the way the store reads it. */
const FREQUENCIES = new Map<string, string>([
  ["day", "يوم"],
  ["week", "أسبوع"],
  ["semi_month", "نصف شهر"],
  ["month", "شهر"],
  ["year", "سنة"],
]);

export function frequencyLabel(value: string): string {
  return FREQUENCIES.get(value) ?? value;
}

/** The status codes oc_order_recurring carries, in words. */
const ORDER_STATUS = new Map<number, string>([
  [0, "غير نشط"],
  [1, "نشط"],
  [2, "ملغي"],
  [3, "موقوف"],
  [4, "منتهي"],
  [5, "معلّق"],
]);

async function defaultLanguage(): Promise<number> {
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { sort_order: "asc" } });
  if (!first) throw new Error("no language");
  return first.language_id;
}

export async function recurringRows(): Promise<RecurringRow[]> {
  const languageId = await defaultLanguage();
  const [profiles, names] = await Promise.all([
    db.recurring.findMany({
      select: {
        recurring_id: true,
        price: true,
        frequency: true,
        duration: true,
        cycle: true,
        status: true,
        sort_order: true,
      },
      orderBy: [{ sort_order: "asc" }, { recurring_id: "asc" }],
    }),
    db.recurringDescription.findMany({ select: { recurring_id: true, name: true, language_id: true } }),
  ]);

  const nameById = new Map<number, string>();
  for (const row of names) {
    if (!nameById.has(row.recurring_id) || row.language_id === languageId) nameById.set(row.recurring_id, row.name);
  }

  return profiles.map((profile) => ({
    id: profile.recurring_id,
    name: nameById.get(profile.recurring_id) ?? "",
    sortOrder: profile.sort_order,
    price: Number(profile.price),
    frequency: profile.frequency,
    duration: profile.duration,
    cycle: profile.cycle,
    status: profile.status === 1,
  }));
}

export async function createRecurring(name: string, sortOrder = 0): Promise<number> {
  const languageId = await defaultLanguage();
  const profile = await db.recurring.create({
    data: {
      price: 0,
      frequency: "month",
      duration: 1,
      cycle: 1,
      trial_status: 0,
      trial_price: 0,
      trial_frequency: "month",
      trial_duration: 0,
      trial_cycle: 0,
      status: 1,
      sort_order: sortOrder,
    },
    select: { recurring_id: true },
  });
  await db.recurringDescription.create({
    data: { recurring_id: profile.recurring_id, language_id: languageId, name },
  });
  return profile.recurring_id;
}

export async function updateRecurring(
  id: number,
  input: { name?: string; sortOrder?: number; status?: boolean },
): Promise<void> {
  const languageId = await defaultLanguage();
  const row = await db.recurring.findUnique({ where: { recurring_id: id }, select: { recurring_id: true } });
  if (!row) throw apiError(404, "not_found", "المدفوعات المتكررة مش موجودة.");
  if (input.sortOrder !== undefined || input.status !== undefined) {
    await db.recurring.update({
      where: { recurring_id: id },
      data: {
        ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
        ...(input.status !== undefined ? { status: input.status ? 1 : 0 } : {}),
      },
    });
  }
  if (input.name !== undefined) {
    await db.recurringDescription.upsert({
      where: { recurring_id_language_id: { recurring_id: id, language_id: languageId } },
      create: { recurring_id: id, language_id: languageId, name: input.name },
      update: { name: input.name },
    });
  }
}

export async function deleteRecurring(id: number): Promise<void> {
  const used = await db.orderRecurring.count({ where: { recurring_id: id } });
  if (used > 0) throw apiError(409, "recurring_in_use", "الملف مستخدم في طلبات، مش هينفع يتمسح.");
  await db.$transaction([
    db.recurringDescription.deleteMany({ where: { recurring_id: id } }),
    db.recurring.delete({ where: { recurring_id: id } }),
  ]);
}

export async function orderRecurringRows(): Promise<OrderRecurringRow[]> {
  const rows = await db.orderRecurring.findMany({
    select: {
      order_recurring_id: true,
      order_id: true,
      reference: true,
      status: true,
      date_added: true,
    },
    orderBy: { order_recurring_id: "desc" },
    take: 100,
  });

  const orderIds = [...new Set(rows.map((row) => row.order_id))];
  const orders = orderIds.length
    ? await db.order.findMany({
        where: { order_id: { in: orderIds } },
        select: { order_id: true, customer_id: true },
      })
    : [];
  const customerByOrder = new Map(orders.map((row) => [row.order_id, row.customer_id]));

  const customerIds = [...new Set(orders.map((row) => row.customer_id))];
  const customers = customerIds.length
    ? await db.customer.findMany({
        where: { customer_id: { in: customerIds } },
        select: { customer_id: true, firstname: true, lastname: true },
      })
    : [];
  const customerName = new Map(
    customers.map((row) => [row.customer_id, `${row.firstname} ${row.lastname}`.trim()]),
  );

  return rows.map((row) => ({
    id: row.order_recurring_id,
    orderId: row.order_id,
    reference: row.reference,
    customer: customerName.get(customerByOrder.get(row.order_id) ?? 0) ?? "",
    statusName: ORDER_STATUS.get(row.status) ?? String(row.status),
    dateStart: row.date_added.toISOString(),
  }));
}
