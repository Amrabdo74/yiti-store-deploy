import { db } from "../common/db";
import { getLanguages } from "./languages";

/**
 * The voucher designs.
 *
 * The old admin lists them as اسم قالب القسيمة and edits the name (one per
 * language under the same id) and the image the voucher is printed with.
 */

export type AdminVoucherTheme = { id: number; name: string; image: string };

export type VoucherThemeInput = { name: string; image: string };

export async function listVoucherThemes(): Promise<AdminVoucherTheme[]> {
  // The two tables carry no relation in the schema, so they are joined here.
  const [themes, descriptions] = await Promise.all([
    db.voucherTheme.findMany({ orderBy: { voucher_theme_id: "asc" }, select: { voucher_theme_id: true, image: true } }),
    db.voucherThemeDescription.findMany({ select: { voucher_theme_id: true, language_id: true, name: true } }),
  ]);
  const nameById = new Map<number, { languageId: number; name: string }[]>();
  for (const row of descriptions) {
    const list = nameById.get(row.voucher_theme_id) ?? [];
    list.push({ languageId: row.language_id, name: row.name });
    nameById.set(row.voucher_theme_id, list);
  }
  return themes.map((theme) => ({
    id: theme.voucher_theme_id,
    image: theme.image,
    name: (nameById.get(theme.voucher_theme_id) ?? []).sort((a, b) => a.languageId - b.languageId)[0]?.name ?? "",
  }));
}

export async function createVoucherTheme(input: VoucherThemeInput): Promise<number> {
  const languages = await getLanguages();
  if (languages.length === 0) throw new Error("no language");
  const created = await db.voucherTheme.create({
    data: { image: input.image },
    select: { voucher_theme_id: true },
  });
  for (const language of languages) {
    await db.voucherThemeDescription.create({
      data: { voucher_theme_id: created.voucher_theme_id, language_id: language.id, name: input.name },
    });
  }
  return created.voucher_theme_id;
}

export async function updateVoucherTheme(id: number, input: VoucherThemeInput): Promise<void> {
  await db.voucherTheme.update({ where: { voucher_theme_id: id }, data: { image: input.image } });
  await db.voucherThemeDescription.updateMany({ where: { voucher_theme_id: id }, data: { name: input.name } });
}

export async function deleteVoucherTheme(id: number): Promise<void> {
  const used = await db.voucher.count({ where: { voucher_theme_id: id } });
  if (used > 0) throw new Error("voucher-theme-in-use");
  await db.voucherThemeDescription.deleteMany({ where: { voucher_theme_id: id } });
  await db.voucherTheme.delete({ where: { voucher_theme_id: id } });
}
