import { db } from "../common/db";
import { apiError } from "../common/errors";
import { statusExists } from "../queries/admin";

/**
 * The store settings the admin screen owns.
 *
 * Only these keys are readable or writable here, and each one is checked by its
 * own kind before it is stored: the payment keys are never written or returned,
 * only reported as present. Everything lives in oc_setting, the table the old
 * admin and the storefront both read, so a change takes effect on the next
 * request with no restart.
 */
export type SettingKind = "flag" | "text" | "money" | "status" | "statuses" | "mode" | "reference";

type Definition = { code: string; key: string; kind: SettingKind };

export const DEFINITIONS: Definition[] = [
  { code: "shipping_flat", key: "shipping_flat_status", kind: "flag" },
  { code: "shipping_flat", key: "shipping_flat_title", kind: "text" },
  { code: "shipping_flat", key: "shipping_flat_cost", kind: "money" },
  { code: "payment_thawani", key: "payment_thawani_status", kind: "flag" },
  { code: "payment_thawani", key: "payment_thawani_test", kind: "mode" },
  { code: "payment_thawani", key: "payment_thawani_order_status_id", kind: "status" },
  { code: "config", key: "config_invoice_prefix", kind: "text" },
  { code: "config", key: "config_complete_status", kind: "statuses" },
  { code: "config", key: "config_return_status_id", kind: "reference" },
  { code: "config", key: "config_cancel_status_id", kind: "status" },
];

/**
 * The cards the screen is split into. A save carries its card's name, and the
 * keys of that card are the only ones it may write: a screen bug that posts an
 * untouched card can never blank it, and a key from another card is refused
 * instead of silently saved.
 */
export const GROUPS: Record<string, string[]> = {
  shipping: ["shipping_flat_status", "shipping_flat_title", "shipping_flat_cost"],
  payment: ["payment_thawani_status", "payment_thawani_test", "payment_thawani_order_status_id"],
  invoice: ["config_invoice_prefix", "config_complete_status"],
  statuses: ["config_return_status_id", "config_cancel_status_id"],
};

/** The cancel status, read from the store's settings with the old variable as a fallback. */
export async function cancelStatusId(): Promise<number | null> {
  const row = await db.setting.findFirst({
    where: { code: "config", key: "config_cancel_status_id", store_id: 0 },
    select: { value: true },
  });
  const fromSetting = Number(row?.value ?? "");
  if (Number.isInteger(fromSetting) && fromSetting > 0) return fromSetting;
  const fromEnv = Number(process.env.ORDER_CANCEL_STATUS_ID ?? "");
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : null;
}

export type SettingsSnapshot = {
  values: Record<string, string>;
  keys: { secretKey: boolean; publishableKey: boolean };
};

export async function readSettings(): Promise<SettingsSnapshot> {
  const rows = await db.setting.findMany({
    where: { store_id: 0, code: { in: [...new Set([...DEFINITIONS.map((d) => d.code), "payment_thawani"])] } },
    select: { code: true, key: true, value: true },
  });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  const values: Record<string, string> = {};
  for (const definition of DEFINITIONS) {
    values[definition.key] = byKey.get(definition.key) ?? "";
  }
  return {
    values,
    // Presence only: the key itself is never read out of the database here.
    keys: {
      secretKey: (byKey.get("payment_thawani_secret_key") ?? "") !== "",
      publishableKey: (byKey.get("payment_thawani_publishable_key") ?? "") !== "",
    },
  };
}

const TEXT_MAX = 255;
const MONEY_MAX = 1_000_000;

