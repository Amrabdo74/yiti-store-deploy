import { Prisma } from "@prisma/client";
import { db } from "../common/db";
import { languagePreference, preferredField, preferredRow } from "../common/languages";
import { withRetry } from "../common/retry";
import { getCategorySubtreeIds } from "./categories";
import { decodeEntitiesOnce, plainText } from "../common/html";
import { toNumber } from "./money";
import type {
  Paginated,
  ProductAttributeGroup,
  ProductCard,
  ProductDetail,
  ProductOption,
  ProductSort,
  ReviewItem,
} from "@yiti/shared";

/**
 * The product code the store shows the customer.
 *
 * The old catalogue was filled with the shop's own address in the model column
 * ("yitistore.com"), which is not a product code and reads as nonsense on the
 * product page. The row is left exactly as the store has it; the address is
 * simply not shown as a code.
 */
const PLACEHOLDER_MODEL = /^(?:https?:\/\/)?(?:www\.)?yitistore\.com\/?$/i;

function cleanModel(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  if (text === "" || PLACEHOLDER_MODEL.test(text)) return null;
  return text;
}

/**
 * Catalog reads.
 *
 * Every query here selects only the columns the screen needs, filters to
 * products that are enabled and assigned to the store, and asks for the
 * description row of one language.
 */

const DEFAULT_STORE_ID = 0;
const DEFAULT_PER_PAGE = 24;
const MAX_PER_PAGE = 60;

export type ProductListParams = {
  languageId: number;
  page?: number;
  perPage?: number;
  storeId?: number;
  categoryId?: number;
  manufacturerId?: number;
  search?: string;
  /** The old store's «ابحث في الوصف» switch; descriptions stay out of the search unless it is on. */
  searchInDescription?: boolean;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: ProductSort;
  /** Only the products a PurpleTree seller owns and the admin approved. */
  sellerId?: number;
  /** Narrow the listing to these brands. */
  brandIds?: number[];
  /** "attributeId:text" pairs, the shape the old attribute table stores. */
  attributeValues?: string[];
  /** A child category, taken with its own subtree. */
  subcategoryId?: number;
  /** Fill `excerpt` on each card (the list view shows it under the name). */
  withExcerpt?: boolean;
};

function paging(page?: number, perPage?: number) {
  const safePage = Math.max(1, Math.trunc(page ?? 1));
  const safePerPage = Math.min(MAX_PER_PAGE, Math.max(1, Math.trunc(perPage ?? DEFAULT_PER_PAGE)));
  return { page: safePage, perPage: safePerPage, skip: (safePage - 1) * safePerPage };
}

function cardSelect(languageIds: number[], withExcerpt = false): Prisma.ProductSelect {
  return {
    product_id: true,
    image: true,
    price: true,
    quantity: true,
    date_added: true,
    manufacturer_id: true,
    model: true,
    weight: true,
    // Both languages, so the mapping can fall back field by field.
    productDescriptions: {
      where: { language_id: { in: languageIds } },
      select: { language_id: true, name: true, ...(withExcerpt ? { description: true } : {}) },
    },
  };
}

type SpecialRow = {
  product_id: number;
  price: Prisma.Decimal | string;
  date_start: string | null;
  date_end: string | null;
};

type Special = { price: number; dateStart: Date | null; dateEnd: Date | null };

/**
 * A date as the old catalogue stores it.
 *
 * oc_product_special is full of zero dates ("0000-00-00 00:00:00"). Reading
 * that column through Prisma as a DateTime throws P2020 and fails the whole
 * listing, so the value is read as text and parsed here. Anything that is not a
 * real calendar date means "no bound", which is what the old store showed.
 */
