import { createTransport, type Transporter } from "nodemailer";
import { db } from "../common/db";
import { logFailure } from "./log";

/**
 * Outgoing mail, using the store's own settings.
 *
 * The old store keeps its mail configuration in oc_setting, in the same rows its
 * admin's Mail tab writes, so nothing has to be configured twice: the values are
 * read here and written by the dashboard's own mail screen. The password is
 * never logged, printed or returned; this module only reports whether one is set
 * and whether a message went out.
 */

/**
 * Where each field of the mail setup lives.
 *
 * The old store's keys carry the `config_` prefix and the `mail_smtp_` infix.
 * Each field names the keys it may live under, in the order they are trusted: a
 * save writes back to the key that already exists, so the store never ends up
 * with two rows for one setting.
 */
export const MAIL_KEYS = {
  engine: ["config_mail_engine", "mail_engine"],
  host: ["config_mail_smtp_hostname", "smtp_hostname"],
  username: ["config_mail_smtp_username", "smtp_username"],
  password: ["config_mail_smtp_password", "smtp_password"],
  port: ["config_mail_smtp_port", "smtp_port"],
  timeout: ["config_mail_smtp_timeout", "smtp_timeout"],
  encryption: ["config_mail_smtp_encryption", "smtp_encryption"],
  alert: ["config_mail_alert", "mail_alert"],
  alertEmail: ["config_mail_alert_email", "mail_alert_email"],
  from: ["config_email"],
  storeName: ["config_name"],
} as const;

export type MailField = keyof typeof MAIL_KEYS;
export type MailValues = Record<MailField, string>;

const ALL_KEYS = Object.values(MAIL_KEYS).flat();

/**
 * The store's mail settings, field by field.
 *
 * `keys` is the names of the mail rows the store actually holds, so the screen
 * can show which shape this installation uses. A key name is not a secret; the
 * values are, and the password is never part of what is returned.
 */
export async function getMailSettings(): Promise<{ values: MailValues; keys: string[] }> {
  const [rows, probe] = await Promise.all([
    db.setting.findMany({
      where: { store_id: 0, key: { in: ALL_KEYS } },
      select: { key: true, value: true },
    }),
    db.setting.findMany({
      where: {
        store_id: 0,
        OR: [{ key: { startsWith: "config_mail" } }, { key: { startsWith: "mail_" } }, { key: { contains: "smtp" } }],
      },
      select: { key: true },
    }),
  ]);

  const byKey = new Map(rows.map((row) => [row.key, row.value ?? ""]));
  const values = {} as MailValues;
  for (const field of Object.keys(MAIL_KEYS) as MailField[]) {
    const found = MAIL_KEYS[field].map((key) => byKey.get(key)).find((value) => value !== undefined);
    values[field] = found ?? "";
  }
  const keys = new Set<string>(byKey.keys());
  for (const row of probe) keys.add(row.key);
  return { values, keys: [...keys].sort() };
}

export type MailState = {
  /** Which engine the store is set to; "smtp" is the only one this can send with. */
  engine: string;
  configured: boolean;
  /** The store's own from address, which the old store also uses. */
  from: string;
  /** Where new-order and contact alerts go, besides the store's own address. */
  alert: string;
  /** The old store's "account mail" switch: 1 when it mailed customers itself. */
  accountMail: boolean;
};

/** Whether the store is set up to send mail, without revealing any of it. */
export async function mailState(): Promise<MailState> {
  const { values } = await getMailSettings();
  const account = await db.setting.findFirst({
    where: { store_id: 0, key: "config_account_mail" },
    select: { value: true },
  });
  const engine = values.engine.trim().toLowerCase();
  return {
    engine,
    configured: engine === "smtp" && values.host !== "" && values.username !== "" && values.password !== "",
    from: values.from,
    alert: values.alertEmail,
    accountMail: (account?.value ?? "1").trim() !== "0",
  };
}

let transport: Transporter | null = null;
let transportFor = "";

/** Drops the pooled connection so the next message uses the settings just saved. */
export function resetMailTransport(): void {
  transport = null;
  transportFor = "";
}

