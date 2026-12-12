import { createTransport, type Transporter } from "nodemailer";
import { db } from "../common/db";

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
];

export type MailState = {
  /** Which engine the store is set to; "smtp" is the only one this can send with. */
  engine: string;
  configured: boolean;
  /** The store's own from address, which the old store also uses. */
  from: string;
};

/** Whether the store is set up to send mail, without revealing any of it. */
export async function mailState(): Promise<MailState> {
  const settings = await readSettings(KEYS);
  const engine = (settings.get("mail_engine") ?? "").toLowerCase();
  const host = settings.get("smtp_hostname") ?? "";
  const user = settings.get("smtp_username") ?? "";
  const pass = settings.get("smtp_password") ?? "";
  const from = settings.get("config_email") ?? "";
  return { engine, configured: engine === "smtp" && host !== "" && user !== "" && pass !== "", from };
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

  try {
    const mailer = await transporter();
    await mailer.sendMail({
      from: state.from ? `"${state.from}" <${state.from}>` : undefined,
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