function parseLegacyDate(value: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Specials for a set of products, read in one query.
 *
 * Raw SQL on purpose: the date columns cannot be read through Prisma without
 * the zero-date rows taking down the request, and one bad row must never fail a
 * page. A row that cannot be read is simply not a special.
 */
async function specialsFor(productIds: number[]): Promise<Map<number, Special[]>> {
  const ids = [...new Set(productIds.filter((id) => id > 0))];
  if (ids.length === 0) return new Map();

  let rows: SpecialRow[] = [];
  try {
    rows = await withRetry(
      () => db.$queryRaw<SpecialRow[]>`
        SELECT product_id,
               price,
               CAST(date_start AS CHAR) AS date_start,
               CAST(date_end AS CHAR) AS date_end
        FROM oc_product_special
        WHERE product_id IN (${Prisma.join(ids)})
        ORDER BY priority ASC, product_special_id ASC
      `,
    );
  } catch {
    // A specials read is an enhancement, never a reason to lose the product.
    return new Map();
  }

  const byProduct = new Map<number, Special[]>();
  for (const row of rows) {
    const list = byProduct.get(row.product_id) ?? [];
    list.push({
      price: toNumber(row.price),
      dateStart: parseLegacyDate(row.date_start),
      dateEnd: parseLegacyDate(row.date_end),
    });
    byProduct.set(row.product_id, list);
  }
  return byProduct;
}

/** The first special that is running right now, or null. */
function activeSpecial(specials: Special[] | undefined, now: Date): Special | null {
  for (const special of specials ?? []) {
    const started = !special.dateStart || special.dateStart <= now;
    const running = !special.dateEnd || special.dateEnd >= now;
    if (started && running) return special;
  }
  return null;
}

/**
 * Manufacturer names for a set of product rows.
 *
 * Read as a separate query, not as a relation. `manufacturer_id` is a required
 * column in the old schema and 0 means "no manufacturer", but no manufacturer
 * row has id 0 — so selecting the relation makes Prisma fail the entire page
 * with "Field manufacturer is required to return data, got `null` instead".
 * Resolved here, a missing row is simply a product with no vendor name.
 */
async function manufacturerNames(ids: number[]): Promise<Map<number, string>> {
  const wanted = [...new Set(ids.filter((id) => id > 0))];
  if (wanted.length === 0) return new Map();

  const rows = await db.manufacturer.findMany({
    where: { manufacturer_id: { in: wanted } },
    select: { manufacturer_id: true, name: true },
  });
  return new Map(rows.map((row) => [row.manufacturer_id, row.name]));
}

/** Category names for a set of category ids, same reason as `manufacturerNames`. */
async function categoryNames(ids: number[], languageIds: number[]): Promise<Map<number, string>> {
  const wanted = [...new Set(ids.filter((id) => id > 0))];
  if (wanted.length === 0) return new Map();

  const rows = await db.category.findMany({
    where: { category_id: { in: wanted } },
    select: {
      category_id: true,
      categoryDescriptions: {
        where: { language_id: { in: languageIds } },
        select: { language_id: true, name: true },
      },
    },
  });
  return new Map(
    rows.map((row) => [
      row.category_id,
      preferredRow(row.categoryDescriptions, languageIds)?.name ?? "",
    ]),
  );
}

/** Option names and types, read separately for the same reason as manufacturers. */
async function optionInfoFor(
  ids: number[],
  languageIds: number[],
): Promise<Map<number, { name: string; type: string }>> {
  const wanted = [...new Set(ids.filter((id) => id > 0))];
  if (wanted.length === 0) return new Map();

  const rows = await db.option.findMany({
    where: { option_id: { in: wanted } },
    select: {
      option_id: true,
      type: true,
      optionDescriptions: {
        where: { language_id: { in: languageIds } },
        select: { language_id: true, name: true },
      },
    },
  });

  return new Map(
    rows.map((row) => [
      row.option_id,
      { name: preferredRow(row.optionDescriptions, languageIds)?.name ?? "", type: row.type },
    ]),
  );
}

/** Option value names, same pattern: a missing row means no name, not a failure. */
async function optionValueInfo(ids: number[], languageIds: number[]): Promise<Map<number, string>> {
  const wanted = [...new Set(ids.filter((id) => id > 0))];
  if (wanted.length === 0) return new Map();

  const rows = await db.optionValue.findMany({
    where: { option_value_id: { in: wanted } },
    select: {
      option_value_id: true,
      optionValueDescriptions: {
        where: { language_id: { in: languageIds } },
        select: { language_id: true, name: true },
      },
    },
  });

  return new Map(
    rows.map((row) => [
      row.option_value_id,
      preferredRow(row.optionValueDescriptions, languageIds)?.name ?? "",
    ]),
  );
}

/** Attribute group names and order, read separately for the same reason as manufacturers. */
async function attributeGroupInfo(
  ids: number[],
  languageIds: number[],
): Promise<Map<number, { name: string; order: number }>> {
  const wanted = [...new Set(ids.filter((id) => id > 0))];
  if (wanted.length === 0) return new Map();

  const rows = await db.attributeGroup.findMany({
    where: { attribute_group_id: { in: wanted } },
    select: {
      attribute_group_id: true,
      sort_order: true,
      attributeGroupDescriptions: {
        where: { language_id: { in: languageIds } },
        select: { language_id: true, name: true },
      },
    },
  });

  return new Map(
    rows.map((row) => [
      row.attribute_group_id,
      {
        name: preferredRow(row.attributeGroupDescriptions, languageIds)?.name ?? "",
        order: row.sort_order,
      },
    ]),
  );
}

function orderByFor(sort: ProductSort | undefined): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "model-asc":
      return [{ model: "asc" }, { product_id: "asc" }];
    case "model-desc":
      return [{ model: "desc" }, { product_id: "desc" }];
    case "price-asc":
      return [{ price: "asc" }, { product_id: "asc" }];
    case "price-desc":
      return [{ price: "desc" }, { product_id: "desc" }];
    case "popular":
      return [{ viewed: "desc" }, { product_id: "desc" }];
    case "newest":
    default:
      return [{ date_added: "desc" }, { product_id: "desc" }];
  }
}

