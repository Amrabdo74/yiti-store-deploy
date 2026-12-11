export type RegisterField =
  | "firstname"
  | "lastname"
  | "email"
  | "telephone"
  | "password"
  | "confirm"
  | "storeName"
  | "storeCountry";

export type RegisterState = { errors?: Partial<Record<RegisterField, string>>; form?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field-level checks, so each message can sit under its own input. */
export function validateStep(fields: Record<string, string>, step: number): Partial<Record<RegisterField, string>> {
  const errors: Partial<Record<RegisterField, string>> = {};
  if (step === 1) {
    if (fields.firstname.length < 2) errors.firstname = "اكتب الاسم الأول.";
    if (fields.lastname.length < 2) errors.lastname = "اكتب اسم العائلة.";
    if (!EMAIL_RE.test(fields.email)) errors.email = "البريد الإلكتروني مش صحيح.";
    if (fields.telephone.replace(/\D/g, "").length < 8) errors.telephone = "رقم الهاتف لازم يكون 8 أرقام على الأقل.";
    if (fields.password.length < 6) errors.password = "كلمة السر لازم 6 حروف على الأقل.";
    if (fields.confirm !== fields.password) errors.confirm = "كلمة السر وتأكيدها مش متطابقين.";
  }
  if (step === 2) {
    if (fields.storeName.length < 2) errors.storeName = "اكتب اسم المتجر.";
    if (!fields.storeCountry || Number(fields.storeCountry) <= 0) errors.storeCountry = "اختار الدولة.";
  }
  return errors;
}
