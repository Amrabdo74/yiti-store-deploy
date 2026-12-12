/**
 * The store's emails, in the language the customer shops in.
 *
 * Every message is built twice: plain text for clients that refuse HTML, and a
 * table-based HTML body that survives Outlook. The palette is the storefront's
 * own (dark green, cream, sand), so a message from the store looks like the
 * store rather than like a form letter.
 *
 * Nothing here reads the database or sends anything: the caller passes the
 * order or message it already has, which keeps the templates testable.
 */

export type MailLocale = "ar" | "en";

export type MailOrderLine = {
  name: string;
  model: string;
  quantity: number;
  price: number;
  total: number;
};

export type MailOrder = {
  id: number;
  dateAdded: string;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  paymentMethod: string;
  shippingMethod: string;
  currencyCode: string;
  total: number;
  lines: MailOrderLine[];
  totals: { title: string; value: number }[];
};

export type MailContent = { subject: string; text: string; html: string };

const BRAND = {
  ink: "#0B3B2E",
  inkSoft: "#3F5B52",
  canvas: "#FAF8F4",
  line: "#E4DED3",
  accent: "#0B3B2E",
  muted: "#7A8A83",
};

const COPY = {
  ar: {
    dir: "rtl",
    align: "right",
    orderThanks: "تم استلام طلبك",
    orderIntro: "وصلنا طلبك وهنبدأ تجهيزه. دي تفاصيله:",
    orderNumber: "رقم الطلب",
    date: "التاريخ",
    payment: "طريقة الدفع",
    shipping: "الشحن",
    product: "المنتج",
    quantity: "الكمية",
    price: "السعر",
    lineTotal: "الإجمالي",
    total: "الإجمالي",
    viewOrder: "اعرض طلبك",
    viewInvoice: "اعرض الفاتورة",
    contactLine: "لأي استفسار، رد على الإيميل ده أو كلّمنا على 96878048002.",
    thanks: "شكرًا لثقتك في يتي.",
    newOrder: "طلب جديد",
    newOrderIntro: "وصل طلب جديد للمتجر.",
    customer: "العميل",
    phone: "الهاتف",
    email: "البريد الإلكتروني",
    openDashboard: "افتح الطلب في الداشبورد",
    contactSubject: "رسالة جديدة من صفحة تواصل معنا",
    contactIntro: "وصلت رسالة جديدة من فورم التواصل، وهي محفوظة في الداشبورد كمان.",
    name: "الاسم",
    message: "الرسالة",
    resetSubject: "إعادة تعيين كلمة المرور — يتي",
    resetIntro: "وصلنا طلب لإعادة تعيين كلمة المرور على حسابك في يتي.",
    resetButton: "اختار كلمة مرور جديدة",
    resetNote: "اللينك صالح لمدة 30 دقيقة. لو مش إنت اللي طلبت ده، تجاهل الرسالة وكلمة المرور بتاعتك هتفضل زي ما هي.",
    welcomeSubject: "أهلًا بيك في يتي",
    welcomeIntro: (name: string) => `أهلًا ${name}، حسابك في يتي جاهز.`,
    welcomeBody: "تقدر تدخل بحسابك تتابع طلباتك، تحفظ منتجات في المفضلة، وتقارن بين المنتجات قبل ما تشتري.",
    welcomeButton: "ادخل على المتجر",
  },
  en: {
    dir: "ltr",
    align: "left",
    orderThanks: "We have your order",
    orderIntro: "Your order is with us and we are getting it ready. Here are the details:",
    orderNumber: "Order number",
    date: "Date",
    payment: "Payment",
    shipping: "Shipping",
    product: "Product",
    quantity: "Qty",
    price: "Price",
    lineTotal: "Total",
    total: "Total",
    viewOrder: "View your order",
    viewInvoice: "View the invoice",
    contactLine: "Any question, just reply to this email or call us on 96878048002.",
    thanks: "Thank you for shopping with Yiti.",
    newOrder: "New order",
    newOrderIntro: "A new order came in to the store.",
    customer: "Customer",
    phone: "Phone",
    email: "Email",
    openDashboard: "Open the order in the dashboard",
    contactSubject: "New message from the contact page",
    contactIntro: "A new message came through the contact form. It is saved in the dashboard too.",
    name: "Name",
    message: "Message",
    resetSubject: "Reset your password — Yiti",
    resetIntro: "We received a request to reset the password on your Yiti account.",
    resetButton: "Choose a new password",
    resetNote: "The link works for 30 minutes. If you did not ask for this, ignore this email and your password stays as it is.",
    welcomeSubject: "Welcome to Yiti",
    welcomeIntro: (name: string) => `Hello ${name}, your Yiti account is ready.`,
    welcomeBody: "Sign in to follow your orders, keep products in your wishlist, and compare products before you buy.",
    welcomeButton: "Go to the store",
  },
} as const;