function buildWhere(
  params: ProductListParams,
  categoryIds: number[] | null,
  languageIds: number[],
): Prisma.ProductWhereInput {
  const search = params.search?.trim();

  const descriptionWhere: Prisma.ProductDescriptionWhereInput = {
    language_id: { in: languageIds },
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            ...(params.searchInDescription ? [{ description: { contains: search } }] : []),
            { tag: { contains: search } },
          ],
        }
      : {}),
  };

  const attributeWhere = (params.attributeValues ?? [])
    .map(parseAttributeValue)
    .filter((entry): entry is { attributeId: number; text: string } => entry !== null)
    .map((entry) => ({ attribute_id: entry.attributeId, text: entry.text }));

  const priceRange: Prisma.DecimalFilter = {};
  if (params.minPrice !== undefined) priceRange.gte = params.minPrice;
  if (params.maxPrice !== undefined) priceRange.lte = params.maxPrice;

  return {
    status: true,
    productToStores: { some: { store_id: params.storeId ?? DEFAULT_STORE_ID } },
    ...(categoryIds ? { productToCategories: { some: { category_id: { in: categoryIds } } } } : {}),
    ...(params.manufacturerId !== undefined ? { manufacturer_id: params.manufacturerId } : {}),
    ...(params.brandIds && params.brandIds.length > 0 ? { manufacturer_id: { in: params.brandIds } } : {}),
    ...(attributeWhere.length > 0 ? { productAttributes: { some: { OR: attributeWhere } } } : {}),
    ...(params.sellerId !== undefined
      ? { purpletreeVendorProducts: { some: { seller_id: params.sellerId, is_approved: true } } }
      : {}),
    ...(params.inStock ? { quantity: { gt: 0 } } : {}),
    ...(params.minPrice !== undefined || params.maxPrice !== undefined ? { price: priceRange } : {}),
    // A term matches the product's own name/description/tags OR its model/sku.
    // Both used to sit at the top level, so the query asked for a product that
    // matched both groups at once and every search came back empty.
    ...(search
      ? {
          OR: [
            { productDescriptions: { some: descriptionWhere } },
            { model: { contains: search } },
            { sku: { contains: search } },
          ],
        }
      : { productDescriptions: { some: descriptionWhere } }),
  };
}

function toCard(
  row: {
    product_id: number;
    image: string | null;
    price: Prisma.Decimal;
    quantity: number;
    date_added: Date;
    manufacturer_id: number;
    model: string;
    weight?: Prisma.Decimal | null;
    productDescriptions: { language_id: number; name: string; description?: string | null }[];
  },
  manufacturer: string | null,
  specials: Special[] | undefined,
  languageIds: number[],
  now: Date,
): ProductCard {
  const regular = toNumber(row.price);
  const special = activeSpecial(specials, now);
  const specialPrice = special ? special.price : null;
  // A special only counts when it is actually cheaper; the old store keeps
  // expired and zero-value rows around.
  const price = specialPrice !== null && specialPrice > 0 && specialPrice < regular ? specialPrice : regular;

  return {
    id: row.product_id,
    name: decodeEntitiesOnce(preferredRow(row.productDescriptions, languageIds)?.name ?? ""),
    image: row.image,
    price,
    compareAt: price < regular ? regular : null,
    inStock: row.quantity > 0,
    manufacturer,
    model: cleanModel(row.model),
    addedAt: row.date_added.toISOString(),
    ...(row.weight ? { weight: toNumber(row.weight) } : {}),
    ...(row.productDescriptions.some((entry) => entry.description !== undefined)
      ? { excerpt: plainText(preferredRow(row.productDescriptions, languageIds)?.description ?? "", 260) }
      : {}),
  };
}


/** Sorts the product table cannot express on its own. */
const NAME_SORTS = new Set<string>(["name-asc", "name-desc"]);
const RATING_SORTS = new Set<string>(["rating-desc", "rating-asc"]);

/**
 * The filtered ids, in the order the old store's toolbar asks for.
 *
 * The filter itself stays with Prisma, so the set of products is exactly the one
 * every other sort returns; only the order of those ids is worked out in SQL,
 * because the name lives in the description table and the rating is an average
 * over the reviews. No schema change and no new index.
 */
