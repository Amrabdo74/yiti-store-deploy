import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { verifyOcPassword } from "../auth/password";
import { createVendorToken } from "../auth/token";
import { createOtp, normalisePhone, resendAllowed, sendWhatsAppOtp, verifyOtp } from "../auth/otp";
import { apiError } from "../common/errors";
import { logFailure } from "../common/log";
import { parseWith } from "../common/zod";
import { dbWritesEnabled } from "../common/flags";
import { hashOcPassword, makeSalt } from "../auth/password";
import { LanguageService } from "../catalog/language.service";
import { createSellerAccount, sellerGroupId } from "../queries/vendors";
import { emailExists } from "../queries/customers";
import { findSellerByEmail, findSellerByPhone, getSellerProfile, type SellerProfile } from "../queries/vendors";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(96),
  password: z.string().min(1).max(200),
});

const otpRequestSchema = z.object({
  phone: z.string().trim().min(8).max(32),
  previousToken: z.string().min(10).max(2000).optional(),
});

export type VendorSession = { token: string; seller: SellerProfile };

/**
 * Seller sign-in.
 *
 * The seller is a customer row, so the password check is the storefront's own
 * (OpenCart's hash). What makes it a seller session is the role inside the
 * token, not a second account.
 */
const registerSchema = z
  .object({
    firstname: z.string().trim().min(2).max(32),
    lastname: z.string().trim().min(2).max(32),
    email: z.string().trim().toLowerCase().min(3).max(96),
    password: z.string().min(6).max(200),
    confirm: z.string().min(6).max(200),
    telephone: z.string().trim().min(8).max(32),
    storeName: z.string().trim().min(2).max(256),
    storePhone: z.string().trim().min(6).max(32),
    storeAddress: z.string().trim().max(255).default(""),
    storeCity: z.string().trim().max(200).default(""),
    storeCountry: z.coerce.number().int().min(0).max(9999),
    storeState: z.coerce.number().int().min(0).max(9999),
    storeZipcode: z.string().trim().max(11).default(""),
    bankDetails: z.string().trim().max(356).default(""),
    storeTin: z.string().trim().max(64).default(""),
    sellerPaypal: z.string().trim().max(96).default(""),
    storeLogo: z.string().trim().max(255).default(""),
    storeBanner: z.string().trim().max(255).default(""),
  })
  .refine((value) => value.password === value.confirm, {
    message: "كلمة السر وتأكيدها مش متطابقين.",
    path: ["confirm"],
  });

@Injectable()
export class VendorAuthService {
  constructor(private readonly language: LanguageService) {}

  async login(body: unknown): Promise<VendorSession> {
    const input = parseWith(loginSchema, body);

    let seller;
    try {
      seller = await findSellerByEmail(input.email);
    } catch (error) {
      logFailure("vendor:login", error);
      throw apiError(502, "store_unavailable", "تعذّر تسجيل الدخول الآن. جرّب تاني بعد شوية.");
    }

    // One answer for "no such seller" and "wrong password", so the form never
    // says which emails have shops.
    if (!seller || !verifyOcPassword(input.password, seller.passwordHash, seller.salt)) {
      throw apiError(401, "bad_credentials", "البريد الإلكتروني أو كلمة السر مش صحيحة.");
    }
    if (!seller.status) {
      throw apiError(403, "suspended", "الحساب موقوف. كلّم إدارة المتجر.");
    }

    const profile = await getSellerProfile(seller.id);
    if (!profile?.store) {
      throw apiError(403, "no_store", "مفيش متجر مرتبط بالحساب ده.");
    }
    if (profile.store.removed) {
      throw apiError(403, "store_removed", "المتجر ده اتشال من المنصة. كلّم إدارة المتجر.");
    }

    const token = createVendorToken(seller.id);
    if (!token) {
      throw apiError(503, "no-secret", "تسجيل الدخول مش مفعّل في البيئة دي (AUTH_SECRET مش مضبوط).");
    }
    return { token, seller: profile };
  }

