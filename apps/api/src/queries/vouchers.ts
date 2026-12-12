import { randomInt } from "node:crypto";
import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The gift vouchers the store has issued.
 *
 * A voucher is a code in oc_voucher with an amount, a sender and a receiver, and
 * a theme that decides the picture on the email. What has been spent from it is
 * kept in oc_voucher_history, so a voucher's remaining value is its amount minus
 * the history. The old dashboard lists them the same way and can switch one off.
 */
export type AdminVoucher = {
  id: number;
  code: string;
  fromName: string;
  fromEmail: string;
  toName: string;
  toEmail: string;
  amount: number;
  spent: number;
  status: boolean;
  dateAdded: string;
  orderId: number;
  themeId: number;
  themeName: string;
};

export async function listVouchers(): Promise<{
  rows: AdminVoucher[];
  themes: { id: number; name: string }[];
}> {
  const [vouchers, histories, themes, descriptions, languages] = await Promise.all([
    db.voucher.findMany({ orderBy: { voucher_id: "desc" }, take: 500 }),
    db.voucherHistory.findMany({ select: { voucher_id: true, amount: true } }),
    db.voucherTheme.findMany({ orderBy: { voucher_theme_id: "asc" } }),
    db.voucherThemeDescription.findMany({ select: { voucher_theme_id: true, language_id: true, name: true } }),
    db.language.findMany({ select: { language_id: true, code: true }, orderBy: { sort_order: "asc" } }),
  ]);

  const arabic = languages.find((row) => row.code === "ar")?.language_id ?? languages[0]?.language_id ?? 1;
  const themeName = new Map<number, string>();
  for (const row of descriptions) {
    if (row.language_id === arabic) themeName.set(row.voucher_theme_id, row.name);
  }
  for (const row of descriptions) {
    if (!themeName.has(row.voucher_theme_id)) themeName.set(row.voucher_theme_id, row.name);
  }

  const spent = new Map<number, number>();
  for (const row of histories) {
    spent.set(row.voucher_id, (spent.get(row.voucher_id) ?? 0) + Number(row.amount));
  }

  return {
    rows: vouchers.map((voucher) => ({
      id: voucher.voucher_id,
      code: voucher.code,
      fromName: voucher.from_name,
      fromEmail: voucher.from_email,
      toName: voucher.to_name,
      toEmail: voucher.to_email,
      amount: Number(voucher.amount),
      spent: spent.get(voucher.voucher_id) ?? 0,
      status: voucher.status,
      dateAdded: voucher.date_added.toISOString(),
      orderId: voucher.order_id,
      themeId: voucher.voucher_theme_id,
      themeName: themeName.get(voucher.voucher_theme_id) ?? "",
    })),
    themes: themes.map((theme) => ({ id: theme.voucher_theme_id, name: themeName.get(theme.voucher_theme_id) ?? `#${theme.voucher_theme_id}` })),
  };
}

/** A code the store has never used, in the ten characters the column allows. */
async function freshCode(): Promise<string> {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = "";
    for (let index = 0; index < 10; index += 1) code += alphabet[randomInt(alphabet.length)];
    const taken = await db.voucher.findFirst({ where: { code }, select: { voucher_id: true } });
    if (!taken) return code;
  }
  throw apiError(500, "code_failed", "تعذّر توليد كود جديد، جرّب تاني.");
}

export async function createVoucher(input: {
  fromName: string;
  fromEmail: string;
  toName: string;
  toEmail: string;
  amount: number;
  themeId: number;
  message: string;
}): Promise<{ id: number; code: string }> {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw apiError(400, "invalid_amount", "المبلغ لازم يكون أكبر من صفر.");
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email.test(input.fromEmail) || !email.test(input.toEmail)) throw apiError(400, "invalid_email", "الإيميل مش صحيح.");
  const theme = await db.voucherTheme.findUnique({ where: { voucher_theme_id: input.themeId }, select: { voucher_theme_id: true } });
  if (!theme) throw apiError(400, "invalid_theme", "قالب الكارت مش موجود.");

  const code = await freshCode();
  const created = await db.voucher.create({
    data: {
      order_id: 0,
      code,
      from_name: input.fromName.slice(0, 64),
      from_email: input.fromEmail.slice(0, 96),
      to_name: input.toName.slice(0, 64),
      to_email: input.toEmail.slice(0, 96),
      voucher_theme_id: input.themeId,
      message: input.message.slice(0, 1000),
      amount,
      status: true,
      date_added: new Date(),
    },
    select: { voucher_id: true },
  });
  return { id: created.voucher_id, code };
}

export async function setVoucherStatus(id: number, status: boolean): Promise<void> {
  const existing = await db.voucher.findUnique({ where: { voucher_id: id }, select: { voucher_id: true } });
  if (!existing) throw apiError(404, "not_found", "الكارت مش موجود.");
  await db.voucher.update({ where: { voucher_id: id }, data: { status } });
}

export async function deleteVoucher(id: number): Promise<void> {
  const existing = await db.voucher.findUnique({ where: { voucher_id: id }, select: { voucher_id: true } });
  if (!existing) throw apiError(404, "not_found", "الكارت مش موجود.");
  const used = await db.voucherHistory.count({ where: { voucher_id: id } });
  if (used > 0) throw apiError(409, "voucher_used", "الكارت اتصرف منه، مش هينفع يتحذف. اقفله بدل ما تحذفه.");
  await db.voucher.delete({ where: { voucher_id: id } });
}
