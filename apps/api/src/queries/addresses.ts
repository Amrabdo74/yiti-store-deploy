import { db } from "../common/db";

/** The customer's own address book (oc_address). */
export type AddressRow = {
  id: number;
  firstname: string;
  lastname: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  postcode: string;
  countryId: number;
  zoneId: number;
};

export async function listAddresses(customerId: number): Promise<AddressRow[]> {
  const rows = await db.address.findMany({
    where: { customer_id: customerId },
    select: {
      address_id: true,
      firstname: true,
      lastname: true,
      company: true,
      address_1: true,
      address_2: true,
      city: true,
      postcode: true,
      country_id: true,
      zone_id: true,
    },
    orderBy: { address_id: "asc" },
  });
  return rows.map((row) => ({
    id: row.address_id,
    firstname: row.firstname,
    lastname: row.lastname,
    company: row.company,
    address1: row.address_1,
    address2: row.address_2,
    city: row.city,
    postcode: row.postcode,
    countryId: row.country_id,
    zoneId: row.zone_id,
  }));
}

export type NewAddress = Omit<AddressRow, "id">;

export async function createAddress(customerId: number, input: NewAddress): Promise<number> {
  const row = await db.address.create({
    data: {
      customer_id: customerId,
      firstname: input.firstname,
      lastname: input.lastname,
      company: input.company,
      address_1: input.address1,
      address_2: input.address2,
      city: input.city,
      postcode: input.postcode,
      country_id: input.countryId,
      zone_id: input.zoneId,
      custom_field: "",
    },
    select: { address_id: true },
  });
  return row.address_id;
}

/** Deletes only when the row belongs to this customer; returns what it touched. */
export async function deleteAddress(customerId: number, addressId: number): Promise<number> {
  const result = await db.address.deleteMany({ where: { address_id: addressId, customer_id: customerId } });
  return result.count;
}

/** Countries with their zones, for the address form. */
export async function listCountries(): Promise<
  { id: number; name: string; zones: { id: number; name: string }[] }[]
> {
  // Only the countries the store sells to: the old store lists its enabled
  // ones, which is eight, not every row in the table.
  const rows = await db.country.findMany({
    where: { status: true },
    select: {
      country_id: true,
      name: true,
      zones: { select: { zone_id: true, name: true }, orderBy: { name: "asc" } },
    },
    orderBy: { name: "asc" },
  });
  return rows.map((row) => ({
    id: row.country_id,
    name: row.name,
    zones: row.zones.map((zone) => ({ id: zone.zone_id, name: zone.name })),
  }));
}
