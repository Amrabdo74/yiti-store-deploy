import { db } from "../common/db";

/**
 * Gift certificates, read only.
 *
 * A certificate is a row in oc_voucher with a code, an amount and a status, and
 * the store's four styles are rows in oc_voucher_theme with a name per language.
 * This answers the two questions the storefront has to ask before anything is
 * spent: which styles exist, and whether a code is worth what it says it is.
 *
 * Nothing here writes: creating a certificate and taking its value off an order
 * are separate steps that have to happen together, and they are not built yet.
 */

export type VoucherTheme = { id: number; name: string; image: string };

export async function voucherThemes(languageIds: number[]): Promise<VoucherTheme[]> {
  const rows = await db.voucherTheme.findMany({
    select: { voucher_theme_id: true, image: true },
  });
  if (rows.length === 0) return [];

  // The names live in their own table, one row per language, and the schema does
  // not relate the two, so they are read by id rather than through a join.
  const names = await db.voucherThemeDescription.findMany({
    where: {
      voucher_theme_id: { in: rows.map((row) => row.voucher_theme_id) },
      language_id: { in: languageIds },
    },
    select: { voucher_theme_id: true, language_id: true, name: true },
  });

  return rows
    .map((row) => {
      const forTheme = names.filter((entry) => entry.voucher_theme_id === row.voucher_theme_id);
      const preferred =
        forTheme.find((entry) => entry.language_id === languageIds[0]) ?? forTheme[0];
      return { id: row.voucher_theme_id, name: preferred?.name ?? "", image: row.image };
    })
    .filter((theme) => theme.name !== "")
    .sort((a, b) => a.id - b.id);
}

export type VoucherCheck =
  | { valid: true; code: string; amount: number; toName: string; message: string }
  | { valid: false; reason: string };

/**
 * Whether a certificate code can be spent.
 *
 * A certificate that was never issued, has been used up (its history holds a
 * row for an order), or is switched off cannot be spent, and the answer says
 * which of those it is rather than just refusing.
 */
export async function checkVoucher(code: string): Promise<VoucherCheck> {
  const trimmed = code.trim();
  if (trimmed.length === 0) return { valid: false, reason: "اكتب كود القسيمة." };

  const voucher = await db.voucher.findFirst({
    where: { code: trimmed },
    select: { voucher_id: true, code: true, amount: true, status: true, to_name: true, message: true },
  });

  if (!voucher) return { valid: false, reason: "القسيمة مش موجودة." };
  if (!voucher.status) return { valid: false, reason: "القسيمة مش مفعّلة." };

  // A certificate is spent once its history holds a row for an order.
  const used = await db.voucherHistory.count({ where: { voucher_id: voucher.voucher_id } });
  if (used > 0) return { valid: false, reason: "القسيمة اتستخدمت قبل كده." };

  return {
    valid: true,
    code: voucher.code,
    amount: Number(voucher.amount ?? 0),
    toName: voucher.to_name,
    message: voucher.message,
  };
}
