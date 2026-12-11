import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * OpenCart 3 password hashes.
 *
 * The old store keeps `oc_customer.password` as
 * `sha1(salt + sha1(salt + sha1(password)))` with a 9 character salt in
 * `oc_customer.salt`. Existing customers must be able to sign in with the
 * password they already use, so the storefront verifies that exact scheme.
 * New passwords are written with the same scheme for the same reason.
 */
export function sha1(value: string): string {
  return createHash("sha1").update(value, "utf8").digest("hex");
}

export function hashOcPassword(password: string, salt: string): string {
  return sha1(salt + sha1(salt + sha1(password)));
}

export function makeSalt(): string {
  return randomBytes(6).toString("hex").slice(0, 9);
}

/** Constant-time comparison of two hex digests. */
export function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function verifyOcPassword(
  password: string,
  storedHash: string,
  salt: string,
): boolean {
  if (!password || !storedHash) return false;
  return safeEqualHex(hashOcPassword(password, salt), storedHash);
}
