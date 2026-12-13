import type { ManufacturerSummary } from "@yiti/shared";
import { db } from "../common/db";
import { decodeEntitiesOnce } from "../common/html";

/**
 * Brands for the brands page.
 *
 * Only brands that actually hold products are returned: the catalogue carries
 * 198 manufacturer rows while most products have manufacturer_id 0, so listing
 * every row would fill the page with brands whose link leads to an empty
 * listing. Names are trimmed for display (the stored values carry stray tabs
 * and spaces); the stored text is left alone.
 */
export async function listManufacturers(storeId = 0): Promise<ManufacturerSummary[]> {
  const [rows, counts] = await Promise.all([
    db.manufacturer.findMany({
      select: { manufacturer_id: true, name: true, image: true },
    }),
    db.product.groupBy({
      by: ["manufacturer_id"],
      where: {
        status: true,
        manufacturer_id: { gt: 0 },
        productToStores: { some: { store_id: storeId } },
      },
      _count: { product_id: true },
    }),
  ]);

  const countsById = new Map(counts.map((row) => [row.manufacturer_id, row._count.product_id]));

  return rows
    .map((row) => ({
      id: row.manufacturer_id,
      name: decodeEntitiesOnce(row.name).replace(/\s+/g, " ").trim(),
      image: row.image,
      productCount: countsById.get(row.manufacturer_id) ?? 0,
    }))
    .filter((row) => row.name !== "" && row.productCount > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "ar"));
}

export type AdminManufacturerRow = {
  id: number;
  name: string;
  image: string;
  productCount: number;
};

/**
 * Every brand, including the ones holding no products.
 *
 * The storefront hides an empty brand; the dashboard must show it, because an
 * empty brand is exactly the row someone is about to fix or remove.
 */
export async function listAllManufacturers(): Promise<AdminManufacturerRow[]> {
  const [rows, counts] = await Promise.all([
    db.manufacturer.findMany({
      select: { manufacturer_id: true, name: true, image: true, sort_order: true },
      orderBy: [{ sort_order: "asc" }, { manufacturer_id: "asc" }],
    }),
    db.product.groupBy({ by: ["manufacturer_id"], _count: { product_id: true } }),
  ]);
  const countsById = new Map(counts.map((row) => [row.manufacturer_id, row._count.product_id]));
  return rows.map((row) => ({
    id: row.manufacturer_id,
    name: decodeEntitiesOnce(row.name).replace(/\s+/g, " ").trim(),
    image: row.image ?? "",
    sortOrder: row.sort_order,
    productCount: countsById.get(row.manufacturer_id) ?? 0,
  }));
}

export async function createManufacturer(input: { name: string; image: string }): Promise<number> {
  const row = await db.manufacturer.create({
    data: { name: input.name, image: input.image, sort_order: 0, date_added: new Date() },
    select: { manufacturer_id: true },
  });
  return row.manufacturer_id;
}

export async function updateManufacturer(
  id: number,
  input: { name?: string; image?: string },
): Promise<void> {
  await db.manufacturer.update({
    where: { manufacturer_id: id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.image !== undefined ? { image: input.image } : {}),
    },
  });
}

/** Removes a brand, but never one that still holds products. */
export async function deleteManufacturer(id: number): Promise<void> {
  const products = await db.product.count({ where: { manufacturer_id: id } });
  if (products > 0) throw new Error("brand-in-use");
  await db.manufacturer.delete({ where: { manufacturer_id: id } });
}