async function orderIdsBy(sort: string, ids: number[], languageIds: number[]): Promise<number[]> {
  if (ids.length === 0) return [];
  const list = Prisma.join(ids);

  if (NAME_SORTS.has(sort)) {
    const direction = sort === "name-asc" ? Prisma.raw("ASC") : Prisma.raw("DESC");
    const rows = await db.$queryRaw<{ product_id: number }[]>`
      SELECT p.product_id
      FROM oc_product p
      JOIN oc_product_description d
        ON d.product_id = p.product_id
       AND d.language_id IN (${Prisma.join(languageIds)})
      WHERE p.product_id IN (${list})
      ORDER BY d.name ${direction}, p.product_id ${direction}
    `;
    return rows.map((row) => row.product_id);
  }

  const direction = sort === "rating-desc" ? Prisma.raw("DESC") : Prisma.raw("ASC");
  const rows = await db.$queryRaw<{ product_id: number }[]>`
    SELECT p.product_id, AVG(r.rating) AS average
    FROM oc_product p
    LEFT JOIN oc_review r ON r.product_id = p.product_id AND r.status = 1
    WHERE p.product_id IN (${list})
    GROUP BY p.product_id
    ORDER BY average ${direction}, p.product_id ${direction}
  `;
  return rows.map((row) => row.product_id);
}

/** The cards for a set of ids, in the order the ids were given. */
async function fetchPage(ids: number[], languageIds: number[], withExcerpt?: boolean) {
  if (ids.length === 0) return [];
  const pageRows = await withRetry(() =>
    db.product.findMany({
      where: { product_id: { in: ids } },
      select: cardSelect(languageIds, withExcerpt),
    }),
  );
  const byId = new Map(pageRows.map((row) => [row.product_id, row]));
  return ids.map((id) => byId.get(id)).filter((row) => row !== undefined);
}

/** Paged, filtered product list. */
export async function listProducts(params: ProductListParams): Promise<Paginated<ProductCard>> {
  const { page, perPage, skip } = paging(params.page, params.perPage);
  const languageIds = await languagePreference(params.languageId);
  const categoryIds =
    params.categoryId !== undefined ? await getCategorySubtreeIds(params.categoryId) : null;
  const where = buildWhere(params, categoryIds, languageIds);

  const specialSort =
    params.sort !== undefined && (NAME_SORTS.has(params.sort) || RATING_SORTS.has(params.sort));

  let rows: Awaited<ReturnType<typeof fetchPage>>;
  let total: number;

  if (specialSort) {
    // The filtered set as ids, ordered in SQL, then only the page is read.
    const all = await withRetry(() => db.product.findMany({ where, select: { product_id: true } }));
    const ordered = await orderIdsBy(String(params.sort), all.map((row) => row.product_id), languageIds);
    total = ordered.length;
    const pageIds = ordered.slice(skip, skip + perPage);
    rows = await fetchPage(pageIds, languageIds, params.withExcerpt);
  } else {
    const [pageRows, count] = await withRetry(() =>
      db.$transaction([
        db.product.findMany({
          where,
          select: cardSelect(languageIds, params.withExcerpt),
          orderBy: orderByFor(params.sort),
          skip,
          take: perPage,
        }),
        db.product.count({ where }),
      ]),
    );
    rows = pageRows;
    total = count;
  }

  const [names, specials] = await Promise.all([
    manufacturerNames(rows.map((row) => row.manufacturer_id)),
    specialsFor(rows.map((row) => row.product_id)),
  ]);
  const now = new Date();

  return {
    items: rows.map((row) =>
      toCard(row, names.get(row.manufacturer_id) ?? null, specials.get(row.product_id), languageIds, now),
    ),
    page,
    perPage,
    total,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

/**
 * Cards for a set of product ids, in the language asked for. The cart stores
 * only ids and quantities, so this is what turns a stored cart back into names,
 * images and current prices whenever the storefront renders it.
 */
export async function listProductsByIds(
  ids: number[],
  params: { languageId: number },
): Promise<ProductCard[]> {
  const unique = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))].slice(0, 100);
  if (unique.length === 0) return [];

  const languageIds = await languagePreference(params.languageId);
  const rows = await withRetry(() =>
    db.product.findMany({
      where: { product_id: { in: unique }, status: true },
      select: cardSelect(languageIds),
    }),
  );
  const [names, specials] = await Promise.all([
    manufacturerNames(rows.map((row) => row.manufacturer_id)),
    specialsFor(rows.map((row) => row.product_id)),
  ]);
  const now = new Date();
  const byId = new Map(rows.map((row) => [row.product_id, row]));

  return unique
    .map((id) => byId.get(id))
    .filter((row): row is NonNullable<typeof row> => row !== undefined)
    .map((row) =>
      toCard(row, names.get(row.manufacturer_id) ?? null, specials.get(row.product_id), languageIds, now),
    );
}

