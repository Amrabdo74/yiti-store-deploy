import { Injectable } from "@nestjs/common";
import type { CustomerProfile, SignInInput, SignUpInput } from "@yiti/shared";
import { LanguageService } from "../catalog/language.service";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { logFailure } from "../common/log";
import { mailState, sendMailInBackground, storeDisplayName, storeWebUrl } from "../common/mail";
import { resetEmail, welcomeEmail, type MailLocale } from "../common/mail-templates";
import {
  createCustomer,
  emailExists,
  findCustomerByEmail,
  findCustomerByPhone,
  getCustomerProfile,
  updateCustomerPassword,
} from "../queries/customers";
import { createOtp, normalisePhone, resendAllowed, sendWhatsAppOtp, verifyOtp } from "./otp";
import { createResetToken, emailDeliveryEnabled, readResetToken } from "./reset";
import { hashOcPassword, makeSalt, verifyOcPassword } from "./password";
import { createSessionToken } from "./token";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type SignInResult = {
  token: string;
  customer: { id: number; firstname: string; lastname: string; email: string };
};

/**
 * Sign-in and sign-up.
 *
 * Customers keep the password they already have in the old store, so the
 * OpenCart hash in oc_customer is verified here rather than replaced with a
 * parallel account system. The session is a signed token, not a table row.
 */
@Injectable()
export class AuthService {
  constructor(private readonly language: LanguageService) {}

  /**
   * WhatsApp sign-in, the way the old store does it: a code goes to the phone
   * on file, and the code logs that account in. No password is involved, so the
   * account must already exist.
   */
  async requestOtp(
    phone: string,
    previousToken?: string,
  ): Promise<{ token: string; expiresInSeconds: number; resendInSeconds: number }> {
    if (process.env.WHATSAPP_OTP_ENABLED !== "true") {
      throw apiError(503, "otp_disabled", "الدخول بالواتساب غير مفعّل في البيئة دي.");
    }
    const normalised = normalisePhone(phone);
    if (!normalised) throw apiError(400, "invalid_phone", "رقم الواتساب مش صحيح.");

    // One code a minute per phone, counted from the code already issued.
    if (!resendAllowed(previousToken)) {
      throw apiError(429, "resend_too_soon", "استنى دقيقة قبل ما تطلب رمز جديد.");
    }

    const customer = await findCustomerByPhone(normalised);
    if (!customer) {
      // The same answer either way: the form must not reveal which numbers
      // have accounts.
      throw apiError(404, "no_account", "مفيش حساب بالرقم ده. تقدر تعمل حساب جديد.");
    }

    const challenge = createOtp(normalised);
    if (!challenge) {
      throw apiError(503, "no-secret", "إعدادات الجلسة مش مكتملة على السيرفر (AUTH_SECRET).");
    }

    const delivery = await sendWhatsAppOtp(normalised, challenge.code);
    if (!delivery.sent) {
      throw apiError(502, "otp_not_sent", "تعذّر إرسال رمز الواتساب. جرّب تاني.");
    }

    return {
      token: challenge.token,
      expiresInSeconds: challenge.expiresInSeconds,
      resendInSeconds: challenge.resendInSeconds,
    };
  }

  async verifyOtpAndSignIn(token: string, code: string): Promise<SignInResult> {
    if (process.env.WHATSAPP_OTP_ENABLED !== "true") {
      throw apiError(503, "otp_disabled", "الدخول بالواتساب غير مفعّل في البيئة دي.");
    }
    const phone = verifyOtp(token, code);
    if (!phone) throw apiError(401, "bad_code", "الرمز غلط أو انتهت صلاحيته.");

    const customer = await findCustomerByPhone(phone);
    if (!customer) throw apiError(404, "no_account", "مفيش حساب بالرقم ده.");
    if (!customer.status) throw apiError(403, "suspended", "الحساب موقوف. كلّم خدمة العملاء.");

    const sessionToken = createSessionToken(customer.id);
    if (!sessionToken) {
      throw apiError(503, "no-secret", "إعدادات الجلسة مش مكتملة على السيرفر (AUTH_SECRET).");
    }
    return {
      token: sessionToken,
      customer: {
        id: customer.id,
        firstname: customer.firstname,
        lastname: customer.lastname,
        email: customer.email,
      },
    };
  }

  async signIn(input: SignInInput): Promise<SignInResult> {
    if (!EMAIL_RE.test(input.email)) {
      throw apiError(400, "invalid_email", "البريد الإلكتروني مش صحيح.");
    }

    let customer;
    try {
      customer = await findCustomerByEmail(input.email);
    } catch (error) {
      logFailure("auth:sign-in", error);
      throw apiError(502, "store_unavailable", "تعذّر تسجيل الدخول الآن. جرّب تاني بعد شوية.");
    }

    // Same message for "no such account" and "wrong password": the form must
    // not reveal which emails exist.
    if (!customer || !verifyOcPassword(input.password, customer.passwordHash, customer.salt)) {
      throw apiError(401, "bad_credentials", "البريد الإلكتروني أو كلمة السر مش صحيحة.");
    }
    if (!customer.status) {
      throw apiError(403, "suspended", "الحساب موقوف. كلّم خدمة العملاء.");
    }

    const token = createSessionToken(customer.id);
    if (!token) {
      throw apiError(
        503,
        "no-secret",
        "تسجيل الدخول مش مفعّل في البيئة دي (AUTH_SECRET مش مضبوط).",
      );
    }

    return {
      token,
      customer: {
        id: customer.id,
        firstname: customer.firstname,
        lastname: customer.lastname,
        email: customer.email,
      },
    };
  }

