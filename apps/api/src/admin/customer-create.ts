import { db } from "../common/db";
import { apiError } from "../common/errors";
import { hashOcPassword, makeSalt } from "../auth/password";

/**
 * إضافة: the old admin's «+» on البائعون.
 *
 * That button is `customer/customer/add` — the core OpenCart customer form, not a multivendor one — so this
 * creates a customer the way the old store's own `addCustomer` does:
 *
 *   salt     = token(9), a fresh 9 character salt
 *   password = sha1(salt + sha1(salt + sha1(password)))
 *   custom_field = json_encode(array()) — the empty JSON array, not a blank string
 *   date_added = NOW()
 *
 * and, when an address comes with the form, one `oc_address` row, with `oc_customer.address_id` set to it if the
 * form marks it default. Validation follows the old controller's validateForm: first and last name 1–32, an email
 * of at most 96 characters that parses and is not already taken, a telephone of 3–32, a password of 4–40 that
 * matches its confirmation, and for the address first/last name 1–32, address_1 3–128, city 2–128, and a postcode
 * of 2–10 when the country requires one.
 *
 * No mail and no notification is sent: creating a customer here writes rows and nothing else.
 */

export type NewCustomerAddress = {
  firstname: string;
  lastname: string;
  company?: string;
  address_1: string;
  address_2?: string;
  city: string;
  postcode?: string;
  country_id?: number;
  zone_id?: number;
  default?: boolean;
};

export type NewCustomerInput = {
  customerGroupId: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  password: string;
  confirm: string;
  newsletter?: boolean;
  status?: boolean;
  safe?: boolean;
  address?: NewCustomerAddress | null;
};

export type NewCustomerResult = { customerId: number; addressId: number | null };

const len = (value: string) => [...value].length;

export async function createCustomer(input: NewCustomerInput): Promise<NewCustomerResult> {
  const firstname = String(input.firstname ?? "").trim();
  const lastname = String(input.lastname ?? "").trim();
  const email = String(input.email ?? "").trim();
  const telephone = String(input.telephone ?? "").trim();
  const password = String(input.password ?? "");
  const confirm = String(input.confirm ?? "");

  if (len(firstname) < 1 || len(firstname) > 32) throw apiError(400, "firstname", "الاسم الأول لازم يكون من 1 إلى 32 حرف.");
  if (len(lastname) < 1 || len(lastname) > 32) throw apiError(400, "lastname", "اسم العائلة لازم يكون من 1 إلى 32 حرف.");
  if (len(email) > 96 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw apiError(400, "email", "البريد الالكتروني مش صحيح.");
  }
  const taken = await db.customer.findFirst({ where: { email }, select: { customer_id: true } });
  if (taken) throw apiError(400, "email_exists", "البريد الالكتروني مسجل بالفعل.");
  if (len(telephone) < 3 || len(telephone) > 32) throw apiError(400, "telephone", "رقم الهاتف لازم يكون من 3 إلى 32 رقم.");
  if (len(password) < 4 || len(password) > 40) throw apiError(400, "password", "كلمة المرور لازم تكون من 4 إلى 20 حرف.");
  if (password !== confirm) throw apiError(400, "confirm", "كلمة المرور وتأكيدها مش متطابقين.");

  const groupId = Number(input.customerGroupId);
  if (!Number.isInteger(groupId) || groupId <= 0) throw apiError(400, "group_required", "مجموعة العميل مطلوبة.");
  const group = await db.customerGroup.findUnique({
    where: { customer_group_id: groupId },
    select: { customer_group_id: true },
  });
  if (!group) throw apiError(400, "group_required", "مجموعة العميل مش موجودة.");

  const address = input.address ?? null;
  let countryRequiresPostcode = false;
  if (address) {
    const aFirst = String(address.firstname ?? "").trim();
    const aLast = String(address.lastname ?? "").trim();
    const aLine = String(address.address_1 ?? "").trim();
    const aCity = String(address.city ?? "").trim();
    if (len(aFirst) < 1 || len(aFirst) > 32) throw apiError(400, "address_firstname", "اسم صاحب العنوان لازم يكون من 1 إلى 32 حرف.");
    if (len(aLast) < 1 || len(aLast) > 32) throw apiError(400, "address_lastname", "كنية صاحب العنوان لازم تكون من 1 إلى 32 حرف.");
    if (len(aLine) < 3 || len(aLine) > 128) throw apiError(400, "address_1", "العنوان لازم يكون من 3 إلى 128 حرف.");
    if (len(aCity) < 2 || len(aCity) > 128) throw apiError(400, "city", "المدينة لازم تكون من 2 إلى 128 حرف.");
    const countryId = Number(address.country_id ?? 0);
    if (countryId > 0) {
      const country = await db.country.findUnique({
        where: { country_id: countryId },
        select: { postcode_required: true },
      });
      countryRequiresPostcode = Boolean(country?.postcode_required);
    }
    const postcode = String(address.postcode ?? "").trim();
    if (countryRequiresPostcode && (len(postcode) < 2 || len(postcode) > 10)) {
      throw apiError(400, "postcode", "الرمز البريدي لازم يكون من 2 إلى 10 أحرف للبلد ده.");
    }
  }

  const salt = makeSalt();
  const now = new Date();
  // The old insert leaves language_id to the column default; ours has to name one, so the store's own
  // default language is used, the same one the rest of the admin reads.
  const language = await db.language.findFirst({ select: { language_id: true }, orderBy: { sort_order: "asc" } });

  return db.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        customer_group_id: groupId,
        language_id: language?.language_id ?? 1,
        firstname,
        lastname,
        email,
        telephone,
        fax: "",
        password: hashOcPassword(password, salt),
        salt,
        custom_field: "[]",
        newsletter: Boolean(input.newsletter),
        ip: "",
        status: input.status !== false,
        safe: input.safe !== false,
        token: "",
        code: "",
        date_added: now,
      },
      select: { customer_id: true },
    });

    let addressId: number | null = null;
    if (address) {
      const created = await tx.address.create({
        data: {
          customer_id: customer.customer_id,
          firstname: String(address.firstname ?? "").trim(),
          lastname: String(address.lastname ?? "").trim(),
          company: String(address.company ?? ""),
          address_1: String(address.address_1 ?? "").trim(),
          address_2: String(address.address_2 ?? ""),
          city: String(address.city ?? "").trim(),
          postcode: String(address.postcode ?? "").trim(),
          country_id: Number(address.country_id ?? 0),
          zone_id: Number(address.zone_id ?? 0),
          custom_field: "[]",
        },
        select: { address_id: true },
      });
      addressId = created.address_id;
      if (address.default) {
        await tx.customer.update({
          where: { customer_id: customer.customer_id },
          data: { address_id: addressId },
        });
      }
    }

    return { customerId: customer.customer_id, addressId };
  });
}