/**
 * The products the store links to this one (oc_product_related), in the order
 * the store lists them. The old product page shows the same block beside the
 * product; a disabled or missing product is skipped rather than shown empty.
 */
export async function listRelatedProducts(
  productId: number,
  params: { languageId: number; limit?: number },
): Promise<ProductCard[]> {
  const languageIds = await languagePreference(params.languageId);
  const limit = Math.min(Math.max(params.limit ?? 8, 1), 24);

  const links = await withRetry(() =>
    db.productRelated.findMany({
      where: { product_id: productId },
      select: { related_id: true },
      take: limit,
    }),
  );
  const ids = links.map((link) => link.related_id);
  if (ids.length === 0) return [];

  const rows = await withRetry(() =>
    db.product.findMany({
      where: { product_id: { in: ids }, status: true },
      select: cardSelect(languageIds),
    }),
  );
  const [names, specials] = await Promise.all([
    manufacturerNames(rows.map((row) => row.manufacturer_id)),
    specialsFor(rows.map((row) => row.product_id)),
  ]);
  const now = new Date();
  const byId = new Map(rows.map((row) => [row.product_id, row]));

  return ids
    .map((id) => byId.get(id))
    .filter((row): row is NonNullable<typeof row> => row !== undefined)
    .map((row) =>
      toCard(row, names.get(row.manufacturer_id) ?? null, specials.get(row.product_id), languageIds, now),
    );
}

/**
 * The shop's bestsellers, in the order the old store's side block used.
 *
 * The old «المنتجات الجانبية» block is a theme module set to the `bestseller` preset with
 * `sort = p.sort_order`, so it lists products that have actually sold, ordered by the product's
 * own sort order — not by how much they sold. Products that never sold are not in it.
 */
export async function listBestsellers(params: { languageId: number; limit?: number }): Promise<ProductCard[]> {
  const languageIds = await languagePreference(params.languageId);
  const limit = Math.min(Math.max(params.limit ?? 15, 1), 30);

  // Every product that has an order line on a real order — the theme's SQL groups the whole
  // order_product table and only then sorts, so nothing may be dropped before the sort.
  const sold = await withRetry(() =>
    db.orderProduct.groupBy({
      by: ["product_id"],
      where: { order: { order_status_id: { gt: 0 } } },
    }),
  );
  const ids = sold.map((row) => row.product_id);
  if (ids.length === 0) return [];

  const rows = await withRetry(() =>
    db.product.findMany({
      where: { product_id: { in: ids }, status: true },
      select: cardSelect(languageIds),
      // The theme's own SQL orders by `p.sort_order` then the product name, ascending.
      orderBy: [{ sort_order: "asc" }, { product_id: "asc" }],
      take: limit,
    }),
  );
  const [names, specials] = await Promise.all([
    manufacturerNames(rows.map((row) => row.manufacturer_id)),
    specialsFor(rows.map((row) => row.product_id)),
  ]);
  const now = new Date();
  return rows.map((row) =>
    toCard(row, names.get(row.manufacturer_id) ?? null, specials.get(row.product_id), languageIds, now),
  );
}

/** Product search: the same list and filters, driven by a free-text term. */
export async function searchProducts(
  params: Omit<ProductListParams, "search"> & { term: string },
): Promise<Paginated<ProductCard>> {
  const { term, ...rest } = params;
  return listProducts({ ...rest, search: term });
}

