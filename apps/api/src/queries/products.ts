import type { Prisma } from "@prisma/client";
import { db } from "../common/db";
import { getCategorySubtreeIds } from "./categories";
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
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: ProductSort;
};

function paging(page?: number, perPage?: number) {
  const safePage = Math.max(1, Math.trunc(page ?? 1));
  const safePerPage = Math.min(MAX_PER_PAGE, Math.max(1, Math.trunc(perPage ?? DEFAULT_PER_PAGE)));
  return { page: safePage, perPage: safePerPage, skip: (safePage - 1) * safePerPage };
}

function cardSelect(languageId: number): Prisma.ProductSelect {
  return {
    product_id: true,
    image: true,
    price: true,
    quantity: true,
    date_added: true,
    manufacturer_id: true,
    productDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 },
  };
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
async function categoryNames(ids: number[], languageId: number): Promise<Map<number, string>> {
  const wanted = [...new Set(ids.filter((id) => id > 0))];
  if (wanted.length === 0) return new Map();

  const rows = await db.category.findMany({
    where: { category_id: { in: wanted } },
    select: {
      category_id: true,
      categoryDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 },
    },
  });
  return new Map(rows.map((row) => [row.category_id, row.categoryDescriptions[0]?.name ?? ""]));
}

function orderByFor(sort: ProductSort | undefined): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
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
): Prisma.ProductWhereInput {
  const search = params.search?.trim();

  const descriptionWhere: Prisma.ProductDescriptionWhereInput = {
    language_id: params.languageId,
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { description: { contains: search } },
            { tag: { contains: search } },
          ],
        }
      : {}),
  };

  const priceRange: Prisma.DecimalFilter = {};
  if (params.minPrice !== undefined) priceRange.gte = params.minPrice;
  if (params.maxPrice !== undefined) priceRange.lte = params.maxPrice;

  return {
    status: true,
    productToStores: { some: { store_id: params.storeId ?? DEFAULT_STORE_ID } },
    productDescriptions: { some: descriptionWhere },
    ...(categoryIds ? { productToCategories: { some: { category_id: { in: categoryIds } } } } : {}),
    ...(params.manufacturerId !== undefined ? { manufacturer_id: params.manufacturerId } : {}),
    ...(params.inStock ? { quantity: { gt: 0 } } : {}),
    ...(params.minPrice !== undefined || params.maxPrice !== undefined ? { price: priceRange } : {}),
    ...(search ? { OR: [{ model: { contains: search } }, { sku: { contains: search } }] } : {}),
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
    productDescriptions: { name: string }[];
  },
  manufacturer: string | null,
): ProductCard {
  return {
    id: row.product_id,
    name: row.productDescriptions[0]?.name ?? "",
    image: row.image,
    price: toNumber(row.price),
    inStock: row.quantity > 0,
    manufacturer,
    addedAt: row.date_added.toISOString(),
  };
}

