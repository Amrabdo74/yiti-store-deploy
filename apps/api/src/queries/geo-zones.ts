import { db } from "../common/db";

/**
 * The shipping zones the store prices against.
 *
 * A geo zone is a named group of country/region pairs: the storefront, the tax
 * rates and the shipping rates all point at one. The old admin's list is
 * المناطق الجغرافية · الوصف, with the membership edited on its own page; here the
 * membership is written in the same save as the name.
 */

export type AdminGeoZone = {
  id: number;
  name: string;
  description: string;
  members: { countryId: number; zoneId: number; label: string }[];
  taxRateCount: number;
};

export type GeoZoneInput = {
  name: string;
  description: string;
  members: { countryId: number; zoneId: number }[];
};

export async function listGeoZones(): Promise<AdminGeoZone[]> {
  // Read one table at a time and count in memory: the first version grouped in
  // the database and the whole screen failed on it, so nothing here depends on
  // a database-side aggregate.
  // Only the columns the screen prints: some geo zone rows carry a zero date in
  // date_added/date_modified, and reading those columns makes Prisma reject the
  // whole query ("day or month set to zero").
  const zones = await db.geoZone.findMany({
    orderBy: { name: "asc" },
    select: { geo_zone_id: true, name: true, description: true },
  });
  const members = await db.zoneToGeoZone.findMany({ select: { geo_zone_id: true, country_id: true, zone_id: true } });
  const taxes = await db.taxRate.findMany({ select: { geo_zone_id: true } });
  const countries = await db.country.findMany({ select: { country_id: true, name: true } });
  const regions = await db.zone.findMany({ select: { zone_id: true, name: true, country_id: true } });

  const countryName = new Map(countries.map((row) => [row.country_id, row.name]));
  const zoneName = new Map(regions.map((row) => [row.zone_id, row.name]));

  const membersByZone = new Map<number, { countryId: number; zoneId: number; label: string }[]>();
  for (const row of members) {
    const list = membersByZone.get(row.geo_zone_id) ?? [];
    const country = countryName.get(row.country_id) ?? "";
    const region = row.zone_id === 0 ? "كل الدولة" : zoneName.get(row.zone_id) ?? "";
    list.push({ countryId: row.country_id, zoneId: row.zone_id, label: `${country} — ${region}` });
    membersByZone.set(row.geo_zone_id, list);
  }

  const taxCount = new Map<number, number>();
  for (const row of taxes) taxCount.set(row.geo_zone_id, (taxCount.get(row.geo_zone_id) ?? 0) + 1);

  return zones.map((zone) => ({
    id: zone.geo_zone_id,
    name: zone.name,
    description: zone.description,
    taxRateCount: taxCount.get(zone.geo_zone_id) ?? 0,
    members: membersByZone.get(zone.geo_zone_id) ?? [],
  }));
}

/** Writes the membership as a whole: what is ticked is what the zone holds. */
async function writeMembers(geoZoneId: number, members: { countryId: number; zoneId: number }[]): Promise<void> {
  const now = new Date();
  await db.zoneToGeoZone.deleteMany({ where: { geo_zone_id: geoZoneId } });
  if (members.length === 0) return;
  await db.zoneToGeoZone.createMany({
    data: members.map((member) => ({
      geo_zone_id: geoZoneId,
      country_id: member.countryId,
      zone_id: member.zoneId,
      date_added: now,
      date_modified: now,
    })),
  });
}

export async function createGeoZone(input: GeoZoneInput): Promise<number> {
  const now = new Date();
  const created = await db.geoZone.create({
    data: { name: input.name, description: input.description, date_added: now, date_modified: now },
    select: { geo_zone_id: true },
  });
  await writeMembers(created.geo_zone_id, input.members);
  return created.geo_zone_id;
}

export async function updateGeoZone(id: number, input: GeoZoneInput): Promise<void> {
  await db.geoZone.update({
    where: { geo_zone_id: id },
    data: { name: input.name, description: input.description, date_modified: new Date() },
  });
  await writeMembers(id, input.members);
}

export async function deleteGeoZone(id: number): Promise<void> {
  const used = await db.taxRate.count({ where: { geo_zone_id: id } });
  if (used > 0) throw new Error("geo-zone-in-use");
  await db.zoneToGeoZone.deleteMany({ where: { geo_zone_id: id } });
  await db.geoZone.delete({ where: { geo_zone_id: id } });
}