/** One product with everything a product page shows. */
export async function getProduct(
  id: number,
  params: { languageId: number; storeId?: number },
): Promise<ProductDetail | null> {
  const { languageId } = params;
  const languageIds = await languagePreference(languageId);

  const row = await withRetry(() =>
    db.product.findFirst({
      where: {
        product_id: id,
        status: true,
      productToStores: { some: { store_id: params.storeId ?? DEFAULT_STORE_ID } },
      productDescriptions: { some: { language_id: { in: languageIds } } },
    },
    select: {
      product_id: true,
      model: true,
      sku: true,
      image: true,
      price: true,
      quantity: true,
      manufacturer_id: true,
      productDescriptions: {
        where: { language_id: { in: languageIds } },
        select: {
          language_id: true,
          name: true,
          description: true,
          meta_title: true,
          meta_description: true,
          meta_keyword: true,
        },
      },
      productImages: {
        select: { product_image_id: true, image: true },
        orderBy: [{ sort_order: "asc" }, { product_image_id: "asc" }],
      },
      productToCategories: { select: { category_id: true } },
      productAttributes: {
        where: { language_id: { in: languageIds } },
        select: {
          text: true,
          attribute: {
            select: {
              attribute_id: true,
              attribute_group_id: true,
              attributeDescriptions: {
                where: { language_id: { in: languageIds } },
                select: { language_id: true, name: true },
              },
            },
          },
        },
        orderBy: { attribute_id: "asc" },
      },
      productOptions: {
        select: {
          product_option_id: true,
          required: true,
          option_id: true,
          productOptionValues: {
            select: {
              product_option_value_id: true,
              option_value_id: true,
              price: true,
              price_prefix: true,
              quantity: true,
            },
            orderBy: { product_option_value_id: "asc" },
          },
        },
        orderBy: { product_option_id: "asc" },
      },
      productDiscounts: {
        select: { quantity: true, price: true },
        orderBy: [{ quantity: "asc" }, { priority: "asc" }],
      },
    },
    }),
  );
  if (!row) return null;

  const descriptions = row.productDescriptions;

  // Both lookups stay separate from the product row: a 0 manufacturer id or a
  // deleted category has no parent row, and a relation select would turn that
  // into a failed product page instead of a missing label.
  const [manufacturer, names, productSpecials] = await Promise.all([
    row.manufacturer_id > 0
      ? db.manufacturer.findUnique({
          where: { manufacturer_id: row.manufacturer_id },
          select: { manufacturer_id: true, name: true, image: true },
        })
      : Promise.resolve(null),
    categoryNames(
      row.productToCategories.map((link) => link.category_id),
      languageIds,
    ),
    specialsFor([row.product_id]),
  ]);

  // Attributes are grouped for display, ordered by the group's sort_order.
  // The group is read as a separate lookup: attribute_group_id is a required
  // column that can point at a group that no longer exists, and selecting it as
  // a relation would fail the whole product page instead of showing the
  // attribute without a group heading.
  const attributeGroups = await attributeGroupInfo(
    row.productAttributes.map((link) => link.attribute.attribute_group_id),
    languageIds,
  );

  const groups = new Map<number, ProductAttributeGroup & { order: number }>();
  for (const link of row.productAttributes) {
    const attribute = link.attribute;
    const name = preferredRow(attribute.attributeDescriptions, languageIds)?.name;
    if (!name) continue;
    const groupId = attribute.attribute_group_id;
    const info = attributeGroups.get(groupId);
    const group =
      groups.get(groupId) ??
      ({
        groupId,
        groupName: info?.name ?? "",
        attributes: [],
        order: info?.order ?? Number.MAX_SAFE_INTEGER,
      } satisfies ProductAttributeGroup & { order: number });
    group.attributes.push({ name, value: link.text });
    groups.set(groupId, group);
  }

  // Options are read as separate lookups. oc_product_option_value carries rows
  // whose option_value points at nothing, and Prisma fails the whole product
  // ("Field option_value is required to return data, got null") when the
  // relation is selected. Here a missing name just drops that value.
  const [optionInfo, optionValueNames] = await Promise.all([
    optionInfoFor(row.productOptions.map((option) => option.option_id), languageIds),
    optionValueInfo(
      row.productOptions.flatMap((option) =>
        option.productOptionValues.map((value) => value.option_value_id),
      ),
      languageIds,
    ),
  ]);

  const options: ProductOption[] = row.productOptions
    .map((option) => {
      const info = optionInfo.get(option.option_id);
      const values = option.productOptionValues
        .map((value) => ({
          id: value.product_option_value_id,
          name: optionValueNames.get(value.option_value_id) ?? "",
          priceDelta: toNumber(value.price),
          pricePrefix: value.price_prefix,
          quantity: value.quantity,
        }))
        .filter((value) => value.name !== "");

      return {
        id: option.product_option_id,
        name: info?.name ?? "",
        type: info?.type ?? "select",
        required: option.required,
        values,
      } satisfies ProductOption;
    })
    // An option with no readable value has nothing to pick.
    .filter((option) => option.values.length > 0);

  return {
    id: row.product_id,
    name: decodeEntitiesOnce(preferredField(descriptions, languageIds, "name")),
    // Stored escaped by the seller's paste; decoded one level for rendering.
    description: decodeEntitiesOnce(preferredField(descriptions, languageIds, "description")),
    model: cleanModel(row.model) ?? "",
    sku: cleanModel(row.sku) ?? "",
    image: row.image,
    images: row.productImages
      .filter((image): image is { product_image_id: number; image: string } => Boolean(image.image))
      .map((image) => ({ id: image.product_image_id, url: image.image })),
    price: toNumber(row.price),
    quantity: row.quantity,
    inStock: row.quantity > 0,
    manufacturer: manufacturer
      ? { id: manufacturer.manufacturer_id, name: manufacturer.name, image: manufacturer.image }
      : null,
    categories: row.productToCategories.map((link) => ({
      id: link.category_id,
      name: names.get(link.category_id) ?? "",
    })),
    attributes: [...groups.values()]
      .sort((a, b) => a.order - b.order)
      .map((group) => ({
        groupId: group.groupId,
        groupName: group.groupName,
        attributes: group.attributes,
      })),
    options,
    specials: (productSpecials.get(row.product_id) ?? []).map((special) => ({
      price: special.price,
      dateEnd: special.dateEnd ? special.dateEnd.toISOString() : null,
    })),
    discounts: row.productDiscounts.map((discount) => ({
      quantity: discount.quantity,
      price: toNumber(discount.price),
    })),
    meta: {
      title: decodeEntitiesOnce(preferredField(descriptions, languageIds, "meta_title")),
      description: decodeEntitiesOnce(preferredField(descriptions, languageIds, "meta_description")),
      keywords: decodeEntitiesOnce(preferredField(descriptions, languageIds, "meta_keyword")),
    },
  };
}

