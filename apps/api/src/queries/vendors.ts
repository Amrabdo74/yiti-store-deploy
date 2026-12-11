import { db } from "../common/db";
import { toNumber } from "./money";

/**
 * Seller reads.
 *
 * PurpleTree keeps the seller as a customer row: every `seller_id` in its
 * tables points at oc_customer.customer_id, and the shop itself lives in
 * oc_purpletree_vendor_stores. Nothing is duplicated here, so a seller signs in
 * with the same password the storefront already knows.
 */

export type SellerCandidate = {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  passwordHash: string;
  salt: string;
  status: boolean;
};

export type SellerStore = {
  id: number;
  name: string;
  logo: string | null;
  banner: string | null;
  email: string;
  phone: string;
  city: string;
  country: number;
  area: string;
  status: boolean;
  removed: boolean;
  commission: number | null;
  createdAt: string;
};

export type SellerProfile = {
  sellerId: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  status: boolean;
  store: SellerStore | null;
};

const sellerSelect = {
  customer_id: true,
  firstname: true,
  lastname: true,
  email: true,
  telephone: true,
  password: true,
  salt: true,
  status: true,
} as const;

function toCandidate(row: {
  customer_id: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  password: string;
  salt: string;
  status: boolean;
}): SellerCandidate {
  return {
    id: row.customer_id,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    telephone: row.telephone,
    passwordHash: row.password,
    salt: row.salt,
    status: row.status,
  };
}

/** A customer counts as a seller once PurpleTree has a shop row for them. */
export async function findSellerByEmail(email: string): Promise<SellerCandidate | null> {
  const row = await db.customer.findFirst({
    where: { email: { equals: email.trim() }, purpletreeVendorStores: { some: {} } },
    select: sellerSelect,
  });
  return row ? toCandidate(row) : null;
}

export async function findSellerByPhone(phone: string): Promise<SellerCandidate | null> {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits === "") return null;

  // The store keeps phones as typed, with or without a country code, so the
  // match is on the last nine digits rather than on the exact string.
  const tail = digits.slice(-9);
  const row = await db.customer.findFirst({
    where: {
      telephone: { contains: tail },
      purpletreeVendorStores: { some: {} },
    },
    select: sellerSelect,
  });
  return row ? toCandidate(row) : null;
}

/** The shop a seller signs in to; the oldest row wins when there are several. */
export async function getSellerStore(sellerId: number): Promise<SellerStore | null> {
  const row = await db.purpletreeVendorStores.findFirst({
    where: { seller_id: sellerId },
    orderBy: { id: "asc" },
    select: {
      id: true,
      store_name: true,
      store_logo: true,
      store_banner: true,
      store_email: true,
      store_phone: true,
      store_city: true,
      store_country: true,
      store_area: true,
      store_status: true,
      is_removed: true,
      store_commission: true,
      store_created_at: true,
    },
  });
  if (!row) return null;

  return {
    id: row.id,
    name: row.store_name,
    logo: row.store_logo || null,
    banner: row.store_banner || null,
    email: row.store_email,
    phone: row.store_phone,
    city: row.store_city,
    country: row.store_country,
    area: row.store_area,
    status: row.store_status,
    removed: row.is_removed,
    commission: row.store_commission === null ? null : toNumber(row.store_commission),
    createdAt: row.store_created_at.toISOString(),
  };
}

export async function getSellerProfile(sellerId: number): Promise<SellerProfile | null> {
  const row = await db.customer.findUnique({
    where: { customer_id: sellerId },
    select: {
      customer_id: true,
      firstname: true,
      lastname: true,
      email: true,
      telephone: true,
      status: true,
    },
  });
  if (!row) return null;

  return {
    sellerId: row.customer_id,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    telephone: row.telephone,
    status: row.status,
    store: await getSellerStore(row.customer_id),
  };
}
