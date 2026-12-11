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