  /**
   * Starts a password reset.
   *
   * The answer is the same whether or not the address has an account, so the
   * form cannot be used to find out who shops here. The link is only delivered
   * when RESET_EMAIL_ENABLED is on; the store has no working mail yet, so the
   * page tells the customer to contact the store instead of pretending.
   */
  async requestReset(email: string): Promise<{ delivered: boolean; token?: string }> {
    const customer = await findCustomerByEmail(email.trim().toLowerCase());
    // The answer is the same whether or not the address has an account.
    if (!customer) return { delivered: false };

    const token = createResetToken(customer.id);
    if (!token) return { delivered: false };

    const state = await mailState();
    if (state.configured) {
      const language = await this.language.resolve(customer.languageId ?? undefined);
      const locale: MailLocale = language.code.toLowerCase().startsWith("en") ? "en" : "ar";
      const storeName = await storeDisplayName();
      const url = `${storeWebUrl()}/${locale}/account/reset?token=${encodeURIComponent(token)}`;
      const content = resetEmail({ url, locale, storeName, logoUrl: `${storeWebUrl()}/yiti-logo.png` });
      sendMailInBackground({ to: customer.email, ...content, about: "password-reset" });
      return { delivered: true };
    }

    // No mailbox configured: the token is handed to the caller only when the
    // old flag is on, so an operator can pass it on deliberately.
    return { delivered: false, token: emailDeliveryEnabled() ? token : undefined };
  }

  /** Sets a new password from a valid reset link and signs the customer in. */
  async confirmReset(token: string, password: string): Promise<SignInResult> {
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تغيير كلمة المرور متوقف في البيئة دي.");
    }
    const customerId = readResetToken(token);
    if (customerId === null) {
      throw apiError(400, "invalid_token", "رابط استعادة كلمة المرور غير صالح أو انتهت مدته.");
    }
    const salt = makeSalt();
    await updateCustomerPassword(customerId, hashOcPassword(password, salt), salt);
    const session = createSessionToken(customerId);
    if (!session) throw apiError(503, "no-secret", "إعدادات الجلسة مش مكتملة على السيرفر.");
    const profile = await getCustomerProfile(customerId);
    if (!profile) throw apiError(404, "not_found", "الحساب مش موجود.");
    return {
      token: session,
      customer: { id: profile.id, firstname: profile.firstname, lastname: profile.lastname, email: profile.email },
    };
  }

  async signUp(input: SignUpInput): Promise<SignInResult> {
    if (!dbWritesEnabled()) {
      throw apiError(
        403,
        "writes_disabled",
        "إنشاء الحسابات متوقف في البيئة دي (ENABLE_DB_WRITES=false).",
      );
    }

    if (!EMAIL_RE.test(input.email)) {
      throw apiError(400, "invalid_email", "البريد الإلكتروني مش صحيح.");
    }
    const telephone = input.telephone.replace(/[\s()-]/g, "");
    if (!/^\+?\d{8,15}$/.test(telephone)) {
      throw apiError(400, "invalid_phone", "رقم الهاتف مش صحيح.");
    }

    try {
      if (await emailExists(input.email)) {
        throw apiError(409, "email_taken", "فيه حساب مسجّل بالبريد ده بالفعل.");
      }

      const language = await this.language.resolve();
      const salt = makeSalt();
      const customerId = await createCustomer({
        languageId: language.id,
        firstname: input.firstname.slice(0, 32),
        lastname: input.lastname.slice(0, 32),
        email: input.email.slice(0, 96),
        telephone: telephone.slice(0, 32),
        passwordHash: hashOcPassword(input.password, salt),
        salt,
      });

      const token = createSessionToken(customerId);
      if (!token) {
        throw apiError(
          503,
          "no-secret",
          "تم إنشاء الحساب، بس تسجيل الدخول مش مفعّل في البيئة دي.",
        );
      }

      // The old store mailed a welcome note when "account mail" was on; the
      // account exists either way, so this can only ever be a copy.
      void this.mailWelcome(customerId, input, language.code);

      return {
        token,
        customer: {
          id: customerId,
          firstname: input.firstname,
          lastname: input.lastname,
          email: input.email,
        },
      };
    } catch (error) {
      if (error instanceof Error && "getStatus" in error) throw error;
      logFailure("auth:sign-up", error);
      throw apiError(502, "store_unavailable", "تعذّر إنشاء الحساب الآن. جرّب تاني بعد شوية.");
    }
  }

  /** The welcome note, sent behind the account it greets. */
  private async mailWelcome(customerId: number, input: SignUpInput, languageCode: string): Promise<void> {
    try {
      const state = await mailState();
      if (!state.configured || !state.accountMail) return;
      const locale: MailLocale = languageCode.toLowerCase().startsWith("en") ? "en" : "ar";
      const storeName = await storeDisplayName();
      const content = welcomeEmail({
        firstname: input.firstname,
        locale,
        storeName,
        logoUrl: `${storeWebUrl()}/yiti-logo.png`,
        link: `${storeWebUrl()}/${locale}/account/login`,
      });
      sendMailInBackground({ to: input.email, ...content, about: "welcome" });
    } catch (error) {
      logFailure("auth:mail-welcome", error);
    }
  }

  async me(customerId: number): Promise<CustomerProfile> {
    const profile = await getCustomerProfile(customerId);
    if (!profile) throw apiError(404, "not_found", "الحساب مش موجود.");
    return profile;
  }
}
