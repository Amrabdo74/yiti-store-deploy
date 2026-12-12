/**
 * The shapes the API returns and the web renders.
 *
 * Plain, serialisable objects: no Prisma types, decimals already converted to
 * numbers, dates as ISO strings (they cross an HTTP boundary), and only the
 * columns a screen needs.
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
  /** The category's own picture, when the store has one. */
  image?: string | null;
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

/**
 * The old toolbar's nine orders, plus the two older values still sent by a few
 * callers: "newest" and "popular" keep working and mean what they meant.
 */
export type ProductSort =
  | "default"
  | "name-asc"
  | "name-desc"
  | "price-asc"
  | "price-desc"
  | "rating-desc"
  | "rating-asc"
  | "model-asc"
  | "model-desc"
  | "newest"
  | "popular";

export type ProductCard = {
  id: number;
  name: string;
  image: string | null;
  price: number;
  /** Regular price when a special is running, so the card can show the saving. */
  compareAt: number | null;
  inStock: boolean;
  manufacturer: string | null;
  /** The store's own product code (oc_product.model). */
  model: string | null;
  /** ISO timestamp. */
  addedAt: string;
  /** Shipping weight as the catalogue stores it, read only. */
  weight?: number;
  /** A short description excerpt, only filled for the list view. */
  excerpt?: string;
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
  /** ISO timestamp, or null when the special never ends. */
  dateEnd: string | null;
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
  /** ISO timestamp. */
  createdAt: string;
};

export type Language = {
  id: number;
  code: string;
  name: string;
  isDefault: boolean;
};

export type ManufacturerSummary = {
  id: number;
  name: string;
  image: string | null;
  /** Products under this brand; brands with none are not listed. */
  productCount: number;
};

export type CustomerProfile = {
  id: number;
  customerGroupId: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  /** ISO timestamp. */
  dateAdded: string;
};

export type OrderSummary = {
  id: number;
  /** 0 means the old checkout wrote the order and never set a status. */
  statusId: number;
  statusName: string;
  total: number;
  currencyCode: string;
  /** ISO timestamp. */
  dateAdded: string;
  itemCount: number;
};

export type OrderLine = {
  id: number;
  productId: number;
  name: string;
  model: string;
  quantity: number;
  price: number;
  total: number;
};

export type OrderDetail = OrderSummary & {
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  paymentMethod: string;
  shippingMethod: string;
  lines: OrderLine[];
  totals: { title: string; value: number }[];
};
