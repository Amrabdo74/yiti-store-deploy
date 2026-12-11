import { db } from "../common/db";
import { apiError } from "../common/errors";
import { hashOcPassword, makeSalt, verifyOcPassword } from "../auth/password";
import { getCustomerProfile, updateCustomerPassword } from "../queries/customers";

/**
 * The customer's own details, and their password.
 *
 * A shopper can change what the old store lets them change (name, phone, email)
 * and their password, and nothing else: the customer group, the status and the
 * order history are the store's, not theirs.
 */
export type ProfileInput = {
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
};

function clean(input: ProfileInput) {
  const firstname = String(input.firstname ?? "").trim();
  const lastname = String(input.lastname ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const telephone = String(input.telephone ?? "").trim();

  if (firstname.length < 2 || firstname.length > 32) throw apiError(400, "invalid_name", "الاسم الأول لازم يكون من ٢ لـ32 حرف.");
  if (lastname.length < 2 || lastname.length > 32) throw apiError(400, "invalid_name", "اسم العائلة لازم يكون من ٢ لـ32 حرف.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 96) throw apiError(400, "invalid_email", "البريد الإلكتروني غير صحيح.");
  if (telephone.length < 8 || telephone.length > 32) throw apiError(400, "invalid_phone", "رقم الهاتف غير صحيح.");
  return { firstname, lastname, email, telephone };
}

export async function updateProfile(customerId: number, input: ProfileInput) {
  const value = clean(input);
  const taken = await db.customer.findFirst({
    where: { email: value.email, customer_id: { not: customerId } },
    select: { customer_id: true },
  });
  if (taken) throw apiError(409, "email_taken", "البريد ده مستخدم في حساب تاني.");

  await db.customer.update({
    where: { customer_id: customerId },
    data: {
      firstname: value.firstname,
      lastname: value.lastname,
      email: value.email,
      telephone: value.telephone,
    },
  });
  return getCustomerProfile(customerId);
}

export async function changePassword(
  customerId: number,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const row = await db.customer.findUnique({
    where: { customer_id: customerId },
    select: { password: true, salt: true },
  });
  if (!row) throw apiError(404, "not_found", "الحساب مش موجود.");
  if (!verifyOcPassword(String(currentPassword ?? ""), row.password, row.salt)) {
    throw apiError(400, "bad_password", "كلمة السر الحالية غلط.");
  }
  if (String(newPassword ?? "").length < 6) throw apiError(400, "weak_password", "كلمة السر الجديدة لازم تكون ٦ حروف على الأقل.");
  if (String(newPassword ?? "").length > 200) throw apiError(400, "weak_password", "كلمة السر طويلة جداً.");

  const salt = makeSalt();
  await updateCustomerPassword(customerId, hashOcPassword(String(newPassword), salt), salt);
}
