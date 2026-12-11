import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * Newsletter sign-ups.
 *
 * The old store keeps its list in oc_journal3_newsletter (the Journal3 theme's
 * own table), so a subscriber added here lands in the same place the old form
 * wrote to. An address that is already on the list is accepted again without
 * being stored twice: a shopper pressing the button twice is not an error.
 */
export async function subscribe(email: string, ip: string): Promise<{ already: boolean }> {
  const address = String(email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) || address.length > 256) {
    throw apiError(400, "invalid_email", "البريد الإلكتروني غير صحيح.");
  }

  const existing = await db.journal3Newsletter.findFirst({
    where: { email: address },
    select: { newsletter_id: true },
  });
  if (existing) return { already: true };

  await db.journal3Newsletter.create({
    data: { email: address, name: null, ip: String(ip ?? "").slice(0, 40), store_id: 0 },
  });
  return { already: false };
}
