#!/usr/bin/env node
/**
 * Writes the two account-deletion messages to a directory instead of sending them.
 *
 * The words, the subject and the link come from the same builders the flow uses
 * (src/queries/account-deletion-mail.ts), and each message is written in exactly the shape the
 * mailer's capture transport writes, so what lands here is what a customer would receive. Nothing
 * leaves the machine: this script never opens an SMTP connection.
 *
 *   MAIL_CAPTURE_DIR=/tmp/deletion-mail node --experimental-strip-types scripts/capture-deletion-mail.mjs <code> <webBase> <to>
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  deletionConfirmLink,
  deletionDoneMail,
  deletionRequestMail,
} from "../src/queries/account-deletion-mail.ts";

const [code, webBase, to] = process.argv.slice(2);
if (!code || !webBase || !to) {
  console.error("usage: capture-deletion-mail.mjs <code> <webBase> <to>");
  process.exit(1);
}
const dir = process.env.MAIL_CAPTURE_DIR;
if (!dir) {
  console.error("MAIL_CAPTURE_DIR is not set; refusing to guess where to write");
  process.exit(1);
}
mkdirSync(dir, { recursive: true });

const messages = [
  ["request", deletionRequestMail(to, deletionConfirmLink(webBase, code))],
  ["done", deletionDoneMail(to)],
];
for (const [step, message] of messages) {
  const path = join(dir, `mail-${step}.json`);
  writeFileSync(path, JSON.stringify({ ...message, html: null }, null, 2));
  console.log(`${step}: ${path}`);
  console.log(`  to: ${message.to}`);
  console.log(`  subject: ${message.subject}`);
  console.log(`  text: ${message.text.replace(/\n/g, " | ")}`);
}
