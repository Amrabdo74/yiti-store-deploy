import { db } from "../common/db";

/**
 * The regions inside each country.
 *
 * The old admin lists them as الدولة · اسم المنطقة · رمز المنطقة, and its
 * editor writes the name, the code and whether the zone is offered. `smsa_city_id`
 * is the shipping carrier's own id for the city and is carried through untouched.
 */

export type AdminZone = {
  id: number;
  name: string;
  code: string;
  status: boolean;
  countryId: number;
  countryName: string;
  addressCount: number;
};

export type ZoneInput = {
  name: string;
  code: string;
  countryId: number;
  status: boolean;
};

export async function listZones(): Promise<AdminZone[]> {
  const [rows, addresses] = await Promise.all([
    db.zone.findMany({ orderBy: [{ country_id: "asc" }, { name: "asc" }], include: { country: { select: { name: true } } } }),
    db.address.groupBy({ by: ["zone_id"], _count: { address_id: true } }),
  ]);
  const addressById = new Map(addresses.map((row) => [row.zone_id, row._count.address_id]));
  return rows.map((row) => ({
    id: row.zone_id,
    name: row.name,
    code: row.code,
    status: row.status,
    countryId: row.country_id,
    countryName: row.country.name,
    addressCount: addressById.get(row.zone_id) ?? 0,
  }));
}

export async function createZone(input: ZoneInput): Promise<number> {
  const created = await db.zone.create({
    data: { name: input.name, code: input.code, country_id: input.countryId, status: input.status, smsa_city_id: "" },
    select: { zone_id: true },
  });
  return created.zone_id;
}

export async function updateZone(id: number, input: ZoneInput): Promise<void> {
  await db.zone.update({
    where: { zone_id: id },
    data: { name: input.name, code: input.code, country_id: input.countryId, status: input.status },
  });
}

export async function deleteZone(id: number): Promise<void> {
  const used = await db.address.count({ where: { zone_id: id } });
  if (used > 0) throw new Error("zone-in-use");
  await db.zone.delete({ where: { zone_id: id } });
}
