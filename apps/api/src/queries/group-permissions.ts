import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * Which customer group may use which payment or shipping method.
 *
 * The old store keeps this as one setting per method: the key
 * `<type>_<code>_customer_group_id` holds the group ids that are allowed. The
 * value is written back in the shape it was found in, so a store that keeps a
 * JSON array keeps a JSON array and nothing else about the method is touched.
 *
 * A method with no such row is shown but not editable: the row is part of the
 * method's own settings, and inventing one would change how the method behaves
 * everywhere, not only for this group.
 */
export type GroupPermissionRow = {
  code: string;
  type: "payment" | "shipping";
  name: string;
  groups: number[];
  editable: boolean;
};

const NAMES: Record<string, string> = {
  cod: "الدفع عند الاستلام",
  thawani: "ثواني",
  flat: "شحن بسعر ثابت",
  free: "شحن مجاني",
  pickup: "استلام من المتجر",
  weight: "شحن حسب الوزن",
  bank_transfer: "تحويل بنكي",
  paypal: "باي بال",
};

function parseGroups(raw: string | undefined): { groups: number[]; editable: boolean } {
  // No row yet is not a broken row: the setting is created on the first save,
  // exactly as the old admin's own settings form creates it.
  if (raw === undefined) return { groups: [], editable: true };
  const text = raw.trim();
  if (text === "") return { groups: [], editable: true };
  if (text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (Array.isArray(parsed)) {
        return { groups: parsed.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0), editable: true };
      }
    } catch {
      return { groups: [], editable: false };
    }
  }
  if (/^[\d,\s]+$/.test(text)) {
    return { groups: text.split(",").map((value) => Number(value.trim())).filter((value) => Number.isInteger(value) && value > 0), editable: true };
  }
  return { groups: [], editable: false };
}

export async function listGroupPermissions(): Promise<{
  groups: { id: number; name: string }[];
  rows: GroupPermissionRow[];
}> {
  const [extensions, settings, groupRows, descriptions, languages] = await Promise.all([
    db.extension.findMany({ where: { type: { in: ["payment", "shipping"] } }, orderBy: [{ type: "asc" }, { code: "asc" }] }),
    db.setting.findMany({ where: { store_id: 0 }, select: { key: true, value: true } }),
    db.customerGroup.findMany({ orderBy: [{ sort_order: "asc" }, { customer_group_id: "asc" }] }),
    db.customerGroupDescription.findMany({ select: { customer_group_id: true, language_id: true, name: true } }),
    db.language.findMany({ select: { language_id: true, code: true }, orderBy: { sort_order: "asc" } }),
  ]);

  const arabic = languages.find((row) => row.code === "ar")?.language_id ?? languages[0]?.language_id ?? 1;
  const nameOf = new Map<number, string>();
  for (const row of descriptions) {
    if (row.language_id === arabic) nameOf.set(row.customer_group_id, row.name);
  }
  for (const row of descriptions) {
    if (!nameOf.has(row.customer_group_id)) nameOf.set(row.customer_group_id, row.name);
  }

  const values = new Map(settings.map((row) => [row.key, row.value]));
  const seen = new Set<string>();
  const rows: GroupPermissionRow[] = [];

  for (const extension of extensions) {
    const type = extension.type === "shipping" ? "shipping" : "payment";
    const code = `${type}_${extension.code}`;
    if (seen.has(code)) continue;
    seen.add(code);
    const parsed = parseGroups(values.get(`${code}_customer_group_id`));
    rows.push({
      code,
      type,
      name: NAMES[extension.code] ?? extension.code,
      groups: parsed.groups,
      editable: parsed.editable,
    });
  }

  return {
    groups: groupRows.map((group) => ({ id: group.customer_group_id, name: nameOf.get(group.customer_group_id) ?? `#${group.customer_group_id}` })),
    rows,
  };
}

export async function setGroupPermission(code: string, groupIds: number[]): Promise<void> {
  const match = /^(payment|shipping)_([a-z0-9_]+)$/.exec(code);
  if (!match) throw apiError(400, "invalid_code", "طريقة الدفع أو الشحن غير معروفة.");

  const key = `${code}_customer_group_id`;
  const clean = Array.from(new Set(groupIds.filter((id) => Number.isInteger(id) && id > 0)));

  const existing = await db.setting.findFirst({ where: { store_id: 0, key }, select: { setting_id: true, value: true } });
  if (!existing) {
    // The first time a group is ticked the setting is created, in the shape the
    // old admin writes an array setting: JSON, marked serialized. Nothing else
    // about the method is written, so its other settings stay exactly as they are.
    await db.setting.create({
      data: {
        store_id: 0,
        code,
        key,
        value: JSON.stringify(clean.map((id) => String(id))),
        serialized: true,
      },
    });
    return;
  }

  const current = parseGroups(existing.value);
  if (!current.editable) {
    throw apiError(409, "unreadable_setting", "شكل الإعداد الحالي مش مقروء، مش هعدله عشان ما يبوظش.");
  }

  const value = existing.value.trim().startsWith("[")
    ? JSON.stringify(clean.map((id) => String(id)))
    : clean.join(",");

  await db.setting.update({ where: { setting_id: existing.setting_id }, data: { value } });
}