function cleanText(key: string, value: unknown): string {
  if (typeof value !== "string") {
    throw apiError(400, "invalid_setting", `قيمة ${key} مش نص.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > TEXT_MAX) {
    throw apiError(400, "invalid_setting", `قيمة ${key} أطول من المسموح.`);
  }
  return trimmed;
}

function cleanMoney(key: string, value: unknown): string {
  const number = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isFinite(number) || number < 0 || number > MONEY_MAX) {
    throw apiError(400, "invalid_setting", `قيمة ${key} لازم تكون رقم من صفر لـ${MONEY_MAX}.`);
  }
  return number.toFixed(3);
}

function cleanFlag(key: string, value: unknown): string {
  if (value === true || value === "1" || value === 1) return "1";
  if (value === false || value === "0" || value === 0) return "0";
  throw apiError(400, "invalid_setting", `قيمة ${key} لازم تكون مفعّل أو مقفول.`);
}

function cleanMode(key: string, value: unknown): string {
  // The old store stores "production" for the live gateway; both words mean the
  // same thing here, and the reader treats anything other than "uat" as live.
  if (value === "uat" || value === "live" || value === "production") return value;
  throw apiError(400, "invalid_setting", `قيمة ${key} لازم تكون uat أو live.`);
}

/** A positive id from another table (a return status), stored as it is. */
function cleanReference(key: string, value: unknown): string {
  const text = String(value ?? "").trim();
  if (text === "") return "";
  const id = Number(text);
  if (!Number.isInteger(id) || id <= 0) {
    throw apiError(400, "invalid_setting", `قيمة ${key} لازم تكون رقم صحيح.`);
  }
  return String(id);
}

async function cleanStatus(key: string, value: unknown, languageId: number): Promise<string> {
  const text = String(value ?? "").trim();
  if (text === "") return "";
  const id = Number(text);
  if (!Number.isInteger(id) || id <= 0) {
    throw apiError(400, "invalid_setting", `قيمة ${key} لازم تكون رقم حالة صحيح.`);
  }
  if (!(await statusExists(id, languageId))) {
    throw apiError(400, "unknown_status", "الحالة المختارة مش معرّفة في المتجر.");
  }
  return String(id);
}

async function cleanStatuses(key: string, value: unknown, languageId: number): Promise<string> {
  const list = Array.isArray(value)
    ? value
    : String(value ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
  const ids: number[] = [];
  for (const entry of list) {
    const id = Number(entry);
    if (!Number.isInteger(id) || id <= 0) {
      throw apiError(400, "invalid_setting", `قيمة ${key} فيها رقم حالة غير صحيح.`);
    }
    if (!(await statusExists(id, languageId))) {
      throw apiError(400, "unknown_status", "فيه حالة مختارة مش معرّفة في المتجر.");
    }
    ids.push(id);
  }
  return [...new Set(ids)].join(",");
}

/**
 * Saves the keys the caller sent and leaves the rest alone: the screen sends
 * only the card the admin edited, so an untouched card can never be overwritten
 * by a stale copy.
 */
export async function saveSettings(
  input: Record<string, unknown>,
  languageId: number,
  group?: string,
): Promise<void> {
  const updates: { code: string; key: string; value: string }[] = [];

  // With a card name, only that card's keys may be written, and every key sent
  // has to belong to it. Without one, the flat body still only reaches the
  // defined keys, for a screen that has not been rebuilt yet.
  let allowed: Set<string> | null = null;
  if (group !== undefined) {
    const keys = GROUPS[group];
    if (!keys) throw apiError(400, "unknown_group", "الكارت المطلوب مش معروف.");
    allowed = new Set(keys);
    for (const key of Object.keys(input)) {
      if (!allowed.has(key)) {
        throw apiError(400, "invalid_setting", `المفتاح ${key} مش من إعدادات الكارت ده.`);
      }
    }
  }

  for (const definition of DEFINITIONS) {
    if (!(definition.key in input)) continue;
    const raw = input[definition.key];
    let value: string;
    switch (definition.kind) {
      case "flag":
        value = cleanFlag(definition.key, raw);
        break;
      case "text":
        value = cleanText(definition.key, raw);
        break;
      case "money":
        value = cleanMoney(definition.key, raw);
        break;
      case "mode":
        value = cleanMode(definition.key, raw);
        break;
      case "status":
        value = await cleanStatus(definition.key, raw, languageId);
        break;
      case "statuses":
        value = await cleanStatuses(definition.key, raw, languageId);
        break;
      case "reference":
        value = cleanReference(definition.key, raw);
        break;
    }
    updates.push({ code: definition.code, key: definition.key, value });
  }

  if (updates.length === 0) {
    throw apiError(400, "invalid_setting", "مفيش أي إعداد للتحديث.");
  }

  // oc_setting has no unique constraint on (code, key), so the rows are found
  // first and created only when the store never had them.
  const existing = await db.setting.findMany({
    where: { store_id: 0, key: { in: updates.map((update) => update.key) } },
    select: { setting_id: true, code: true, key: true },
  });
  const idByKey = new Map(existing.map((row) => [`${row.code} ${row.key}`, row.setting_id]));

  await db.$transaction(
    updates.map((update) => {
      const settingId = idByKey.get(`${update.code} ${update.key}`);
      return settingId
        ? db.setting.update({ where: { setting_id: settingId }, data: { value: update.value } })
        : db.setting.create({
            data: {
              store_id: 0,
              code: update.code,
              key: update.key,
              value: update.value,
              serialized: false,
            },
          });
    }),
  );
}
