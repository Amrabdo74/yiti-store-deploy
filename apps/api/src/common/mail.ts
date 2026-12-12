import { createTransport, type Transporter } from "nodemailer";
import { db } from "../common/db";
import { logFailure } from "./log";

/**
 * Outgoing mail, using the store's own settings.
 *
 * The old store keeps its mail configuration in oc_setting (mail_engine,
 * smtp_hostname, smtp_username, smtp_password, smtp_port, smtp_encryption), so
 * the same settings are read here and nothing has to be configured twice. The
 * values are never logged, printed or returned: this module only reports whether
 * it managed to send.
 */

type Settings = Map<string, string>;

async function readSettings(keys: string[]): Promise<Settings> {
  const rows = await db.setting.findMany({
    where: { key: { in: keys } },
    select: { key: true, value: true },
  });
  return new Map(rows.map((row) => [row.key, row.value ?? ""]));
}

const KEYS = [
  "mail_engine",
  "smtp_hostname",
  "smtp_username",
  "smtp_password",
  "smtp_port",
  "smtp_encryption",
  "config_email",
  "config_name",
  "config_mail_alert_email",
  "config_account_mail",
];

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
  const settings = await readSettings(KEYS);
  const engine = (settings.get("mail_engine") ?? "").toLowerCase();
  const host = settings.get("smtp_hostname") ?? "";
  const user = settings.get("smtp_username") ?? "";
  const pass = settings.get("smtp_password") ?? "";
  const from = settings.get("config_email") ?? "";
  const alert = settings.get("config_mail_alert_email") ?? "";
  const accountMail = (settings.get("config_account_mail") ?? "1").trim() !== "0";
  return {
    engine,
    configured: engine === "smtp" && host !== "" && user !== "" && pass !== "",
    from,
    alert,
    accountMail,
  };
}

let transport: Transporter | null = null;

async function transporter(): Promise<Transporter> {
  if (transport) return transport;
  const settings = await readSettings(KEYS);
  const port = Number(settings.get("smtp_port") ?? "0") || 587;
  const encryption = (settings.get("smtp_encryption") ?? "").toLowerCase();
  transport = createTransport({
    host: settings.get("smtp_hostname") ?? "",
    port,
    // The old store's "ssl" is implicit TLS on the port it names; anything else
    // starts plain and upgrades when the server offers it.
    secure: encryption === "ssl" || port === 465,
    auth: {
      user: settings.get("smtp_username") ?? "",
      pass: settings.get("smtp_password") ?? "",
    },
  });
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
  const state = await mailState();
  if (state.engine !== "smtp") {
    return { sent: false, reason: "المتجر مش مظبوط على إرسال SMTP." };
  }
  if (!state.configured) {
    return { sent: false, reason: "إعدادات SMTP ناقصة." };
  }

  const storeName = (await readSettings(["config_name"])).get("config_name") || "Yiti";
  try {
    const mailer = await transporter();
    await mailer.sendMail({
      ...envelope(state.from, storeName),
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { sent: true };
  } catch {
    // The transport's error can name the host and the account, so it is not
    // passed on; the caller only learns that it did not go.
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
  const settings = await readSettings(["config_name"]);
  return settings.get("config_name") || "Yiti";
}
