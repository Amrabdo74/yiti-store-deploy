/**
 * Renders and sends every store email against a local SMTP sink.
 *
 * Nothing here touches the store's database or mailbox: the messages are built
 * from sample data with the same template functions the API calls, addressed
 * with the same header builder, and handed to a throwaway SMTP server on
 * 127.0.0.1:1025 so each one can be read as a real .eml file.
 *
 *   node scripts/mail-preview.mjs [outDir]
 *
 * Then open the .eml files in a mail client, or look at the .html next to them.
 */
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import {
  contactAlertEmail,
  newOrderAlertEmail,
  orderConfirmationEmail,
  resetEmail,
  welcomeEmail,
} from "../dist/common/mail-templates.js";
import { envelope } from "../dist/common/mail.js";

const require = createRequire(import.meta.url);
const nodemailer = require("nodemailer");

const OUT = process.argv[2] ?? "/tmp/mail-preview";
const PORT = 1025;
const FROM = "info@yitistore.com";
const STORE = "يتي | Yiti";
const WEB = "https://yitistore.com";
const LOGO = `file://${process.cwd()}/../web/public/yiti-logo.png`;

/** A stand-in order: two lines, a coupon and the flat shipping rate. */
const order = {
  id: 3964,
  dateAdded: new Date().toISOString(),
  firstname: "أحمد",
  lastname: "عبده",
  email: "amrabdo0102@gmail.com",
  telephone: "+96878048002",
  paymentMethod: "الدفع عند الاستلام",
  shippingMethod: "الشحن بواسطة يتي",
  currencyCode: "OMR",
  total: 7.55,
  lines: [
    { name: "كبسولات قهوة كريما اي غوستو فورتي من لافازا، عبوة من 10 كبسولات", model: "yitistore.com", quantity: 1, price: 3.8, total: 3.8 },
    { name: "خلاط يدوي ستانلس ستيل ٥ سرعات", model: "HB-500", quantity: 1, price: 2.75, total: 2.75 },
  ],
  totals: [
    { title: "الإجمالي الفرعي", value: 6.55 },
    { title: "الشحن بواسطة يتي", value: 2.0 },
    { title: "خصم", value: -1.0 },
  ],
};

const messages = [
  {
    name: "1-order-confirmation-ar",
    to: "amrabdo0102@gmail.com",
    content: orderConfirmationEmail({
      order,
      locale: "ar",
      storeName: STORE,
      logoUrl: LOGO,
      link: `${WEB}/account/orders/3964`,
    }),
  },
  {
    name: "2-order-confirmation-en",
    to: "amrabdo0102@gmail.com",
    content: orderConfirmationEmail({
      order: { ...order, paymentMethod: "Cash on delivery", shippingMethod: "Yiti delivery" },
      locale: "en",
      storeName: "Yiti",
      logoUrl: LOGO,
      link: `${WEB}/en/account/orders/3964`,
    }),
  },
  {
    name: "3-new-order-alert-ar",
    to: "info@yitistore.com",
    content: newOrderAlertEmail({
      order,
      locale: "ar",
      storeName: STORE,
      logoUrl: LOGO,
      link: `${WEB}/admin/orders/3964`,
    }),
  },
  {
    name: "4-contact-message-ar",
    to: "info@yitistore.com",
    content: contactAlertEmail({
      name: "منى",
      email: "mona@example.com",
      phone: "+96890000000",
      message: "عندي سؤال عن موعد وصول الطلب #3964، وكمان عايزة أعرف لو فيه إمكانية الاستبدال.",
      locale: "ar",
      storeName: STORE,
      logoUrl: LOGO,
    }),
  },
  {
    name: "5-password-reset-ar",
    to: "amrabdo0102@gmail.com",
    content: resetEmail({
      url: `${WEB}/ar/account/reset?token=sample.token.value`,
      locale: "ar",
      storeName: STORE,
      logoUrl: LOGO,
    }),
  },
  {
    name: "6-welcome-en",
    to: "amrabdo0102@gmail.com",
    content: welcomeEmail({
      firstname: "Ahmed",
      locale: "en",
      storeName: "Yiti",
      logoUrl: LOGO,
      link: `${WEB}/en/account/login`,
    }),
  },
];

/** A sink that speaks just enough SMTP to accept a message and say so. */
function startSink() {
  const received = [];
  const server = net.createServer((socket) => {
    let data = false;
    let buffer = "";
    socket.write("220 sink.local ESMTP\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      let index = buffer.indexOf("\r\n");
      while (index !== -1) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        if (data) {
          if (line === ".") {
            data = false;
            received.push(true);
            socket.write("250 2.0.0 OK queued\r\n");
          }
        } else if (/^EHLO|^HELO/i.test(line)) {
          socket.write("250-sink.local\r\n250 8BITMIME\r\n");
        } else if (/^MAIL FROM/i.test(line) || /^RCPT TO/i.test(line)) {
          socket.write("250 2.1.0 OK\r\n");
        } else if (/^DATA/i.test(line)) {
          data = true;
          socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (/^QUIT/i.test(line)) {
          socket.write("221 Bye\r\n");
          socket.end();
        } else if (/^RSET|^NOOP/i.test(line)) {
          socket.write("250 OK\r\n");
        } else {
          socket.write("250 OK\r\n");
        }
        index = buffer.indexOf("\r\n");
      }
    });
    socket.on("error", () => {});
  });
  return { server, received };
}

fs.mkdirSync(OUT, { recursive: true });
const { server, received } = startSink();
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));

const transport = nodemailer.createTransport({ host: "127.0.0.1", port: PORT, secure: false, ignoreTLS: true });
const headers = envelope(FROM, STORE);

const report = [];
for (const message of messages) {
  const info = await transport.sendMail({
    ...headers,
    to: message.to,
    subject: message.content.subject,
    text: message.content.text,
    html: message.content.html,
  });

  // The same message, written out as a file a mail client can open.
  const raw = await new Promise((resolve, reject) => {
    const builder = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" });
    builder.sendMail(
      { ...headers, to: message.to, subject: message.content.subject, text: message.content.text, html: message.content.html },
      (error, result) => (error ? reject(error) : resolve(result.message)),
    );
  });
  fs.writeFileSync(path.join(OUT, `${message.name}.eml`), raw);
  fs.writeFileSync(path.join(OUT, `${message.name}.html`), message.content.html);

  report.push({
    name: message.name,
    to: message.to,
    subject: message.content.subject,
    accepted: info.accepted,
    response: info.response,
  });
}

server.close();
console.log(JSON.stringify({ out: OUT, from: headers.from, replyTo: headers.replyTo, messages: report, sinkAccepted: received.length }, null, 1));