/** Approved reviews for a product, newest first. */
export async function getProductReviews(
  productId: number,
  params: { page?: number; perPage?: number } = {},
): Promise<Paginated<ReviewItem>> {
  const { page, perPage, skip } = paging(params.page, params.perPage ?? 10);

  const where: Prisma.ReviewWhereInput = { product_id: productId, status: true };
  const [rows, total] = await db.$transaction([
    db.review.findMany({
      where,
      select: { review_id: true, author: true, rating: true, text: true, date_added: true },
      orderBy: { date_added: "desc" },
      skip,
      take: perPage,
    }),
    db.review.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.review_id,
      author: row.author,
      rating: row.rating,
      text: row.text,
      createdAt: row.date_added.toISOString(),
    })),
    page,
    perPage,
    total,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

/** Writes a product review, pending approval like the old store does. */
export async function createReview(input: {
  productId: number;
  customerId: number;
  author: string;
  text: string;
  rating: number;
}): Promise<number> {
  const now = new Date();
  const row = await db.review.create({
    data: {
      product_id: input.productId,
      customer_id: input.customerId,
      author: input.author,
      text: input.text,
      rating: input.rating,
      // 0: a new review waits for the shop to approve it, as in the old admin.
      status: false,
      date_added: now,
      date_modified: now,
    },
    select: { review_id: true },
  });
  return row.review_id;
}

/**
 * Products with a discount running now.
 *
 * The specials table is read as text because of its zero dates, so the filter
 * for "running now" is done here rather than in SQL. Ids come from one query
 * over the specials table, then the cards are built by the same code every
 * other listing uses, so prices and photos cannot drift.
 */
export async function listOffers(params: {
  languageId: number;
  page?: number;
  perPage?: number;
}): Promise<Paginated<ProductCard>> {
  const { page, perPage, skip } = paging(params.page, params.perPage);

  let ids: number[] = [];
  try {
    const rows = await withRetry(
      () => db.$queryRaw<{ product_id: number }[]>`
        SELECT DISTINCT s.product_id
        FROM oc_product_special s
        JOIN oc_product p ON p.product_id = s.product_id AND p.status = 1
        JOIN oc_product_to_store ps ON ps.product_id = p.product_id AND ps.store_id = 0
        WHERE s.price > 0
        ORDER BY s.product_id DESC
        LIMIT 600
      `,
    );
    ids = rows.map((row) => Number(row.product_id)).filter((id) => Number.isInteger(id) && id > 0);
  } catch {
    return { items: [], page, perPage, total: 0, totalPages: 1 };
  }

  const cards: ProductCard[] = [];
  for (let index = 0; index < ids.length; index += 100) {
    const chunk = ids.slice(index, index + 100);
    cards.push(...(await listProductsByIds(chunk, { languageId: params.languageId })));
  }

  // Only a special that is actually cheaper than the regular price is an offer.
  const offers = cards
    .filter((card) => card.compareAt !== null && card.compareAt > card.price)
    .sort((a, b) => {
      const first = a.compareAt ? 1 - a.price / a.compareAt : 0;
      const second = b.compareAt ? 1 - b.price / b.compareAt : 0;
      return second - first;
    });

  return {
    items: offers.slice(skip, skip + perPage),
    page,
    perPage,
    total: offers.length,
    totalPages: Math.max(1, Math.ceil(offers.length / perPage)),
  };
}

/* ------------------------------------------------------------------ facets */

export type BrandFacet = { id: number; name: string; image: string | null; count: number };
export type AttributeFacet = { id: number; name: string; values: { text: string; count: number }[] };
export type CategoryFacet = { id: number; name: string; image: string | null; count: number };

