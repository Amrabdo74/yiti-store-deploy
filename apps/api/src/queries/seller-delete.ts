import { Prisma } from "@prisma/client";
import { db } from "../common/db";

/**
 * حذف: the old «حذف» on a seller's row.
 *
 * Read from the old store's own code (admin/controller/extension/purpletree_multivendor/vendor.php and
 * admin/model/extension/purpletree_multivendor/vendor.php::deleteAllinfoSeller, read over the read-only
 * SSH path on 2026-12-14):
 *
 * 1. When the «حذف المنتجات» box is ticked, the controller walks the seller's products and calls the
 *    catalog model's deleteProduct for each, before anything else. That list of twenty deletes is
 *    reproduced in PRODUCT_DELETES below, statement for statement.
 * 2. Then deleteAllinfoSeller removes the rows that hang off the seller: blog comments on the seller's
 *    posts, subscription products for the seller's products, social links for the seller's stores,
 *    plan-invoice items and history for the seller's invoices, and finally a DELETE … WHERE seller_id
 *    across the fifteen tables in SELLER_TABLES.
 *
 * What the old code does NOT do is part of the behaviour and is kept: the plan-invoice rows themselves
 * stay, and the customer row stays, so the seller's account survives its store being removed. The old
 * model also runs the blog-comment delete twice (a copy-paste); it runs once here, with the same effect.
 */

/** The old `$tables` array, in its order, with the store's own prefix. */
const SELLER_TABLES = [
  "oc_purpletree_vendor_stores",
  "oc_purpletree_vendor_shipping",
  "oc_purpletree_vendor_seller_plan",
  "oc_purpletree_vendor_reviews",
  "oc_purpletree_vendor_products",
  "oc_purpletree_vendor_plan_subscription",
  "oc_purpletree_vendor_payments",
  "oc_purpletree_vendor_orders_history",
  "oc_purpletree_vendor_orders",
  "oc_purpletree_vendor_downloads",
  "oc_purpletree_vendor_contact",
  "oc_purpletree_vendor_commission_invoice_items",
  "oc_purpletree_vendor_commissions",
  "oc_purpletree_vendor_blog_post",
  "oc_purpletree_order_total",
] as const;

/**
 * The rows removed before the loop, each keyed by something other than the seller id. Each entry carries
 * the count and the delete, both written against the same sub-select.
 */
type IndirectDelete = { label: string; count: (id: number) => Prisma.Sql; del: (id: number) => Prisma.Sql };

const INDIRECT_DELETES: IndirectDelete[] = [
  {
    label: "blog comments on the seller's posts",
    count: (id) => Prisma.sql`SELECT COUNT(*) AS n FROM oc_purpletree_vendor_blog_post_comment
      WHERE blog_post_id IN (SELECT blog_post_id FROM oc_purpletree_vendor_blog_post WHERE seller_id = ${id})`,
    del: (id) => Prisma.sql`DELETE FROM oc_purpletree_vendor_blog_post_comment
      WHERE blog_post_id IN (SELECT blog_post_id FROM oc_purpletree_vendor_blog_post WHERE seller_id = ${id})`,
  },
  {
    label: "subscription products for the seller's products",
    count: (id) => Prisma.sql`SELECT COUNT(*) AS n FROM oc_purpletree_vendor_subscription_products
      WHERE product_id IN (SELECT product_id FROM oc_purpletree_vendor_products WHERE seller_id = ${id})`,
    del: (id) => Prisma.sql`DELETE FROM oc_purpletree_vendor_subscription_products
      WHERE product_id IN (SELECT product_id FROM oc_purpletree_vendor_products WHERE seller_id = ${id})`,
  },
  {
    label: "social links for the seller's stores",
    count: (id) => Prisma.sql`SELECT COUNT(*) AS n FROM oc_purpletree_vendor_social_links
      WHERE store_id IN (SELECT id FROM oc_purpletree_vendor_stores WHERE seller_id = ${id})`,
    del: (id) => Prisma.sql`DELETE FROM oc_purpletree_vendor_social_links
      WHERE store_id IN (SELECT id FROM oc_purpletree_vendor_stores WHERE seller_id = ${id})`,
  },
  {
    label: "plan invoice items",
    count: (id) => Prisma.sql`SELECT COUNT(*) AS n FROM oc_purpletree_vendor_plan_invoice_item
      WHERE invoice_id IN (SELECT invoice_id FROM oc_purpletree_vendor_plan_invoice WHERE seller_id = ${id})`,
    del: (id) => Prisma.sql`DELETE FROM oc_purpletree_vendor_plan_invoice_item
      WHERE invoice_id IN (SELECT invoice_id FROM oc_purpletree_vendor_plan_invoice WHERE seller_id = ${id})`,
  },
  {
    label: "plan invoice history",
    count: (id) => Prisma.sql`SELECT COUNT(*) AS n FROM oc_purpletree_vendor_plan_invoice_history
      WHERE invoice_id IN (SELECT invoice_id FROM oc_purpletree_vendor_plan_invoice WHERE seller_id = ${id})`,
    del: (id) => Prisma.sql`DELETE FROM oc_purpletree_vendor_plan_invoice_history
      WHERE invoice_id IN (SELECT invoice_id FROM oc_purpletree_vendor_plan_invoice WHERE seller_id = ${id})`,
  },
];

