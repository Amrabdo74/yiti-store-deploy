import { db } from "../common/db";

/**
 * The store's own locations.
 *
 * The old admin lists them as اسم المتجر · عنوان المتجر, and its editor carries
 * the address, geocode, telephone, fax, image, opening hours and a note — the
 * same eight fields, in the same order.
 */

export type AdminLocation = {
  id: number;
  name: string;
  address: string;
  geocode: string;
  telephone: string;
  fax: string;
  image: string;
  open: string;
  comment: string;
};

export type LocationInput = Omit<AdminLocation, "id">;

export async function listLocations(): Promise<AdminLocation[]> {
  const rows = await db.location.findMany({
    orderBy: { name: "asc" },
    select: {
      location_id: true,
      name: true,
      address: true,
      geocode: true,
      telephone: true,
      fax: true,
      image: true,
      open: true,
      comment: true,
    },
  });
  return rows.map((row) => ({
    id: row.location_id,
    name: row.name,
    address: row.address,
    geocode: row.geocode,
    telephone: row.telephone,
    fax: row.fax,
    image: row.image ?? "",
    open: row.open,
    comment: row.comment,
  }));
}

export async function createLocation(input: LocationInput): Promise<number> {
  const created = await db.location.create({
    data: {
      name: input.name,
      address: input.address,
      geocode: input.geocode,
      telephone: input.telephone,
      fax: input.fax,
      image: input.image === "" ? null : input.image,
      open: input.open,
      comment: input.comment,
    },
    select: { location_id: true },
  });
  return created.location_id;
}

export async function updateLocation(id: number, input: LocationInput): Promise<void> {
  await db.location.update({
    where: { location_id: id },
    data: {
      name: input.name,
      address: input.address,
      geocode: input.geocode,
      telephone: input.telephone,
      fax: input.fax,
      image: input.image === "" ? null : input.image,
      open: input.open,
      comment: input.comment,
    },
  });
}

export async function deleteLocation(id: number): Promise<void> {
  await db.location.delete({ where: { location_id: id } });
}