function money(value: number, locale: MailLocale, currency: string): string {
  // Latin digits in both languages: the storefront prints "5.800 ر.ع." and an
  // invoice that reads ٥٫٨٠٠ looks like a different number.
  const amount = value.toLocaleString("en-GB", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  return locale === "ar" ? `${amount} ${currency === "OMR" ? "ر.ع." : currency}` : `${amount} ${currency}`;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dateLabel(iso: string, locale: MailLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "long",
    timeZone: "Asia/Muscat",
  }).format(date);
}

type LayoutInput = {
  locale: MailLocale;
  storeName: string;
  title: string;
  body: string;
  /** An absolute URL: the message is read outside the store, where a relative path means nothing. */
  logoUrl: string;
};

/** The shell every message shares: a green masthead, a cream page, a quiet footer. */
function layout({ locale, storeName, title, body, logoUrl }: LayoutInput): string {
  const copy = COPY[locale];
  return `<!doctype html>
<html lang="${locale}" dir="${copy.dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${BRAND.canvas};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.canvas};padding:24px 12px;">
  <tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid ${BRAND.line};border-radius:14px;overflow:hidden;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:${BRAND.ink};">
      <tr><td style="background:${BRAND.ink};padding:18px 24px;text-align:${copy.align};">
        <img src="${esc(logoUrl)}" alt="${esc(storeName)}" width="70" height="82" style="display:inline-block;height:40px;width:auto;border:0;outline:none;text-decoration:none;" />
      </td></tr>
      <tr><td style="padding:24px;text-align:${copy.align};">${body}</td></tr>
      <tr><td style="background:${BRAND.canvas};border-top:1px solid ${BRAND.line};padding:16px 24px;text-align:${copy.align};color:${BRAND.muted};font-size:12px;">
        ${esc(copy.thanks)}<br>${esc(storeName)}
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function button(href: string, label: string, align: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr><td align="${align}">
  <a href="${esc(href)}" style="display:inline-block;background:${BRAND.accent};color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px;font-weight:600;">${esc(label)}</a>
</td></tr></table>`;
}

function heading(text: string, align: string): string {
  return `<h1 style="margin:0 0 8px;font-size:20px;line-height:1.4;color:${BRAND.ink};text-align:${align};">${esc(text)}</h1>`;
}

function paragraph(text: string, align: string): string {
  return `<p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:${BRAND.inkSoft};text-align:${align};">${text}</p>`;
}

