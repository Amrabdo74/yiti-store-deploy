export type RegisterField =
  | "firstname"
  | "lastname"
  | "email"
  | "telephone"
  | "password"
  | "confirm"
  | "storeName"
  | "storePhone"
  | "storeCountry"
  | "storeState"
  | "bankDetails"
  | "storeTin"
  | "sellerPaypal"
  | "terms";

export type RegisterState = { errors?: Partial<Record<RegisterField, string>>; form?: string };

/** The fields each step owns, so a step only answers for its own inputs. */
export const STEP_FIELDS: Record<number, RegisterField[]> = {
  1: ["firstname", "lastname", "email", "telephone", "password", "confirm"],
  2: ["storeName", "storePhone", "storeCountry", "storeState"],
  3: ["bankDetails", "storeTin", "sellerPaypal", "terms"],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field-level checks, so each message can sit under its own input. */
export function validateStep(
  fields: Record<string, string>,
  step: number,
): Partial<Record<RegisterField, string>> {
  const errors: Partial<Record<RegisterField, string>> = {};
  if (step === 1) {
    if ((fields.firstname ?? "").length < 2) errors.firstname = "اكتب الاسم الأول (حرفين على الأقل).";
    if ((fields.lastname ?? "").length < 2) errors.lastname = "اكتب اسم العائلة (حرفين على الأقل).";
    if (!EMAIL_RE.test(fields.email ?? "")) errors.email = "البريد الإلكتروني مش صحيح.";
    if ((fields.telephone ?? "").replace(/\D/g, "").length < 8)
      errors.telephone = "رقم الهاتف لازم يكون 8 أرقام على الأقل.";
    if ((fields.password ?? "").length < 6) errors.password = "كلمة السر لازم 6 حروف على الأقل.";
    if ((fields.confirm ?? "") !== (fields.password ?? "")) errors.confirm = "كلمة السر وتأكيدها مش متطابقين.";
  }
  if (step === 2) {
    if ((fields.storeName ?? "").length < 2) errors.storeName = "اكتب اسم المتجر.";
    if ((fields.storePhone ?? "").replace(/\D/g, "").length < 6)
      errors.storePhone = "رقم هاتف المتجر لازم يكون 6 أرقام على الأقل.";
    if (!fields.storeCountry || Number(fields.storeCountry) <= 0) errors.storeCountry = "اختار الدولة.";
  }
  if (step === 3) {
    if ((fields.bankDetails ?? "").length < 10)
      errors.bankDetails = "اكتب بيانات الحساب البنكي (البنك، صاحب الحساب، رقم الحساب أو IBAN).";
    if ((fields.storeTin ?? "").length > 0 && (fields.storeTin ?? "").length < 4)
      errors.storeTin = "الرقم الضريبي قصير جدًا.";
    if ((fields.sellerPaypal ?? "").length > 0 && !EMAIL_RE.test(fields.sellerPaypal ?? ""))
      errors.sellerPaypal = "بريد PayPal مش صحيح.";
    if (fields.terms !== "on") errors.terms = "لازم توافق على الشروط والأحكام وسياسة الخصوصية.";
  }
  return errors;
}

/** Every step at once, for the request that actually creates the account. */
export function validateAll(fields: Record<string, string>): Partial<Record<RegisterField, string>> {
  return { ...validateStep(fields, 1), ...validateStep(fields, 2), ...validateStep(fields, 3) };
}
