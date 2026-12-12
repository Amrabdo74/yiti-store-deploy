import { db } from "../common/db";
import { apiError } from "../common/errors";
import { alertRecipients, mailState, sendMailInBackground, storeDisplayName, storeWebUrl } from "../common/mail";
import { contactAlertEmail } from "../common/mail-templates";
import { logFailure } from "../common/log";

/**
 * Messages from the contact page.
 *
 * The old store had a form with no delivery behind it, and this store has no
 * mail server yet either, so a message is kept in the store's own database and
 * read from the dashboard. The table is created the first time a message
 * arrives, and nothing else in the store is touched.
 */
export type ContactInput = {
  name: string;
  email: string;
  phone: string;
  message: string;
};

let ensured = false;

async function ensureTable(): Promise<void> {
  if (ensured) return;
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS oc_yiti_contact_message (
      message_id INT NOT NULL AUTO_INCREMENT,
      name VARCHAR(80) NOT NULL,
      email VARCHAR(96) NOT NULL,
      phone VARCHAR(32) NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      created_at DATETIME NOT NULL,
      PRIMARY KEY (message_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  ensured = true;
}

function clean(input: ContactInput) {
  const name = String(input.name ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const phone = String(input.phone ?? "").trim();
  const message = String(input.message ?? "").trim();

  if (name.length < 2 || name.length > 80) throw apiError(400, "invalid_name", "الاسم مطلوب.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 96) {
    throw apiError(400, "invalid_email", "البريد الإلكتروني غير صحيح.");
  }
  if (phone.length > 32) throw apiError(400, "invalid_phone", "رقم الهاتف طويل.");
  if (message.length < 5 || message.length > 2000) throw apiError(400, "invalid_message", "اكتب رسالتك (٥ حروف على الأقل).");
  return { name, email, phone, message };
}

export async function saveMessage(input: ContactInput): Promise<void> {
  const value = clean(input);
  await ensureTable();
  await db.$executeRaw`
    INSERT INTO oc_yiti_contact_message (name, email, phone, message, created_at)
    VALUES (${value.name}, ${value.email}, ${value.phone}, ${value.message}, NOW())`;

  // The message is already saved, so the mailbox is a copy, never the record.
  await mailMessage(value);
}

/** Mails a copy of the message to the store, behind the saved row. */
async function mailMessage(value: { name: string; email: string; phone: string; message: string }): Promise<void> {
  try {
    const state = await mailState();
    if (!state.configured) return;
    const recipients = await alertRecipients();
    if (recipients.length === 0) return;
    const storeName = await storeDisplayName();
    const content = contactAlertEmail({
      ...value,
      locale: "ar",
      storeName,
      logoUrl: `${storeWebUrl()}/yiti-logo.png`,
    });
    sendMailInBackground({ to: recipients.join(", "), ...content, about: "contact-message" });
  } catch (error) {
    logFailure("contact:mail", error);
  }
}

export type ContactMessage = {
  id: number;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
};

/** The messages, newest first, for the dashboard. */
export async function listMessages(): Promise<ContactMessage[]> {
  await ensureTable();
  const rows = await db.$queryRaw<
    { message_id: number; name: string; email: string; phone: string; message: string; created_at: string }[]
  >`SELECT message_id, name, email, phone, message, CAST(created_at AS CHAR) AS created_at
      FROM oc_yiti_contact_message ORDER BY message_id DESC LIMIT 200`;
  return rows.map((row) => ({
    id: row.message_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    createdAt: row.created_at,
  }));
}

/** Removes one message, after the store has answered it. */
export async function deleteMessage(id: number): Promise<void> {
  await ensureTable();
  await db.$executeRaw`DELETE FROM oc_yiti_contact_message WHERE message_id = ${id}`;
}