async function transporter(values: MailValues): Promise<Transporter> {
  const port = Number(values.port) || 587;
  const encryption = values.encryption.trim().toLowerCase();
  const signature = [values.host, port, encryption, values.username, values.password === "" ? "0" : "1"].join("|");
  if (transport && transportFor === signature) return transport;
  transport = createTransport({
    host: values.host,
    port,
    // The old store's "ssl" is implicit TLS on the port it names; anything else
    // starts plain and upgrades when the server offers it.
    secure: encryption === "ssl" || port === 465,
    auth: {
      user: values.username,
      pass: values.password,
    },
  });
  transportFor = signature;
  return transport;
}

export type SendResult = { sent: true } | { sent: false; reason: string };

/**
 * The two header addresses every message carries.
 *
 * The store sends as its own address and asks for replies at the same one, so a
 * customer who hits reply reaches a mailbox someone reads. Kept separate from
 * the transport so the header can be checked without sending anything.
 */
export function envelope(from: string, storeName: string): { from?: string; replyTo?: string } {
  if (from === "") return {};
  const address = `"${storeName.replace(/"/g, "")}" <${from}>`;
  return { from: address, replyTo: address };
}

/**
 * Sends one message. A failure is reported as a reason the caller can show,
 * never as the transport's own output, which can carry the settings.
 */
export async function sendMail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<SendResult> {
  // A capture transport for proving a send path without a message leaving: with
  // MAIL_CAPTURE_DIR set, the message is written to that directory as JSON and SMTP is
  // never touched. Nothing is captured unless the variable is set, and it is not set in
  // production.
  const captureDir = process.env.MAIL_CAPTURE_DIR;
  if (captureDir) {
    const { mkdirSync, writeFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    mkdirSync(captureDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    writeFileSync(
      join(captureDir, `mail-${stamp}.json`),
      JSON.stringify({ to: input.to, subject: input.subject, text: input.text, html: input.html ?? null }, null, 2),
    );
    return { sent: true };
  }

  const { values } = await getMailSettings();
  const engine = values.engine.trim().toLowerCase();
  if (engine !== "smtp") {
    return { sent: false, reason: "المتجر مش مظبوط على إرسال SMTP." };
  }
  if (values.host === "" || values.username === "" || values.password === "") {
    return { sent: false, reason: "إعدادات SMTP ناقصة." };
  }

  const storeName = values.storeName || "Yiti";
  try {
    const mailer = await transporter(values);
    await mailer.sendMail({
      ...envelope(values.from, storeName),
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { sent: true };
  } catch {
    // The transport's error can name the host and the account, so it is not
    // passed on; the caller only learns that it did not go.
    resetMailTransport();
    return { sent: false, reason: "الإرسال فشل." };
  }
}

/**
 * Sends without making the caller wait, and without letting a mail failure
 * reach it.
 *
 * Placing an order, signing up or sending a contact message must succeed even
 * when the mailbox is misconfigured or the provider is down: the store has
 * already recorded the thing that matters. The failure is logged, value-free,
 * and the caller carries on.
 */
export function sendMailInBackground(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  about: string;
}): void {
  void sendMail({ to: input.to, subject: input.subject, text: input.text, html: input.html })
    .then((result) => {
      if (!result.sent) logFailure(`mail:${input.about}`, new Error(result.reason));
    })
    .catch((error: unknown) => logFailure(`mail:${input.about}`, error));
}

/** Every address an alert should reach: the store's own and the alert mailbox. */
export async function alertRecipients(): Promise<string[]> {
  const state = await mailState();
  const list = [state.from, state.alert].map((value) => value.trim()).filter((value) => value !== "");
  return Array.from(new Set(list));
}

/** The storefront's own address, for the links inside an email. */
export function storeWebUrl(): string {
  const configured = (process.env.PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return configured !== "" ? configured : "https://yitistore.com";
}

/** The store's display name, as customers see it in a mailbox. */
export async function storeDisplayName(): Promise<string> {
  const { values } = await getMailSettings();
  return values.storeName || "Yiti";
}
