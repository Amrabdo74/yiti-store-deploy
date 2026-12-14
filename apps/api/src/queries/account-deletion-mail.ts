/**
 * The two messages the account-deletion flow sends, kept apart from the database so the exact
 * words and the exact link can be produced and checked without touching a customer row.
 *
 * The old module mailed a link carrying the code it had just written to the customer row; the
 * second message is the confirmation after the delete. Both are behind
 * `module_delaccount_mail_enabled`, off by default, the same pattern as seller mail.
 */
export type DeletionMail = { to: string; subject: string; text: string };

export const DELETION_MAIL_SUBJECT = "حذف الحساب";

/** Step one: the request landed, here is the link that confirms it. */
export function deletionRequestMail(to: string, link: string): DeletionMail {
  return {
    to,
    subject: DELETION_MAIL_SUBJECT,
    text: `طلب حذف حسابك في يتي. لتأكيد الحذف افتح الرابط ده:\n${link}\n\nلو مش إنت اللي طلبت، اتجاهل الرسالة وهيفضل حسابك زي ما هو.`,
  };
}

/** Step two: it is done. */
export function deletionDoneMail(to: string): DeletionMail {
  return {
    to,
    subject: DELETION_MAIL_SUBJECT,
    text: "تم حذف حسابك في يتي وكل بيانات حسابك. لو حابب ترجع تاني تقدر تعمل حساب جديد في أي وقت.",
  };
}

/** The link the customer clicks; the web base comes from the store's own PUBLIC_SITE_URL. */
export function deletionConfirmLink(webBase: string, code: string): string {
  return `${webBase.replace(/\/+$/, "")}/account/delete-confirm?code=${code}`;
}
