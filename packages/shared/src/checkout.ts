/**
 * Checkout form validation.
 *
 * Plain functions so the rules can be checked without a browser
 * (scripts/cart-check.mjs) and reused by a server action later.
 */

export type CheckoutFields = {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  notes: string;
  /** The old store's own address block, filled field by field. */
  company?: string;
  address2?: string;
  postcode?: string;
  countryId?: number;
  zoneId?: number;
};

export type CheckoutErrors = Partial<Record<keyof CheckoutFields, string>>;

export const emptyCheckout: CheckoutFields = {
  name: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  notes: "",
};

/** Digits, spaces, dashes and a leading + only. */
export function normalisePhone(value: string): string {
  return value.replace(/[\s()-]/g, "");
}

export function validateCheckout(fields: CheckoutFields): CheckoutErrors {
  const errors: CheckoutErrors = {};

  const name = fields.name.trim();
  if (name.length < 3) errors.name = "اكتب الاسم الكامل (3 حروف على الأقل).";
  else if (name.length > 80) errors.name = "الاسم أطول من اللازم.";

  const phone = normalisePhone(fields.phone);
  if (!/^\+?\d{8,15}$/.test(phone)) errors.phone = "رقم الهاتف لازم يكون من 8 إلى 15 رقم.";

  const email = fields.email.trim();
  if (email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = "البريد الإلكتروني مش صحيح.";
  }

  const address = fields.address.trim();
  if (address.length < 5) errors.address = "اكتب العنوان بالتفصيل.";
  else if (address.length > 200) errors.address = "العنوان أطول من اللازم.";

  const city = fields.city.trim();
  if (city.length < 2) errors.city = "اكتب المدينة.";

  if (fields.notes.trim().length > 500) errors.notes = "الملاحظات أطول من اللازم.";
  if ((fields.postcode ?? "").trim().length > 10) errors.postcode = "صندوق البريد أطول من اللازم.";

  return errors;
}

export function isValid(errors: CheckoutErrors): boolean {
  return Object.keys(errors).length === 0;
}
