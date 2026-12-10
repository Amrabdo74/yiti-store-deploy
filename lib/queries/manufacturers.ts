import { db } from "@/lib/db";

export type ManufacturerSummary = { id: number; name: string; image: string | null };

/** Brands for the brands page: every manufacturer the catalogue knows. */
export async function listManufacturers(): Promise<ManufacturerSummary[]> {
  const rows = await db.manufacturer.findMany({
    select: { manufacturer_id: true, name: true, image: true },
    orderBy: { name: "asc" },
  });

  return rows
    .filter((row) => row.name.trim() !== "")
    .map((row) => ({ id: row.manufacturer_id, name: row.name, image: row.image }));
}
