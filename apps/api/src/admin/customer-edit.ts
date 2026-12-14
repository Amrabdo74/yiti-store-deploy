import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The customer editor, with the seller block the old admin carries.
 *
 * In this store a seller IS a customer: the store's name, its commission and
 * whether it is approved live in oc_ka_vendor and oc_ka_vendor_description,
 * keyed by the same customer id. Editing a customer here never touches the
 * password or the salt: those have their own path and a wrong write locks the
 * person out.
 */
export type CustomerEditInput = {
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  status: boolean;
  customerGroupId: number;
  /** «كن بائعًا»: whether this customer also runs a seller store. */
  isSeller: boolean;
  storeName: string;
  commission?: number;
};

export async function updateCustomerDetails(id: number, input: CustomerEditInput): Promise<void> {
  const existing = await db.customer.findUnique({
    where: { customer_id: id },
    select: { customer_id: true },
  });
  if (!existing) throw apiError(404, "not_found", "العميل مش موجود.");

  const firstname = String(input.firstname ?? "").trim();
  const lastname = String(input.lastname ?? "").trim();
  const email = String(input.email ?? "").trim();
  const telephone = String(input.telephone ?? "").trim();
  if (firstname === "" || lastname === "") throw apiError(400, "name_required", "الاسم الأول واسم العائلة مطلوبين.");
  if (email === "" || !email.includes("@")) throw apiError(400, "email_required", "البريد الالكتروني مطلوب.");
  const groupId = Number(input.customerGroupId);
  if (!Number.isInteger(groupId) || groupId <= 0) throw apiError(400, "group_required", "مجموعة العميل مطلوبة.");

  await db.customer.update({
    where: { customer_id: id },
    data: { firstname, lastname, email, telephone, status: Boolean(input.status), customer_group_id: groupId },
  });

  if (!input.isSeller) return;

  const storeName = String(input.storeName ?? "").trim();
  if (storeName === "") throw apiError(400, "store_required", "اسم المتجر مطلوب للبائع.");

  const language = await db.language.findFirst({ select: { language_id: true }, orderBy: { sort_order: "asc" } });
  const languageId = language?.language_id ?? 1;
  const commission = Number(input.commission ?? 0);

  await db.kaVendor.upsert({
    where: { customer_id: id },
    create: {
      customer_id: id,
      vendor_custom_field: "",
      vendor_status: true,
      product_limit: 0,
      store_commission: Number.isFinite(commission) ? commission : 0,
      vendor_logo: "",
    },
    update: {
      ...(Number.isFinite(commission) ? { store_commission: commission } : {}),
    },
  });

  await db.kaVendorDescription.upsert({
    where: { customer_id_language_id: { customer_id: id, language_id: languageId } },
    create: { customer_id: id, language_id: languageId, name: storeName, description: "" },
    update: { name: storeName },
  });
}