function metaTable(rows: [string, string][], align: string): string {
  const cells = rows
    .map(
      ([label, value]) =>
        `<tr>
          <td style="padding:6px 0;font-size:13px;color:${BRAND.muted};text-align:${align};">${esc(label)}</td>
          <td style="padding:6px 0;font-size:13px;color:${BRAND.ink};text-align:${align};">${esc(value)}</td>
        </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-top:1px solid ${BRAND.line};border-bottom:1px solid ${BRAND.line};">${cells}</table>`;
}

function linesTable(order: MailOrder, locale: MailLocale): string {
  const copy = COPY[locale];
  const head = `<tr>
    <th align="${copy.align}" style="padding:8px 6px;font-size:12px;color:${BRAND.muted};font-weight:600;text-align:${copy.align};">${esc(copy.product)}</th>
    <th align="${copy.align}" style="padding:8px 6px;font-size:12px;color:${BRAND.muted};font-weight:600;text-align:${copy.align};width:48px;">${esc(copy.quantity)}</th>
    <th align="${copy.align}" style="padding:8px 6px;font-size:12px;color:${BRAND.muted};font-weight:600;text-align:${copy.align};width:90px;">${esc(copy.lineTotal)}</th>
  </tr>`;
  const body = order.lines
    .map(
      (line) => `<tr>
      <td style="padding:8px 6px;font-size:13px;color:${BRAND.ink};text-align:${copy.align};border-top:1px solid ${BRAND.line};">${esc(line.name)}</td>
      <td style="padding:8px 6px;font-size:13px;color:${BRAND.inkSoft};text-align:${copy.align};border-top:1px solid ${BRAND.line};">${line.quantity}</td>
      <td style="padding:8px 6px;font-size:13px;color:${BRAND.ink};text-align:${copy.align};border-top:1px solid ${BRAND.line};white-space:nowrap;">${esc(money(line.total, locale, order.currencyCode))}</td>
    </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;">${head}${body}</table>`;
}

function totalsTable(order: MailOrder, locale: MailLocale): string {
  const copy = COPY[locale];
  const rows = order.totals
    .map(
      (row) => `<tr>
      <td style="padding:4px 0;font-size:13px;color:${BRAND.muted};text-align:${copy.align};">${esc(row.title)}</td>
      <td style="padding:4px 0;font-size:13px;color:${BRAND.inkSoft};text-align:${copy.align};white-space:nowrap;">${esc(money(row.value, locale, order.currencyCode))}</td>
    </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}
    <tr>
      <td style="padding:8px 0 0;font-size:15px;font-weight:700;color:${BRAND.ink};text-align:${copy.align};border-top:1px solid ${BRAND.line};">${esc(copy.total)}</td>
      <td style="padding:8px 0 0;font-size:15px;font-weight:700;color:${BRAND.ink};text-align:${copy.align};border-top:1px solid ${BRAND.line};white-space:nowrap;">${esc(money(order.total, locale, order.currencyCode))}</td>
    </tr>
  </table>`;
}

function orderText(order: MailOrder, locale: MailLocale, link: string): string {
  const copy = COPY[locale];
  const lines = order.lines
    .map((line) => `- ${line.name} × ${line.quantity} = ${money(line.total, locale, order.currencyCode)}`)
    .join("\n");
  const totals = order.totals
    .map((row) => `${row.title}: ${money(row.value, locale, order.currencyCode)}`)
    .join("\n");
  return [
    copy.orderThanks,
    copy.orderIntro,
    "",
    `${copy.orderNumber}: ${order.id}`,
    `${copy.date}: ${dateLabel(order.dateAdded, locale)}`,
    `${copy.payment}: ${order.paymentMethod}`,
    `${copy.shipping}: ${order.shippingMethod}`,
    "",
    lines,
    "",
    totals,
    `${copy.total}: ${money(order.total, locale, order.currencyCode)}`,
    "",
    link,
    "",
    copy.thanks,
  ].join("\n");
}

/** The customer's copy of the order they just placed. */
export function orderConfirmationEmail(input: {
  order: MailOrder;
  locale: MailLocale;
  storeName: string;
  logoUrl: string;
  link: string;
  linkLabel?: string;
}): MailContent {
  const { order, locale, storeName, link } = input;
  const copy = COPY[locale];
  const body = [
    heading(copy.orderThanks, copy.align),
    paragraph(copy.orderIntro, copy.align),
    metaTable(
      [
        [copy.orderNumber, `#${order.id}`],
        [copy.date, dateLabel(order.dateAdded, locale)],
        [copy.payment, order.paymentMethod],
        [copy.shipping, order.shippingMethod],
      ],
      copy.align,
    ),
    linesTable(order, locale),
    totalsTable(order, locale),
    button(link, input.linkLabel ?? copy.viewOrder, copy.align),
    paragraph(copy.contactLine, copy.align),
  ].join("");
  return {
    subject:
      locale === "ar" ? `طلبك #${order.id} وصلنا — ${storeName}` : `Your order #${order.id} is with us — ${storeName}`,
    text: orderText(order, locale, link),
    html: layout({ locale, storeName, title: copy.orderThanks, body, logoUrl: input.logoUrl }),
  };
}

/** The store's own copy: the same order, shorter. */
export function newOrderAlertEmail(input: {
  order: MailOrder;
  locale: MailLocale;
  storeName: string;
  logoUrl: string;
  link?: string;
}): MailContent {
  const { order, locale, storeName } = input;
  const copy = COPY[locale];
  const body = [
    heading(`${copy.newOrder} #${order.id}`, copy.align),
    paragraph(copy.newOrderIntro, copy.align),
    metaTable(
      [
        [copy.customer, `${order.firstname} ${order.lastname}`.trim()],
        [copy.phone, order.telephone],
        [copy.email, order.email],
        [copy.payment, order.paymentMethod],
        [copy.shipping, order.shippingMethod],
      ],
      copy.align,
    ),
    linesTable(order, locale),
    totalsTable(order, locale),
    input.link ? button(input.link, copy.openDashboard, copy.align) : "",
  ].join("");
  return {
    subject: `${copy.newOrder} #${order.id} — ${money(order.total, locale, order.currencyCode)}`,
    text: [copy.newOrderIntro, "", orderText(order, locale, input.link ?? "")].join("\n"),
    html: layout({ locale, storeName, title: copy.newOrder, body, logoUrl: input.logoUrl }),
  };
}

/** A message from the contact page, mailed as well as saved. */
export function contactAlertEmail(input: {
  name: string;
  email: string;
  phone: string;
  message: string;
  locale: MailLocale;
  storeName: string;
  logoUrl: string;
}): MailContent {
  const { locale, storeName } = input;
  const copy = COPY[locale];
  const body = [
    heading(copy.contactSubject, copy.align),
    paragraph(copy.contactIntro, copy.align),
    metaTable(
      [
        [copy.name, input.name],
        [copy.email, input.email],
        [copy.phone, input.phone || "—"],
      ],
      copy.align,
    ),
    `<div style="background:${BRAND.canvas};border:1px solid ${BRAND.line};border-radius:10px;padding:14px;font-size:14px;line-height:1.8;color:${BRAND.ink};text-align:${copy.align};white-space:pre-wrap;">${esc(input.message)}</div>`,
  ].join("");
  return {
    subject: `${copy.contactSubject} — ${input.name}`,
    text: [copy.contactIntro, "", `${copy.name}: ${input.name}`, `${copy.email}: ${input.email}`, `${copy.phone}: ${input.phone}`, "", input.message].join("\n"),
    html: layout({ locale, storeName, title: copy.contactSubject, body, logoUrl: input.logoUrl }),
  };
}

/** The password reset link. */
export function resetEmail(input: { url: string; locale: MailLocale; storeName: string; logoUrl: string }): MailContent {
  const { url, locale, storeName } = input;
  const copy = COPY[locale];
  const body = [
    heading(copy.resetSubject, copy.align),
    paragraph(copy.resetIntro, copy.align),
    button(url, copy.resetButton, copy.align),
    paragraph(copy.resetNote, copy.align),
  ].join("");
  return {
    subject: copy.resetSubject,
    text: [copy.resetIntro, "", url, "", copy.resetNote].join("\n"),
    html: layout({ locale, storeName, title: copy.resetSubject, body, logoUrl: input.logoUrl }),
  };
}

/** A welcome note when an account is created, the way the old store mailed one. */
export function welcomeEmail(input: {
  firstname: string;
  locale: MailLocale;
  storeName: string;
  logoUrl: string;
  link: string;
}): MailContent {
  const { firstname, locale, storeName, link } = input;
  const copy = COPY[locale];
  const body = [
    heading(copy.welcomeSubject, copy.align),
    paragraph(esc(copy.welcomeIntro(firstname)), copy.align),
    paragraph(copy.welcomeBody, copy.align),
    button(link, copy.welcomeButton, copy.align),
  ].join("");
  return {
    subject: `${copy.welcomeSubject} — ${storeName}`,
    text: [copy.welcomeIntro(firstname), "", copy.welcomeBody, "", link].join("\n"),
    html: layout({ locale, storeName, title: copy.welcomeSubject, body, logoUrl: input.logoUrl }),
  };
}
