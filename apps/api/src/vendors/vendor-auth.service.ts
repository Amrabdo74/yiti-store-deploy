import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { verifyOcPassword } from "../auth/password";
import { createVendorToken } from "../auth/token";
import { createOtp, normalisePhone, resendAllowed, sendWhatsAppOtp, verifyOtp } from "../auth/otp";
import { apiError } from "../common/errors";
import { logFailure } from "../common/log";
import { parseWith } from "../common/zod";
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
@Injectable()
export class VendorAuthService {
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