/** Paged, filtered product list. */
export async function listProducts(params: ProductListParams): Promise<Paginated<ProductCard>> {
  const { page, perPage, skip } = paging(params.page, params.perPage);
  const categoryIds =
    params.categoryId !== undefined ? await getCategorySubtreeIds(params.categoryId) : null;
  const where = buildWhere(params, categoryIds);

  const [rows, total] = await db.$transaction([
    db.product.findMany({
      where,
      select: cardSelect(params.languageId),
      orderBy: orderByFor(params.sort),
      skip,
      take: perPage,
    }),
    db.product.count({ where }),
  ]);

  const names = await manufacturerNames(rows.map((row) => row.manufacturer_id));

  return {
    items: rows.map((row) => toCard(row, names.get(row.manufacturer_id) ?? null)),
    page,
    perPage,
    total,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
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

  const row = await db.product.findFirst({
    where: {
      product_id: id,
      status: true,
      productToStores: { some: { store_id: params.storeId ?? DEFAULT_STORE_ID } },
      productDescriptions: { some: { language_id: languageId } },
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
        where: { language_id: languageId },
        select: {
          name: true,
          description: true,
          meta_title: true,
          meta_description: true,
          meta_keyword: true,
        },
        take: 1,
      },
      productImages: {
        select: { product_image_id: true, image: true },
        orderBy: [{ sort_order: "asc" }, { product_image_id: "asc" }],
      },
      productToCategories: { select: { category_id: true } },
      productAttributes: {
        where: { language_id: languageId },
        select: {
          text: true,
          attribute: {
            select: {
              attribute_id: true,
              attributeDescriptions: {
                where: { language_id: languageId },
                select: { name: true },
                take: 1,
              },
              attribute_group: {
                select: {
                  attribute_group_id: true,
                  sort_order: true,
                  attributeGroupDescriptions: {
                    where: { language_id: languageId },
                    select: { name: true },
                    take: 1,
                  },
                },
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
          option: {
            select: {
              option_id: true,
              type: true,
              optionDescriptions: {
                where: { language_id: languageId },
                select: { name: true },
                take: 1,
              },
            },
          },
          productOptionValues: {
            select: {
              product_option_value_id: true,
              price: true,
              price_prefix: true,
              quantity: true,
              option_value: {
                select: {
                  option_value_id: true,
                  optionValueDescriptions: {
                    where: { language_id: languageId },
                    select: { name: true },
                    take: 1,
                  },
                },
              },
            },
            orderBy: { product_option_value_id: "asc" },
          },
        },
        orderBy: { product_option_id: "asc" },
      },
      productSpecials: {
        select: { price: true, date_end: true },
        orderBy: { priority: "asc" },
      },
      productDiscounts: {
        select: { quantity: true, price: true },
        orderBy: [{ quantity: "asc" }, { priority: "asc" }],
      },
    },
  });
  if (!row) return null;

  const description = row.productDescriptions[0];

  // Both lookups stay separate from the product row: a 0 manufacturer id or a
  // deleted category has no parent row, and a relation select would turn that
  // into a failed product page instead of a missing label.
  const [manufacturer, names] = await Promise.all([
    row.manufacturer_id > 0
      ? db.manufacturer.findUnique({
          where: { manufacturer_id: row.manufacturer_id },
          select: { manufacturer_id: true, name: true, image: true },
        })
      : Promise.resolve(null),
    categoryNames(
      row.productToCategories.map((link) => link.category_id),
      languageId,
    ),
  ]);

  // Attributes are grouped for display, ordered by the group's sort_order.
  const groups = new Map<number, ProductAttributeGroup & { order: number }>();
  for (const link of row.productAttributes) {
    const attribute = link.attribute;
    const name = attribute.attributeDescriptions[0]?.name;
    if (!name) continue;
    const groupId = attribute.attribute_group.attribute_group_id;
    const group =
      groups.get(groupId) ??
      ({
        groupId,
        groupName: attribute.attribute_group.attributeGroupDescriptions[0]?.name ?? "",
        attributes: [],
        order: attribute.attribute_group.sort_order,
      } satisfies ProductAttributeGroup & { order: number });
    group.attributes.push({ name, value: link.text });
    groups.set(groupId, group);
  }

  const options: ProductOption[] = row.productOptions.map((option) => ({
    id: option.product_option_id,
    name: option.option.optionDescriptions[0]?.name ?? "",
    type: option.option.type,
    required: option.required,
    values: option.productOptionValues.map((value) => ({
      id: value.product_option_value_id,
      name: value.option_value.optionValueDescriptions[0]?.name ?? "",
      priceDelta: toNumber(value.price),
      pricePrefix: value.price_prefix,
      quantity: value.quantity,
    })),
  }));

  return {
    id: row.product_id,
    name: description?.name ?? "",
    description: description?.description ?? "",
    model: row.model,
    sku: row.sku,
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
    specials: row.productSpecials.map((special) => ({
      price: toNumber(special.price),
      dateEnd: special.date_end ? special.date_end.toISOString() : null,
    })),
    discounts: row.productDiscounts.map((discount) => ({
      quantity: discount.quantity,
      price: toNumber(discount.price),
    })),
    meta: {
      title: description?.meta_title ?? "",
      description: description?.meta_description ?? "",
      keywords: description?.meta_keyword ?? "",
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
