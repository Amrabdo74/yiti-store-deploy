import { db } from "../common/db";
import { toNumber } from "./money";

/**
 * The seller panel's smaller lists.
 *
 * Each one reads the table the old panel reads for the same screen, scoped to
 * the signed-in seller, newest first, and returns plain rows the page can print
 * without knowing the table shape.
 */

export type SellerReviewRow = {
  id: number;
  customer: string;
  title: string;
  description: string;
  rating: number;
  status: boolean;
  createdAt: string;
};

/** What customers wrote about this seller's shop, newest first. */
export async function listSellerReviews(sellerId: number): Promise<SellerReviewRow[]> {
  const rows = await db.purpletreeVendorReviews.findMany({
    where: { seller_id: sellerId },
    orderBy: { created_at: "desc" },
    take: 200,
    select: {
      id: true,
      review_title: true,
      review_description: true,
      rating: true,
      status: true,
      created_at: true,
      customer: { select: { firstname: true, lastname: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    customer: `${row.customer.firstname} ${row.customer.lastname}`.trim(),
    title: row.review_title,
    description: row.review_description,
    rating: row.rating,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  }));
}

export type SellerEnquiryRow = {
  id: number;
  name: string;
  email: string;
  message: string;
  fromCustomer: boolean;
  createdAt: string;
};

/**
 * The shop's inbox, both directions.
 *
 * The old panel keeps two tables: oc_purpletree_vendor_contact holds what a
 * customer sent the shop, and oc_purpletree_vendor_enquiries holds what the
 * store's own administration sent it. `contact_from` tells them apart, so one
 * list can show the shop's whole correspondence in date order.
 */
export async function listSellerEnquiries(sellerId: number): Promise<SellerEnquiryRow[]> {
  const [fromCustomers, fromAdmin] = await Promise.all([
    db.purpletreeVendorContact.findMany({
      where: { seller_id: sellerId },
      orderBy: { created_at: "desc" },
      take: 200,
      select: {
        id: true,
        customer_name: true,
        customer_email: true,
        customer_message: true,
        created_at: true,
      },
    }),
    db.purpletreeVendorEnquiries.findMany({
      where: { seller_id: sellerId },
      orderBy: { created_at: "desc" },
      take: 200,
      select: { id: true, message: true, created_at: true },
    }),
  ]);

  const rows: SellerEnquiryRow[] = [
    ...fromCustomers.map((row) => ({
      id: row.id,
      name: row.customer_name,
      email: row.customer_email,
      message: row.customer_message,
      fromCustomer: true,
      createdAt: row.created_at.toISOString(),
    })),
    ...fromAdmin.map((row) => ({
      id: row.id,
      name: "إدارة المتجر",
      email: "",
      message: row.message,
      fromCustomer: false,
      createdAt: row.created_at.toISOString(),
    })),
  ];
  rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return rows;
}

export type SellerShippingRow = {
  id: number;
  zone: string;
  weightFrom: number;
  weightTo: number;
  price: number;
};

/** The shop's own shipping rates, per zone and weight band. */
export async function listSellerShipping(sellerId: number, languageId: number): Promise<SellerShippingRow[]> {
  const rows = await db.purpletreeVendorGeozone.findMany({
    where: { seller_id: sellerId },
    orderBy: [{ geo_zone_id: "asc" }, { weight_from: "asc" }],
    select: {
      id: true,
      geo_zone_id: true,
      weight_from: true,
      weight_to: true,
      price: true,
    },
  });
  const zones = await db.geoZone.findMany({
    where: { geo_zone_id: { in: [...new Set(rows.map((row) => row.geo_zone_id))] } },
    select: { geo_zone_id: true, name: true },
  });
  const names = new Map(zones.map((zone) => [zone.geo_zone_id, zone.name]));
  return rows.map((row) => ({
    id: row.id,
    zone: names.get(row.geo_zone_id) ?? `#${row.geo_zone_id}`,
    weightFrom: toNumber(row.weight_from),
    weightTo: toNumber(row.weight_to),
    price: toNumber(row.price),
  }));
}
