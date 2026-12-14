import { randomBytes } from "node:crypto";
import { db } from "../common/db";
import { apiError } from "../common/errors";
import { storeWebUrl } from "../common/mail";

/**
 * حذف الحساب, the old `delaccount` module (catalog/controller/extension/module/delaccount.php).
 *
 * The old flow is two steps and the second one is an email link: the page writes a
 * 40-character code into the customer's own `oc_customer.code` and mails them a confirmation
 * link; only opening that link deletes anything. Both mails are behind a flag that is off
 * unless the store sets it, the same shape as the seller mail, so nothing reaches a real
 * customer until the store turns it on.
 */
export const ACCOUNT_DELETION_MAIL_FLAG = "module_delaccount_mail_enabled";

export async function accountDeletionMailEnabled(): Promise<boolean> {
  const flag = await db.setting.findFirst({
    where: { store_id: 0, key: ACCOUNT_DELETION_MAIL_FLAG },
    select: { value: true },
  });
  return (flag?.value ?? "0").trim() === "1";
}

/** The two settings the old module reads before it deletes: what to do with orders and reviews. */
async function deletionSettings(): Promise<{ order: string; review: string }> {
  const rows = await db.setting.findMany({
    where: { store_id: 0, key: { in: ["module_delaccount_order", "module_delaccount_review"] } },
    select: { key: true, value: true },
  });
  const value = (key: string) => (rows.find((row) => row.key === key)?.value ?? "0").trim();
  return { order: value("module_delaccount_order"), review: value("module_delaccount_review") };
}

function newCode(): string {
  return randomBytes(20).toString("hex");
}

/**
 * Step one: the customer asked from their own account page. Nothing is deleted here — the old
 * screen only writes the code and sends the link.
 */
export async function requestAccountDeletion(customerId: number): Promise<{ mailed: boolean }> {
  const customer = await db.customer.findUnique({
    where: { customer_id: customerId },
    select: { customer_id: true, email: true, firstname: true },
  });
  if (!customer) throw apiError(404, "not_found", "الحساب مش موجود.");

  const code = newCode();
  await db.customer.update({ where: { customer_id: customerId }, data: { code } });

  if (!(await accountDeletionMailEnabled())) return { mailed: false };

  const link = `${storeWebUrl()}/account/delete-confirm?code=${code}`;
  const { sendMailInBackground } = await import("../common/mail");
  sendMailInBackground({
    to: customer.email,
    subject: "حذف الحساب",
    text: `طلب حذف حسابك في يتي. لتأكيد الحذف افتح الرابط ده:\n${link}\n\nلو مش إنت اللي طلبت، اتجاهل الرسالة وهيفضل حسابك زي ما هو.`,
    about: "account_delete_request",
  });
  return { mailed: true };
}

/**
 * Step two: the link. The code has to name a customer, and it is cleared as part of the delete,
 * so a second use of the same link finds nothing and fails.
 */
export async function confirmAccountDeletion(code: string): Promise<{ deleted: boolean; email: string }> {
  const trimmed = code.trim();
  if (trimmed === "") throw apiError(400, "invalid_code", "الرابط مش صحيح.");

  const customer = await db.customer.findFirst({
    where: { code: trimmed },
    select: { customer_id: true, email: true },
  });
  if (!customer) throw apiError(400, "invalid_code", "الرابط مش صحيح أو اتستخدم قبل كده.");

  const settings = await deletionSettings();
  await deleteCustomerAccount(customer.customer_id, settings);

  if (await accountDeletionMailEnabled()) {
    const { sendMailInBackground } = await import("../common/mail");
    sendMailInBackground({
      to: customer.email,
      subject: "حذف الحساب",
      text: "تم حذف حسابك في يتي وكل بيانات حسابك. لو حابب ترجع تاني تقدر تعمل حساب جديد في أي وقت.",
      about: "account_delete_done",
    });
  }
  return { deleted: true, email: customer.email };
}

/**
 * What the old `deleteAccount()` removes, in the same order and with the same rules: the customer
 * row and its own child rows; orders and reviews follow the store's two settings, and this store
 * has both on «skip» (0), so they are left exactly as they are.
 */
async function deleteCustomerAccount(customerId: number, settings: { order: string; review: string }): Promise<void> {
  const customer = await db.customer.findUnique({
    where: { customer_id: customerId },
    select: { customer_id: true, email: true },
  });
  if (!customer) throw apiError(404, "not_found", "الحساب مش موجود.");

  await db.$transaction(async (tx) => {
    await tx.address.deleteMany({ where: { customer_id: customerId } });
    await tx.customerActivity.deleteMany({ where: { customer_id: customerId } });
    await tx.customerAffiliate.deleteMany({ where: { customer_id: customerId } });
    await tx.customerApproval.deleteMany({ where: { customer_id: customerId } });
    await tx.customerHistory.deleteMany({ where: { customer_id: customerId } });
    await tx.customerIp.deleteMany({ where: { customer_id: customerId } });
    await tx.customerOnline.deleteMany({ where: { customer_id: customerId } });
    await tx.customerReward.deleteMany({ where: { customer_id: customerId } });
    await tx.customerSearch.deleteMany({ where: { customer_id: customerId } });
    await tx.customerTransaction.deleteMany({ where: { customer_id: customerId } });
    await tx.customerWishlist.deleteMany({ where: { customer_id: customerId } });
    await tx.customerLogin.deleteMany({ where: { email: customer.email } });
    await tx.return.deleteMany({ where: { customer_id: customerId } });
    await tx.cart.deleteMany({ where: { customer_id: customerId } });

    if (settings.review === "delete") {
      await tx.review.deleteMany({ where: { customer_id: customerId } });
    } else if (settings.review === "anonymize") {
      await tx.review.updateMany({ where: { customer_id: customerId }, data: { author: "Anonymous" } });
    }
    if (settings.order === "delete") {
      await tx.order.deleteMany({ where: { customer_id: customerId } });
    } else if (settings.order === "anonymize") {
      await tx.order.updateMany({
        where: { customer_id: customerId },
        data: {
          customer_id: 0,
          firstname: "Anonymous",
          lastname: "Deleted",
          email: "anonymous@mail.com",
          telephone: "",
        },
      });
    }

    // Last, so the code that named this customer cannot name it again.
    await tx.customer.delete({ where: { customer_id: customerId } });
  });
}
