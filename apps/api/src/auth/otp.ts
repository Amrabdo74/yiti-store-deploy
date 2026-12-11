import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/**
 * WhatsApp one-time codes, stateless.
 *
 * The old store sends a code by WhatsApp and then logs the customer in with it.
 * The code is not stored anywhere: the token handed to the browser carries the
 * phone, an expiry and a hash of the code, signed with AUTH_SECRET, so this
 * works without a session table and without a database write.
 *
 * Delivery is behind WHATSAPP_OTP_ENABLED and the provider's URL: the module
 * the old store uses (waclient.com) keeps its API shape inside encoded files,
 * so the request is a documented placeholder until the provider's contract is
 * confirmed. Nothing is sent while it is unset.
 */
const OTP_TTL_SECONDS = 5 * 60;

function secret(): string | null {
  const value = process.env.AUTH_SECRET;
  return value && value.length >= 16 ? value : null;
}

function hash(phone: string, code: string, key: string): string {
  return createHmac("sha256", key).update(`${phone}:${code}`).digest("base64url");
}

function sign(body: string, key: string): string {
  return createHmac("sha256", key).update(body).digest("base64url");
}

export type OtpChallenge = { token: string; code: string; expiresInSeconds: number };

/** Builds a code and the token that proves it, without storing either. */
export function createOtp(phone: string, now = Date.now()): OtpChallenge | null {
  const key = secret();
  if (!key) return null;

  const normalised = normalisePhone(phone);
  if (!normalised) return null;

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const payload = {
    phone: normalised,
    exp: Math.floor(now / 1000) + OTP_TTL_SECONDS,
    codeHash: hash(normalised, code, key),
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");

  return { token: `${body}.${sign(body, key)}`, code, expiresInSeconds: OTP_TTL_SECONDS };
}

/** True when the code belongs to the token and has not expired. */
export function verifyOtp(token: string, code: string, now = Date.now()): string | null {
  const key = secret();
  if (!key || !token.includes(".")) return null;

  const [body, signature] = token.split(".");
  const expected = sign(body, key);
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;

  let payload: { phone?: string; exp?: number; codeHash?: string };
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!payload.phone || !payload.exp || !payload.codeHash) return null;
  if (payload.exp * 1000 < now) return null;

  const candidate = Buffer.from(hash(payload.phone, code.trim(), key));
  const stored = Buffer.from(payload.codeHash);
  if (candidate.length !== stored.length || !timingSafeEqual(candidate, stored)) return null;

  return payload.phone;
}

/** Digits only, keeping the country code the customer typed. */
export function normalisePhone(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "").replace(/^\+/, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export type OtpDelivery = { sent: boolean; reason?: string };

/**
 * Sends the code through the WhatsApp provider.
 *
 * The payload below is the documented placeholder: `{ to, text }` with a bearer
 * token. When the provider's contract is known, only this function changes.
 */
export async function sendWhatsAppOtp(phone: string, code: string): Promise<OtpDelivery> {
  const url = process.env.WHATSAPP_OTP_URL;
  const token = process.env.WHATSAPP_OTP_TOKEN;
  if (process.env.WHATSAPP_OTP_ENABLED !== "true") return { sent: false, reason: "disabled" };
  if (!url || !token) return { sent: false, reason: "unconfigured" };

  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ to: phone, text: `رمز الدخول إلى متجر يتي: ${code}` }),
  });

  return response.ok ? { sent: true } : { sent: false, reason: `http ${response.status}` };
}
