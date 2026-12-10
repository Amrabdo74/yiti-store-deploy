/**
 * Shapes returned by the query layer.
 *
 * These are plain, serialisable objects: no Prisma types leak out, Decimal
 * columns are already converted to numbers, and only the columns a screen
 * needs are selected.
 */

export type Paginated<T> = {
  items: T[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
};

export type CategoryNode = {
  id: number;
  name: string;
  image: string | null;
  children: CategoryNode[];
};

export type CategorySummary = {
  id: number;
  name: string;
};

export type CategoryDetail = CategorySummary & {
  image: string | null;
  description: string;
  parentId: number;
  meta: PageMeta;
};

export type PageMeta = {
  title: string;
  description: string;
  keywords: string;
};

export type ProductSort = "newest" | "price-asc" | "price-desc" | "popular";

export type ProductCard = {
  id: number;
  name: string;
  image: string | null;
  price: number;
  inStock: boolean;
  manufacturer: string | null;
  addedAt: Date;
};

export type ProductImage = {
  id: number;
  url: string;
};

export type ProductAttributeGroup = {
  groupId: number;
  groupName: string;
  attributes: { name: string; value: string }[];
};

export type ProductOptionValue = {
  id: number;
  name: string;
  priceDelta: number;
  pricePrefix: string;
  quantity: number;
};

export type ProductOption = {
  id: number;
  name: string;
  type: string;
  required: boolean;
  values: ProductOptionValue[];
};

export type ProductSpecial = {
  price: number;
  dateEnd: Date | null;
};

export type ProductDiscount = {
  quantity: number;
  price: number;
};

export type ProductDetail = {
  id: number;
  name: string;
  description: string;
  model: string;
  sku: string;
  image: string | null;
  images: ProductImage[];
  price: number;
  quantity: number;
  inStock: boolean;
  manufacturer: { id: number; name: string; image: string | null } | null;
  categories: CategorySummary[];
  attributes: ProductAttributeGroup[];
  options: ProductOption[];
  specials: ProductSpecial[];
  discounts: ProductDiscount[];
  meta: PageMeta;
};

export type ReviewItem = {
  id: number;
  author: string;
  rating: number;
  text: string;
  createdAt: Date;
};

export type Language = {
  id: number;
  code: string;
  name: string;
  isDefault: boolean;
};
