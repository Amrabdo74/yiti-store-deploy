import { db } from "../common/db";

/**
 * The multi-vendor lists the old admin shows on its own screens.
 *
 * A seller is a customer in the store's own tables (oc_purpletree_vendor_*), so
 * a row here always resolves back to the seller's store name and the product it
 * points at, never to a copy of either.
 */
export type SellerProductRow = {
  id: number;
  productId: number;
  image: string;
  name: string;
  seller: string;
  model: string;
  price: number;
  quantity: number;
  status: boolean;
  approved: boolean;
};

export type SellerEnquiryRow = {
  id: number;
  seller: string;
  store: string;
  email: string;
  message: string;
  dateAdded: string;
  seen: boolean;
};

async function defaultLanguage(): Promise<number> {
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { sort_order: "asc" } });
  return first?.language_id ?? 0;
}

export async function sellerProductRows(): Promise<SellerProductRow[]> {
  const languageId = await defaultLanguage();
  const links = await db.purpletreeVendorProducts.findMany({
    select: { seller_id: true, product_id: true, is_approved: true },
    orderBy: { id: "desc" },
    take: 300,
  });
  const productIds = [...new Set(links.map((row) => row.product_id))];
  const sellerIds = [...new Set(links.map((row) => row.seller_id))];

  const [products, names, stores] = await Promise.all([
    productIds.length
      ? db.product.findMany({
          where: { product_id: { in: productIds } },
          select: {
            product_id: true,
            model: true,
            price: true,
            quantity: true,
            status: true,
            image: true,
          },
        })
      : [],
    productIds.length
      ? db.productDescription.findMany({
          where: { product_id: { in: productIds } },
          select: { product_id: true, name: true, language_id: true },
        })
      : [],
    sellerIds.length
      ? db.kaVendorDescription.findMany({
          where: { customer_id: { in: sellerIds } },
          select: { customer_id: true, name: true, language_id: true },
        })
      : [],
  ]);

  const nameById = new Map<number, string>();
  for (const row of names) {
    if (!nameById.has(row.product_id) || row.language_id === languageId) nameById.set(row.product_id, row.name);
  }
  const storeById = new Map<number, string>();
  for (const row of stores) {
    if (!storeById.has(row.customer_id) || row.language_id === languageId) storeById.set(row.customer_id, row.name);
  }
  const productById = new Map(products.map((row) => [row.product_id, row]));

  return links
    .map((link) => {
      const product = productById.get(link.product_id);
      if (!product) return null;
      return {
        id: link.product_id,
        productId: link.product_id,
        image: product.image,
        name: nameById.get(link.product_id) ?? "",
        seller: storeById.get(link.seller_id) ?? "",
        model: product.model,
        price: Number(product.price),
        quantity: product.quantity,
        status: product.status,
        approved: link.is_approved,
      };
    })
    .filter((row): row is SellerProductRow => row !== null);
}

export async function sellerEnquiryRows(): Promise<SellerEnquiryRow[]> {
  const rows = await db.purpletreeVendorEnquiries.findMany({
    select: { id: true, seller_id: true, message: true, created_at: true, seen: true },
    orderBy: { id: "desc" },
    take: 200,
  });
  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const [sellers, stores] = await Promise.all([
    sellerIds.length
      ? db.customer.findMany({
          where: { customer_id: { in: sellerIds } },
          select: { customer_id: true, firstname: true, lastname: true, email: true },
        })
      : [],
    sellerIds.length
      ? db.kaVendorDescription.findMany({
          where: { customer_id: { in: sellerIds } },
          select: { customer_id: true, name: true },
        })
      : [],
  ]);
  const sellerById = new Map(sellers.map((row) => [row.customer_id, row]));
  const storeById = new Map(stores.map((row) => [row.customer_id, row.name]));

  return rows.map((row) => {
    const seller = sellerById.get(row.seller_id);
    return {
      id: row.id,
      seller: seller ? `${seller.firstname} ${seller.lastname}`.trim() : "",
      store: storeById.get(row.seller_id) ?? "",
      email: seller?.email ?? "",
      message: row.message,
      dateAdded: row.created_at.toISOString(),
      seen: row.seen !== 0,
    };
  });
}