/**
 * The catalog model's deleteProduct, in its own order.
 *
 * `product_option_value` is deleted by product_id as the old code does it, and `product_related` twice —
 * once for the product and once for rows pointing at it.
 */
const PRODUCT_DELETES: ((id: number) => Prisma.Sql)[] = [
  (id) => Prisma.sql`DELETE FROM oc_product WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_attribute WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_description WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_discount WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_filter WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_image WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_option WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_option_value WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_related WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_related WHERE related_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_reward WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_special WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_to_category WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_to_download WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_to_layout WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_to_store WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_product_recurring WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_review WHERE product_id = ${id}`,
  (id) => Prisma.sql`DELETE FROM oc_seo_url WHERE query = ${`product_id=${id}`}`,
  (id) => Prisma.sql`DELETE FROM oc_coupon_product WHERE product_id = ${id}`,
];

export type SellerDeleteCounts = {
  sellerId: number;
  seller: string;
  store: string;
  products: number;
  tables: { table: string; rows: number }[];
  indirect: { label: string; rows: number }[];
};

/**
 * What the cascade would touch for one seller, counted before anything is deleted. Used to prove the
 * delete on a throwaway seller and to report exactly what changed; the screen itself keeps the old
 * nine-line list without counts.
 */
export async function sellerDeleteCounts(sellerId: number): Promise<SellerDeleteCounts | null> {
  const seller = await db.customer.findUnique({
    where: { customer_id: sellerId },
    select: { customer_id: true, firstname: true, lastname: true },
  });
  if (!seller) return null;
  const store = await db.purpletreeVendorStores.findFirst({
    where: { seller_id: sellerId },
    select: { store_name: true },
  });

  const tables: { table: string; rows: number }[] = [];
  for (const table of SELLER_TABLES) {
    const rows = await db.$queryRaw<{ n: bigint }[]>(
      Prisma.sql`SELECT COUNT(*) AS n FROM ${Prisma.raw(table)} WHERE seller_id = ${sellerId}`,
    );
    tables.push({ table, rows: Number(rows[0]?.n ?? 0) });
  }

  const indirect: { label: string; rows: number }[] = [];
  for (const entry of INDIRECT_DELETES) {
    const rows = await db.$queryRaw<{ n: bigint }[]>(entry.count(sellerId));
    indirect.push({ label: entry.label, rows: Number(rows[0]?.n ?? 0) });
  }

  const products = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId } });

  return {
    sellerId,
    seller: `${seller.firstname} ${seller.lastname}`.trim(),
    store: store?.store_name ?? "",
    products,
    tables,
    indirect,
  };
}

export type SellerDeleteResult = {
  sellerId: number;
  productsDeleted: number;
  deleted: { table: string; rows: number }[];
  indirect: { label: string; rows: number }[];
};

/**
 * Run the old cascade for one seller. Everything happens in one transaction, so a failure leaves the
 * store exactly as it was.
 */
export async function deleteSellerCascade(sellerId: number, deleteProducts: boolean): Promise<SellerDeleteResult> {
  const before = await sellerDeleteCounts(sellerId);
  if (!before) throw new Error("seller_not_found");

  return db.$transaction(async (tx) => {
    const indirect: { label: string; rows: number }[] = [];
    for (const entry of INDIRECT_DELETES) {
      const affected = await tx.$executeRaw(entry.del(sellerId));
      indirect.push({ label: entry.label, rows: affected });
    }

    let productsDeleted = 0;
    if (deleteProducts) {
      const products = await tx.purpletreeVendorProducts.findMany({
        where: { seller_id: sellerId },
        select: { product_id: true },
      });
      for (const product of products) {
        for (const statement of PRODUCT_DELETES) {
          await tx.$executeRaw(statement(product.product_id));
        }
        productsDeleted += 1;
      }
    }

    const deleted: { table: string; rows: number }[] = [];
    for (const table of SELLER_TABLES) {
      const affected = await tx.$executeRaw(
        Prisma.sql`DELETE FROM ${Prisma.raw(table)} WHERE seller_id = ${sellerId}`,
      );
      deleted.push({ table, rows: affected });
    }

    return { sellerId, productsDeleted, deleted, indirect };
  });
}
