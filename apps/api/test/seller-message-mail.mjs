/**
 * The seller message email, proved against a capture instead of a mailbox.
 *
 * The old store mails the seller right after storing the message, with the template
 * admin_seller_contact_mail_by_admin: subject «تلقى رسالة المشرف», body «الرسالة: _POST_MESSAGE_».
 * Ours is behind a config flag that is off unless the store turns it on, and this proves the
 * message that would go out without one reaching anybody: with MAIL_CAPTURE_DIR set the mail
 * module writes the message to a file and never touches SMTP.
 *
 * Run against the built output so it exercises the same code the server runs:
 *   pnpm --filter @yiti/api build && node apps/api/test/seller-message-mail.mjs
 */
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const assert = (name, cond) => {
  if (!cond) {
    console.error('FAIL', name);
    process.exitCode = 1;
  } else console.log('ok  ', name);
};

const dir = mkdtempSync(join(tmpdir(), 'yiti-mail-'));
process.env.MAIL_CAPTURE_DIR = dir;

const require = createRequire(import.meta.url);
const { sendMail } = require('../dist/common/mail.js');

const message = 'رسالة تجربة إلى البائع';
const result = await sendMail({
  to: 'qa.synthetic@example.invalid',
  subject: 'تلقى رسالة المشرف',
  text: `الرسالة: ${message}`,
});

assert('capture reports a send without touching SMTP', result.sent === true);

const files = readdirSync(dir);
assert('one message captured', files.length === 1);

const captured = JSON.parse(readFileSync(join(dir, files[0]), 'utf8'));
assert('goes to the seller', captured.to === 'qa.synthetic@example.invalid');
assert('carries the old subject', captured.subject === 'تلقى رسالة المشرف');
assert('carries the message body', captured.text === `الرسالة: ${message}`);
