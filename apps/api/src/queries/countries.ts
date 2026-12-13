import { db } from "../common/db";

/**
 * The countries the store ships to.
 *
 * Same fields the old admin's country editor writes: the name, both ISO codes,
 * the address format, whether a postcode is required, and whether the country
 * is offered. A country that an address or a zone still points at is not
 * removed, so the old orders keep their address intact.
 */

export type AdminCountry = {
  id: number;
  name: string;
  isoCode2: string;
  isoCode3: string;
  addressFormat: string;
  postcodeRequired: boolean;
  status: boolean;
  zoneCount: number;
};

export type CountryInput = {
  name: string;
  isoCode2: string;
  isoCode3: string;
  addressFormat: string;
  postcodeRequired: boolean;
  status: boolean;
};

export async function listCountries(): Promise<AdminCountry[]> {
  const [rows, zones] = await Promise.all([
    db.country.findMany({ orderBy: { name: "asc" } }),
    db.zone.groupBy({ by: ["country_id"], _count: { zone_id: true } }),
  ]);
  const zoneById = new Map(zones.map((row) => [row.country_id, row._count.zone_id]));
  return rows.map((row) => ({
    id: row.country_id,
    name: row.name,
    isoCode2: row.iso_code_2,
    isoCode3: row.iso_code_3,
    addressFormat: row.address_format,
    postcodeRequired: row.postcode_required,
    status: row.status,
    zoneCount: zoneById.get(row.country_id) ?? 0,
  }));
}

export async function createCountry(input: CountryInput): Promise<number> {
  const created = await db.country.create({
    data: {
      name: input.name,
      iso_code_2: input.isoCode2,
      iso_code_3: input.isoCode3,
      address_format: input.addressFormat,
      postcode_required: input.postcodeRequired,
      status: input.status,
    },
    select: { country_id: true },
  });
  return created.country_id;
}

export async function updateCountry(id: number, input: CountryInput): Promise<void> {
  await db.country.update({
    where: { country_id: id },
    data: {
      name: input.name,
      iso_code_2: input.isoCode2,
      iso_code_3: input.isoCode3,
      address_format: input.addressFormat,
      postcode_required: input.postcodeRequired,
      status: input.status,
    },
  });
}

export async function deleteCountry(id: number): Promise<void> {
  const [zones, addresses] = await Promise.all([
    db.zone.count({ where: { country_id: id } }),
    db.address.count({ where: { country_id: id } }),
  ]);
  if (zones > 0 || addresses > 0) throw new Error("country-in-use");
  await db.country.delete({ where: { country_id: id } });
}
