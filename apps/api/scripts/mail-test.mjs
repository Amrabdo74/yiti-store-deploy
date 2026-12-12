#!/usr/bin/env node
/**
 * One test message, using the store's own mail settings.
 *
 * Run this on the server that holds the store database, with the same
 * environment the API runs with (DATABASE_URL or DB_HOST/DB_NAME/DB_USER/
 * DB_PASSWORD), so it reads exactly the rows the API reads:
 *
 *   node scripts/mail-test.mjs someone@example.com
 *
 * It prints one line: whether the message went, or why it did not. No setting is
 * ever printed - not the host, not the account, not the password.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { PrismaClient } = require("@prisma/client");
const nodemailer = require("nodemailer");

const to = process.argv[2];
if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
  console.log("failed: no valid recipient given");
  process.exit(1);
}

const KEYS = [
  "mail_engine",
  "smtp_hostname",
  "smtp_username",
  "smtp_password",
  "smtp_port",
  "smtp_encryption",
  "config_email",
];

const db = new PrismaClient();

function say(message) {
  // Only the outcome: the settings themselves are never printed.
  console.log(message);
}

try {
  const rows = await db.setting.findMany({ where: { key: { in: KEYS } }, select: { key: true, value: true } });
  const settings = new Map(rows.map((row) => [row.key, row.value ?? ""]));

  const engine = (settings.get("mail_engine") ?? "").toLowerCase();
  const host = settings.get("smtp_hostname") ?? "";
  const user = (settings.get("smtp_username") ?? "").trim();
  const pass = (settings.get("smtp_password") ?? "").trim();
  const port = Number(settings.get("smtp_port") ?? "0") || 587;
  const encryption = (settings.get("smtp_encryption") ?? "").toLowerCase();
  const from = (settings.get("config_email") ?? "").trim();

  if (engine !== "smtp") {
    say(`failed: the store's mail engine is "${engine || "empty"}", not smtp`);
    process.exit(2);
  }
  if (!host || !user || !pass) {
    say("failed: the smtp settings are incomplete");
    process.exit(2);
  }
  if (!from) {
    say("failed: the store has no from address");
    process.exit(2);
  }

  const transport = nodemailer.createTransport({
    host,
    port,
    secure: encryption === "ssl" || port === 465,
    auth: { user, pass },
  });

  await transport.sendMail({
    from: `"${from}" <${from}>`,
    to,
    subject: "اختبار الإرسال من متجر يتي",
    text: "لو وصلتك الرسالة دي، إعدادات الإرسال في المتجر شغالة.",
  });

  say("sent");
} catch (error) {
  // The transport's own message can name the host and the account, so only its
  // shape is reported: a refusal, a timeout, or something else.
  const code = error?.code ? String(error.code) : "";
  const reason =
    code === "EAUTH"
      ? "the server refused the account"
      : code === "ETIMEDOUT" || code === "ECONNECTION"
        ? "the server could not be reached"
        : code === "EENVELOPE"
          ? "the address was refused"
          : "sending failed";
  say(`failed: ${reason}${code ? ` (${code})` : ""}`);
  process.exit(3);
} finally {
  await db.$disconnect();
}
