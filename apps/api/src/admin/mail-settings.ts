import { z } from "zod";
import { db } from "../common/db";
import { MAIL_KEYS, getMailSettings, resetMailTransport, type MailField } from "../common/mail";
import { parseWith } from "../common/zod";

/**
 * The store's outgoing mail, as the dashboard's Mail screen sees it.
 *
 * The old admin's Mail tab is one card: the engine, the SMTP host and account,
 * the port and timeout, and where order alerts go. Those are exactly the rows
 * this screen reads and writes, in oc_setting, so the storefront, the dashboard
 * and the old admin all read one configuration.
 *
 * The password is write-only: it is reported as set or missing and can be
 * replaced, never read back.
 */

export type MailSettingsView = {
  engine: "mail" | "smtp";
  host: string;
  username: string;
  port: string;
  timeout: string;
  encryption: "" | "ssl" | "tls";
  from: string;
  storeName: string;
  alert: boolean;
  alertEmail: string;
  /** Whether a password is stored. The value itself is never returned. */
  passwordSet: boolean;
  /** The mail rows the store actually holds, so the screen can say which shape it uses. */
  keys: string[];
  /** Whether the store can send right now. */
  configured: boolean;
};

export async function readMailSettings(): Promise<MailSettingsView> {
  const { values, keys } = await getMailSettings();
  const engine = values.engine.trim().toLowerCase() === "smtp" ? "smtp" : "mail";
  const encryption = values.encryption.trim().toLowerCase();
  return {
    engine,
    host: values.host,
    username: values.username,
    port: values.port,
    timeout: values.timeout,
    encryption: encryption === "ssl" || encryption === "tls" ? encryption : "",
    from: values.from,
    storeName: values.storeName,
    alert: values.alert.trim() !== "0",
    alertEmail: values.alertEmail,
    passwordSet: values.password !== "",
    keys,
    configured: engine === "smtp" && values.host !== "" && values.username !== "" && values.password !== "",
  };
}

const saveSchema = z.object({
  engine: z.enum(["mail", "smtp"]),
  host: z.string().trim().max(120).default(""),
  username: z.string().trim().max(120).default(""),
  /** Empty means keep the stored one. */
  password: z.string().max(200).optional(),
  port: z.string().trim().regex(/^\d{0,5}$/, "المنفذ رقم.").default(""),
  timeout: z.string().trim().regex(/^\d{0,5}$/, "المهلة رقم.").default(""),
  encryption: z.enum(["", "ssl", "tls"]).default(""),
  from: z.string().trim().email("بريد المتجر مش صحيح.").max(96),
  storeName: z.string().trim().min(1, "اسم المتجر مطلوب.").max(64),
  alert: z.boolean().default(true),
  /**
   * The old store keeps this as one string holding every alert address,
   * separated by commas (and it can start with one), so each address is checked
   * and the list is stored back the way it was written.
   */
  alertEmail: z
    .string()
    .trim()
    .max(400)
    .default("")
    .refine(
      (value) =>
        value
          .split(",")
          .map((entry) => entry.trim())
          .filter((entry) => entry !== "")
          .every((entry) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(entry)),
      "بريد التنبيهات مش صحيح.",
    ),
});

/** Writes one setting row, updating the row that is there instead of adding a second. */
async function writeSetting(key: string, value: string): Promise<void> {
  const updated = await db.setting.updateMany({
    where: { store_id: 0, key },
    data: { value },
  });
  if (updated.count === 0) {
    await db.setting.create({ data: { store_id: 0, code: "config", key, value, serialized: false } });
  }
}

/**
 * The key a field is written to.
 *
 * The store may already hold the setting under the short name, and adding the
 * long name beside it would leave two rows disagreeing about one setting, so the
 * key that exists wins and the long name is only used when neither does.
 */
function keyFor(field: MailField, existing: Set<string>): string {
  const candidates = MAIL_KEYS[field];
  return candidates.find((key) => existing.has(key)) ?? candidates[0];
}

export async function saveMailSettings(body: unknown): Promise<MailSettingsView> {
  const input = parseWith(saveSchema, body);
  const { values, keys } = await getMailSettings();
  const existing = new Set(keys);

  const writes: [MailField, string][] = [
    ["engine", input.engine],
    ["host", input.host],
    ["username", input.username],
    ["port", input.port],
    ["timeout", input.timeout],
    ["encryption", input.encryption],
    ["from", input.from],
    ["storeName", input.storeName],
    ["alert", input.alert ? "1" : "0"],
    ["alertEmail", input.alertEmail],
  ];
  // A blank password box means "leave it alone", never "clear it".
  if (typeof input.password === "string" && input.password !== "") {
    writes.push(["password", input.password]);
  }

  for (const [field, value] of writes) {
    if (values[field] === value && existing.has(keyFor(field, existing))) continue;
    await writeSetting(keyFor(field, existing), value);
  }

  // The next message must use what was just saved, not the pooled connection.
  resetMailTransport();
  return readMailSettings();
}