  /** WhatsApp sign-in for sellers, the same code flow the storefront uses. */
  async requestOtp(body: unknown): Promise<{ token: string; expiresInSeconds: number; resendInSeconds: number }> {
    const input = parseWith(otpRequestSchema, body);
    if (process.env.WHATSAPP_OTP_ENABLED !== "true") {
      throw apiError(503, "otp_disabled", "الدخول بالواتساب غير مفعّل في البيئة دي.");
    }
    const normalised = normalisePhone(input.phone);
    if (!normalised) throw apiError(400, "invalid_phone", "رقم الواتساب مش صحيح.");
    if (!resendAllowed(input.previousToken)) {
      throw apiError(429, "resend_too_soon", "استنى دقيقة قبل ما تطلب رمز جديد.");
    }

    const seller = await findSellerByPhone(normalised);
    if (!seller) throw apiError(404, "no_seller", "مفيش حساب بائع بالرقم ده.");

    const challenge = createOtp(normalised);
    if (!challenge) {
      throw apiError(503, "no-secret", "إعدادات الجلسة مش مكتملة على السيرفر (AUTH_SECRET).");
    }
    const delivery = await sendWhatsAppOtp(normalised, challenge.code);
    if (!delivery.sent) throw apiError(502, "otp_not_sent", "تعذّر إرسال رمز الواتساب. جرّب تاني.");

    return {
      token: challenge.token,
      expiresInSeconds: challenge.expiresInSeconds,
      resendInSeconds: challenge.resendInSeconds,
    };
  }

  async verifyOtp(body: unknown): Promise<VendorSession> {
    const { token, code } = parseWith(
      z.object({ token: z.string().min(10).max(2000), code: z.string().trim().min(4).max(10) }),
      body,
    );
    if (process.env.WHATSAPP_OTP_ENABLED !== "true") {
      throw apiError(503, "otp_disabled", "الدخول بالواتساب غير مفعّل في البيئة دي.");
    }

    const phone = verifyOtp(token, code);
    if (!phone) throw apiError(401, "bad_code", "الرمز غلط أو انتهت صلاحيته.");

    const seller = await findSellerByPhone(phone);
    if (!seller) throw apiError(404, "no_seller", "مفيش حساب بائع بالرقم ده.");
    if (!seller.status) throw apiError(403, "suspended", "الحساب موقوف. كلّم إدارة المتجر.");

    const profile = await getSellerProfile(seller.id);
    if (!profile?.store) throw apiError(403, "no_store", "مفيش متجر مرتبط بالحساب ده.");

    const sessionToken = createVendorToken(seller.id);
    if (!sessionToken) {
      throw apiError(503, "no-secret", "إعدادات الجلسة مش مكتملة على السيرفر (AUTH_SECRET).");
    }
    return { token: sessionToken, seller: profile };
  }

  /**
   * Seller registration, the old store's flow.
   *
   * It creates the customer and an unpublished shop, so the applicant can sign
   * in straight away while the shop waits for the admin's approval.
   */
  async register(body: unknown): Promise<{ sellerId: number; storeId: number; pending: boolean }> {
    if (!dbWritesEnabled()) {
      throw apiError(503, "writes_disabled", "التسجيل مقفول مؤقتًا. جرّب بعد شوية.");
    }
    const input = parseWith(registerSchema, body);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.email)) {
      throw apiError(400, "invalid_email", "البريد الإلكتروني مش صحيح.");
    }
    if (await emailExists(input.email)) {
      throw apiError(409, "email_taken", "البريد ده مستخدم في حساب تاني.");
    }

    const salt = makeSalt();
    const resolved = await this.language.resolve();
    const groupId = await sellerGroupId(resolved.id);

    let created: { sellerId: number; storeId: number };
    try {
      created = await createSellerAccount(
        {
          firstname: input.firstname,
          lastname: input.lastname,
          email: input.email,
          telephone: input.telephone,
          passwordHash: hashOcPassword(input.password, salt),
          salt,
          languageId: resolved.id,
          storeName: input.storeName,
          storePhone: input.storePhone,
          storeAddress: input.storeAddress,
          storeCity: input.storeCity,
          storeCountry: input.storeCountry,
          storeState: input.storeState,
          storeZipcode: input.storeZipcode,
          bankDetails: input.bankDetails,
          storeTin: input.storeTin,
          sellerPaypal: input.sellerPaypal,
          storeLogo: input.storeLogo,
          storeBanner: input.storeBanner,
        },
        groupId,
      );
    } catch (error) {
      logFailure("vendor:register", error);
      throw apiError(502, "register_failed", "تعذّر إنشاء حساب البائع الآن. جرّب تاني.");
    }

    return { ...created, pending: true };
  }

  /** The signed-in seller, read fresh so a suspension takes effect at once. */
  async me(sellerId: number): Promise<SellerProfile> {
    const profile = await getSellerProfile(sellerId);
    if (!profile) throw apiError(401, "unauthenticated", "سجّل الدخول بحساب البائع الأول.");
    if (!profile.store) throw apiError(403, "no_store", "مفيش متجر مرتبط بالحساب ده.");
    if (profile.store.removed) {
      throw apiError(403, "store_removed", "المتجر ده اتشال من المنصة. كلّم إدارة المتجر.");
    }
    return profile;
  }
}