export type ProductFacets = {
  brands: BrandFacet[];
  attributes: AttributeFacet[];
  subcategories: CategoryFacet[];
};

export type ProductListParamsWithFacets = ProductListParams & {
  brandIds?: number[];
  /** "attributeId:text", because the old table keeps the value as text. */
  attributeValues?: string[];
  subcategoryId?: number;
};

/** A filter value as the old table stores it: an attribute and its text. */
function parseAttributeValue(value: string): { attributeId: number; text: string } | null {
  const at = value.indexOf(":");
  if (at <= 0) return null;
  const attributeId = Number(value.slice(0, at));
  const text = value.slice(at + 1).trim();
  if (!Number.isSafeInteger(attributeId) || attributeId <= 0 || text === "") return null;
  return { attributeId, text };
}

/**
 * The counts beside each filter, computed from the same filtered set.
 *
 * One request per listing instead of one per filter: the brand, attribute and
 * child-category counts all come from the same `where` the page is showing, so
 * a count can never describe a different set of products than the grid does.
 */
export async function listProductsWithFacets(
  params: ProductListParamsWithFacets,
): Promise<Paginated<ProductCard> & { facets: ProductFacets }> {
  const languageIds = await languagePreference(params.languageId);
  const subtreeId = params.subcategoryId ?? params.categoryId;
  const categoryIds = subtreeId !== undefined ? await getCategorySubtreeIds(subtreeId) : null;
  const where = buildWhere(params, categoryIds, languageIds);

  const page = await listProducts(params);

  const [brandCounts, attributeCounts, childRows] = await Promise.all([
    db.product.groupBy({ by: ["manufacturer_id"], where, _count: { _all: true } }),
    db.productAttribute.groupBy({
      by: ["attribute_id", "text"],
      where: { product: where, language_id: { in: languageIds } },
      _count: { _all: true },
    }),
    params.categoryId !== undefined
      ? db.category.findMany({
          where: { parent_id: params.categoryId, status: true },
          select: { category_id: true, image: true, categoryDescriptions: { where: { language_id: { in: languageIds } }, select: { language_id: true, name: true } } },
          orderBy: [{ sort_order: "asc" }, { category_id: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  const brandIds = brandCounts
    .filter((row) => row.manufacturer_id > 0)
    .sort((a, b) => b._count._all - a._count._all)
    .slice(0, 30)
    .map((row) => row.manufacturer_id);
  const brandRows = brandIds.length
    ? await db.manufacturer.findMany({
        where: { manufacturer_id: { in: brandIds } },
        select: { manufacturer_id: true, name: true, image: true },
      })
    : [];
  const brandById = new Map(brandRows.map((row) => [row.manufacturer_id, row]));

  const attributeIds = [...new Set(attributeCounts.map((row) => row.attribute_id))];
  const attributeNames = attributeIds.length
    ? new Map(
        (
          await db.attributeDescription.findMany({
            where: { attribute_id: { in: attributeIds }, language_id: { in: languageIds } },
            select: { attribute_id: true, language_id: true, name: true },
          })
        ).map((row) => [row.attribute_id, row.name]),
      )
    : new Map<number, string>();

  const byAttribute = new Map<number, { text: string; count: number }[]>();
  for (const row of attributeCounts) {
    const list = byAttribute.get(row.attribute_id) ?? [];
    list.push({ text: row.text, count: row._count._all });
    byAttribute.set(row.attribute_id, list);
  }

  const childIds = childRows.map((row) => row.category_id);
  const childCounts = childIds.length
    ? await db.productToCategory.groupBy({
        by: ["category_id"],
        where: { category_id: { in: childIds }, product: where },
        _count: { _all: true },
      })
    : [];
  const childCountMap = new Map(childCounts.map((row) => [row.category_id, row._count._all]));

  return {
    ...page,
    facets: {
      brands: brandIds.map((id) => ({
        id,
        name: brandById.get(id)?.name ?? "",
        image: brandById.get(id)?.image || null,
        count: brandCounts.find((row) => row.manufacturer_id === id)?._count._all ?? 0,
      })),
      attributes: attributeIds
        .map((id) => ({
          id,
          name: attributeNames.get(id) ?? "",
          values: (byAttribute.get(id) ?? []).sort((a, b) => b.count - a.count).slice(0, 20),
        }))
        .filter((entry) => entry.name !== "" && entry.values.length > 0)
        .slice(0, 12),
      subcategories: childRows.map((row) => ({
        id: row.category_id,
        name: preferredRow(row.categoryDescriptions, languageIds)?.name ?? "",
        image: row.image || null,
        count: childCountMap.get(row.category_id) ?? 0,
      })),
    },
  };
}
