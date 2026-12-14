import { adminToken } from "../admin-session";
import { ApiError, apiBase, apiFetch } from "./client";

export type AdminState = {
  setupRequired: boolean;
  signedIn: boolean;
  admin: { id: number; username: string; firstname: string } | null;
  /** The routes this admin may open; null for the administrator group, which may open everything. */
  routes?: string[] | null;
};

export type AdminOrderRow = {
  id: number;
  dateAdded: string;
  dateModified: string;
  customer: string;
  email: string;
  total: number;
  currencyCode: string;
  paymentMethod: string;
  paymentCode: string;
  statusId: number;
  statusName: string;
};

export type AdminOrderDetail = AdminOrderRow & {
  invoiceNo: number;
  invoicePrefix: string;
  comment: string;
  telephone: string;
  shippingMethod: string;
  address: string;
  city: string;
  zone: string;
  country: string;
  lines: {
    id: number;
    productId: number;
    name: string;
    model: string;
    quantity: number;
    price: number;
    total: number;
    options?: { id: number; name: string; value: string; type: string }[];
  }[];
  totals: { title: string; value: number }[];
  history: { id: number; statusId: number; statusName: string; dateAdded: string; comment: string; notify: boolean }[];
};

export type AdminProductRow = {
  id: number;
  name: string;
  model: string;
  image: string | null;
  price: number;
  quantity: number;
  status: boolean;
  categories: string[];
};

export async function adminState(): Promise<AdminState | null> {
  try {
    return await apiFetch<AdminState>("/api/admin/state", { token: await adminToken() });
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

export async function adminSignIn(body: { username: string; password: string }) {
  return apiFetch<{ token: string; admin: { id: number; username: string; firstname: string } }>(
    "/api/admin/login",
    { method: "POST", body },
  );
}

export async function adminSetup(body: {
  username: string;
  password: string;
  firstname: string;
  lastname: string;
  email: string;
}) {
  return apiFetch<{ token: string; admin: { id: number; username: string; firstname: string } }>(
    "/api/admin/setup",
    { method: "POST", body },
  );
}

export type AdminGroup = {
  id: number;
  name: string;
  users: number;
  access: string[];
  modify: string[];
  /** Entries the stored JSON holds, repeats included, before deduplication. */
  stored: { access: number; modify: number };
};

export async function adminUserGroups() {
  return apiFetch<AdminGroup[]>("/api/admin/user-groups", { token: await adminToken() });
}

export async function adminUserGroup(id: number) {
  return apiFetch<AdminGroup>(`/api/admin/user-groups/${id}`, { token: await adminToken() });
}

export async function adminSaveUserGroup(id: number, body: { access: string[]; modify: string[] }) {
  return apiFetch<{ ok: boolean; id: number }>(`/api/admin/user-groups/${id}`, {
    method: "POST",
    body,
    token: await adminToken(),
  });
}

export type AdminDashboard = {
  visitorsNow: number;
  customers: number;
  salesTotal: number;
  orders: number;
  categories: number;
  products: number;
  statusCounts: { id: number; name: string; count: number }[];
  chart: { days: string[]; orders: number[]; customers: number[] };
  activity: { id: number; customer: string; key: string; dateAdded: string }[];
};

export async function adminDashboard(range?: string) {
  return apiFetch<AdminDashboard>("/api/admin/dashboard", { token: await adminToken(), query: { range } });
}

export async function adminOrders(query: {
  q?: string;
  page?: number;
  status?: string;
  payment?: string;
  from?: string;
  to?: string;
  modifiedFrom?: string;
  modifiedTo?: string;
  total?: string;
}) {
  return apiFetch<{ rows: AdminOrderRow[]; total: number }>("/api/admin/orders", {
    token: await adminToken(),
    query: {
      q: query.q,
      page: query.page,
      status: query.status,
      payment: query.payment,
      from: query.from,
      to: query.to,
      modifiedFrom: query.modifiedFrom,
      modifiedTo: query.modifiedTo,
      total: query.total,
    },
  });
}

export async function adminStatuses() {
  const answer = await apiFetch<{ id: number; name: string }[] | { rows?: { id: number; name: string }[] }>(
    "/api/admin/statuses",
    { token: await adminToken() },
  );
  // The list has arrived as a bare array and, in older builds, inside a wrapper:
  // either way a screen must get an array and never a crash.
  if (Array.isArray(answer)) return answer;
  return Array.isArray(answer?.rows) ? answer.rows : [];
}

export async function adminOrder(orderId: number) {
  return apiFetch<AdminOrderDetail>(`/api/admin/orders/${orderId}`, { token: await adminToken() });
}

export async function adminProducts(query: { q?: string; page?: number }) {
  return apiFetch<{ rows: AdminProductRow[]; total: number }>("/api/admin/products", {
    token: await adminToken(),
    query: { q: query.q, page: query.page },
  });
}

export async function adminChangeStatus(
  orderId: number,
  body: { statusId: number; comment: string; notify: boolean },
) {
  return apiFetch<{ ok: boolean; orderId: number; statusId: number }>(`/api/admin/orders/${orderId}/status`, {
    method: "POST",
    body,
    token: await adminToken(),
  });
}

export async function adminDeleteOrder(orderId: number) {
  return apiFetch<{ ok: boolean; orderId: number }>(`/api/admin/orders/${orderId}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export async function adminEditOrder(
  orderId: number,
  body: { email: string; telephone: string; paymentMethod: string; shippingMethod: string; comment: string },
) {
  return apiFetch<{ ok: boolean; orderId: number }>(`/api/admin/orders/${orderId}/edit`, {
    method: "POST",
    body,
    token: await adminToken(),
  });
}

export type AdminReviewRow = {
  id: number;
  productId: number;
  productName: string;
  author: string;
  text: string;
  rating: number;
  status: boolean;
  dateAdded: string;
};

export async function adminReviews(pendingOnly: boolean) {
  return apiFetch<AdminReviewRow[]>("/api/admin/reviews", {
    token: await adminToken(),
    query: { pending: pendingOnly ? 1 : 0 },
  });
}

export async function adminReview(reviewId: number) {
  return apiFetch<AdminReviewRow>(`/api/admin/reviews/${reviewId}`, { token: await adminToken() });
}

export type ReviewInput = {
  author: string;
  text: string;
  rating: number;
  status: boolean;
};

export async function adminUpdateReview(reviewId: number, body: ReviewInput) {
  return apiFetch<{ ok: boolean; reviewId: number }>(`/api/admin/reviews/${reviewId}/update`, {
    method: "POST",
    body,
    token: await adminToken(),
  });
}

export async function adminApproveReview(reviewId: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/reviews/${reviewId}/approve`, {
    method: "POST",
    token: await adminToken(),
  });
}

export async function adminDeleteReview(reviewId: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/reviews/${reviewId}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminReturnRow = {
  id: number;
  orderId: number;
  customer: string;
  product: string;
  quantity: number;
  opened: boolean;
  statusId: number;
  statusName: string;
  typeName: string;
  comment: string;
  dateAdded: string;
  dateModified: string;
};

export async function adminReturns() {
  return apiFetch<AdminReturnRow[]>("/api/admin/returns", { token: await adminToken() });
}

export async function adminReturnStatuses() {
  return apiFetch<{ id: number; name: string }[]>("/api/admin/return-statuses", { token: await adminToken() });
}

export async function adminChangeReturnStatus(returnId: number, body: { statusId: number; comment: string; notify: boolean }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/returns/${returnId}/status`, {
    method: "POST",
    body,
    token: await adminToken(),
  });
}

export type AdminProductDetail = {
  id: number;
  name: string;
  description: string;
  model: string;
  sku: string;
  price: number;
  quantity: number;
  status: boolean;
  image: string | null;
  images: { id: number; url: string }[];
  categoryIds: number[];
  manufacturerId: number;
  taxClassId: number;
  dateAdded: string;
};

export type ProductInput = {
  name: string;
  manufacturerId?: number;
  taxClassId?: number;
  description: string;
  model: string;
  sku: string;
  price: number;
  quantity: number;
  status: boolean;
  categoryIds: number[];
};

export async function adminProduct(productId: number) {
  return apiFetch<AdminProductDetail>(`/api/admin/products/${productId}`, { token: await adminToken() });
}

export async function adminCategories() {
  return apiFetch<{ id: number; name: string; parentId: number }[]>("/api/admin/categories", {
    token: await adminToken(),
  });
}

export async function adminCreateProduct(body: ProductInput) {
  return apiFetch<{ productId: number }>("/api/admin/products", {
    method: "POST",
    body,
    token: await adminToken(),
  });
}

export async function adminDeleteProducts(ids: number[]) {
  return apiFetch<{ removed: number }>("/api/admin/products/delete", {
    method: "POST",
    body: { ids },
    token: await adminToken(),
  });
}

export async function adminUpdateProduct(productId: number, body: ProductInput) {
  return apiFetch<{ ok: boolean; productId: number }>(`/api/admin/products/${productId}`, {
    method: "POST",
    body,
    token: await adminToken(),
  });
}

export type AdminCustomerRow = {
  id: number;
  name: string;
  email: string;
  telephone: string;
  ip: string;
  groupName: string;
  status: boolean;
  dateAdded: string;
  orders: number;
  spent: number;
};

export type AdminCustomerAddress = {
  id: number;
  name: string;
  company: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
  zone: string;
};

export type AdminCustomerDetail = {
  id: number;
  name: string;
  firstname: string;
  lastname: string;
  customerGroupId: number;
  isSeller: boolean;
  storeName: string;
  commission: number;
  email: string;
  telephone: string;
  status: boolean;
  newsletter: boolean;
  dateAdded: string;
  orders: number;
  spent: number;
  addresses: AdminCustomerAddress[];
  recentOrders: {
    id: number;
    dateAdded: string;
    total: number;
    currencyCode: string;
    statusId: number;
    statusName: string;
  }[];
};

export type AdminBannerImage = {
  id: number;
  languageId: number;
  languageCode: string;
  title: string;
  link: string;
  image: string;
  sortOrder: number;
};

export type AdminBanner = { id: number; name: string; status: boolean; images: AdminBannerImage[] };

export async function adminBanners() {
  return apiFetch<{ rows: AdminBanner[] }>("/api/admin/banners", { token: await adminToken() });
}

export async function adminCreateBanner(name: string) {
  return apiFetch<{ id: number }>("/api/admin/banners", { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminUpdateBanner(id: number, body: { name?: string; status?: boolean }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/banners/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteBanner(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/banners/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminCreateBannerImage(
  bannerId: number,
  body: { title?: string; link?: string; image: string; sortOrder?: number },
) {
  return apiFetch<{ id: number }>(`/api/admin/banners/${bannerId}/images`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminUpdateBannerImage(
  id: number,
  body: { title?: string; link?: string; image?: string; sortOrder?: number },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/banner-images/${id}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteBannerImage(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/banner-images/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminSeoUrl = { id: number; keyword: string; query: string; languageCode: string; storeId: number; storeName: string };

export async function adminSeoUrls() {
  return apiFetch<{ rows: AdminSeoUrl[] }>("/api/admin/seo-urls", { token: await adminToken() });
}

export async function adminCreateSeoUrl(body: { keyword: string; query: string; languageId: number }) {
  return apiFetch<{ id: number }>("/api/admin/seo-urls", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateSeoUrl(id: number, body: { keyword?: string; query?: string }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/seo-urls/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteSeoUrl(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/seo-urls/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminSubscriber = { id: number; email: string; name: string; ip: string };

export async function adminNewsletter() {
  return apiFetch<{ rows: AdminSubscriber[] }>("/api/admin/newsletter", { token: await adminToken() });
}

export async function adminDeleteSubscriber(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/newsletter/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminApprovalRow = {
  customerId: number;
  name: string;
  email: string;
  telephone: string;
  group: string;
  type: string;
  at: string;
  status: boolean;
};

export async function adminApprovals() {
  return apiFetch<{ rows: AdminApprovalRow[] }>("/api/admin/approvals", { token: await adminToken() });
}

export async function adminDecideApproval(customerId: number, approve: boolean) {
  return apiFetch<{ ok: boolean }>(`/api/admin/approvals/${customerId}`, {
    method: "POST",
    token: await adminToken(),
    body: { approve },
  });
}

export type AdminStockStatus = {
  id: number;
  name: string;
  names: { languageCode: string; name: string }[];
  productCount: number;
};

export type AdminUnitRow = { id: number; title: string; unit: string; value: number; productCount: number };

export async function adminStockUnits() {
  return apiFetch<{ statuses: AdminStockStatus[]; lengths: AdminUnitRow[]; weights: AdminUnitRow[] }>(
    "/api/admin/stock-units",
    { token: await adminToken() },
  );
}

export async function adminCreateStockStatus(name: string) {
  return apiFetch<{ id: number }>("/api/admin/stock-statuses", { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminRenameStockStatus(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/stock-statuses/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}

export async function adminDeleteStockStatus(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/stock-statuses/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export async function adminCreateUnitClass(body: { kind: "length" | "weight"; title: string; unit: string; value: number }) {
  return apiFetch<{ id: number }>("/api/admin/unit-classes", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateUnitClass(
  kind: "length" | "weight",
  id: number,
  body: { title?: string; unit?: string; value?: number },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/unit-classes/${kind}/${id}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteUnitClass(kind: "length" | "weight", id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/unit-classes/${kind}/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminLanguageRow = { id: number; name: string; code: string; status: boolean; isDefault: boolean };
export type AdminCurrencyRow = { id: number; title: string; code: string; value: number; status: boolean; isStore: boolean };
export type AdminCountryRow = { id: number; name: string; isoCode: string; status: boolean; zoneCount: number };

export async function adminStoreSettings() {
  return apiFetch<{ languages: AdminLanguageRow[]; currencies: AdminCurrencyRow[]; countries: AdminCountryRow[] }>(
    "/api/admin/store-settings",
    { token: await adminToken() },
  );
}

export async function adminSetLanguageStatus(id: number, status: boolean) {
  return apiFetch<{ ok: boolean }>(`/api/admin/store-settings/language/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { status },
  });
}

export async function adminSetCurrencyStatus(id: number, status: boolean) {
  return apiFetch<{ ok: boolean }>(`/api/admin/store-settings/currency/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { status },
  });
}

export async function adminSetCountryStatus(id: number, status: boolean) {
  return apiFetch<{ ok: boolean }>(`/api/admin/store-settings/country/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { status },
  });
}

export type AdminTaxRate = {
  id: number;
  name: string;
  rate: number;
  type: string;
  geoZone: string;
  usedByClasses: number;
};

export type AdminTaxClass = {
  id: number;
  title: string;
  description: string;
  productCount: number;
  rules: { id: number; rateId: number; rateName: string; rate: number; based: string; priority: number }[];
};

export async function adminTaxes() {
  return apiFetch<{ rates: AdminTaxRate[]; classes: AdminTaxClass[]; zones: { id: number; name: string }[] }>(
    "/api/admin/taxes",
    { token: await adminToken() },
  );
}

export async function adminCreateTaxRate(body: { name: string; rate: number; type: string; geoZoneId: number }) {
  return apiFetch<{ id: number }>("/api/admin/tax-rates", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateTaxRate(
  id: number,
  body: { name?: string; rate?: number; type?: string; geoZoneId?: number },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/tax-rates/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteTaxRate(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/tax-rates/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminCreateTaxClass(body: { title: string; description?: string }) {
  return apiFetch<{ id: number }>("/api/admin/tax-classes", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateTaxClass(id: number, body: { title?: string; description?: string }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/tax-classes/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteTaxClass(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/tax-classes/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminAddTaxRule(classId: number, body: { rateId: number; based: string }) {
  return apiFetch<{ id: number }>(`/api/admin/tax-classes/${classId}/rules`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteTaxRule(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/tax-rules/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminStatusRow = {
  id: number;
  name: string;
  names: { languageId: number; languageCode: string; name: string }[];
  orderCount: number;
};

export async function adminOrderStatuses() {
  return apiFetch<{ rows: AdminStatusRow[] }>("/api/admin/order-statuses", { token: await adminToken() });
}

export async function adminCreateOrderStatus(name: string) {
  return apiFetch<{ id: number }>("/api/admin/order-statuses", {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}

export async function adminRenameOrderStatus(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/order-statuses/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}

export async function adminDeleteOrderStatus(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/order-statuses/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminCustomerGroup = {
  id: number;
  name: string;
  description: string;
  approval: boolean;
  sortOrder: number;
  customerCount: number;
};

export async function adminCustomerGroups() {
  return apiFetch<{ rows: AdminCustomerGroup[] }>("/api/admin/customer-groups", { token: await adminToken() });
}

export async function adminCreateCustomerGroup(body: { name: string; description?: string }) {
  return apiFetch<{ id: number }>("/api/admin/customer-groups", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateCustomerGroup(
  id: number,
  body: { name?: string; description?: string; approval?: boolean },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/customer-groups/${id}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteCustomerGroup(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/customer-groups/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminRewardRow = {
  customerId: number;
  name: string;
  email: string;
  points: number;
  lastAt: string | null;
};

export type AdminRewardEntry = {
  id: number;
  description: string;
  points: number;
  orderId: number;
  at: string;
};

export async function adminRewards() {
  return apiFetch<{ rows: AdminRewardRow[] }>("/api/admin/rewards", { token: await adminToken() });
}

export async function adminRewardHistory(customerId: number) {
  return apiFetch<{ rows: AdminRewardEntry[] }>(`/api/admin/rewards/${customerId}`, { token: await adminToken() });
}

export async function adminAddReward(customerId: number, body: { points: number; description: string }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/rewards/${customerId}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export type AdminOptionValue = { id: number; name: string; image: string; usedByProducts: number };
export type AdminOption = {
  id: number;
  name: string;
  type: string;
  sortOrder: number;
  required: boolean;
  values: AdminOptionValue[];
};

export const OPTION_TYPES = ["select", "radio", "checkbox", "input", "textarea", "file"] as const;

export async function adminOptions() {
  return apiFetch<{ rows: AdminOption[] }>("/api/admin/options", { token: await adminToken() });
}

export async function adminCreateOption(body: { name: string; type: string; sortOrder?: number }) {
  return apiFetch<{ id: number }>("/api/admin/options", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateOption(id: number, body: { name?: string; type?: string; sortOrder?: number }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/options/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteOption(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/options/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminCreateOptionValue(optionId: number, name: string) {
  return apiFetch<{ id: number }>(`/api/admin/options/${optionId}/values`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}

export async function adminRenameOptionValue(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/option-values/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}

export async function adminDeleteOptionValue(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/option-values/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminAttributeRow = {
  id: number;
  name: string;
  groupId: number;
  groupName: string;
  sortOrder: number;
};
export type AdminAttributeGroup = {
  id: number;
  name: string;
  sortOrder: number;
  attributeCount: number;
};

export async function adminAttributes() {
  return apiFetch<{ rows: AdminAttributeRow[]; groups: AdminAttributeGroup[] }>("/api/admin/attributes", {
    token: await adminToken(),
  });
}

export async function adminCreateAttributeGroup(name: string) {
  return apiFetch<{ id: number }>("/api/admin/attributes", { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminRenameAttributeGroup(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/attributes/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}

export async function adminDeleteAttributeGroup(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/attributes/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export async function adminCreateAttribute(groupId: number, name: string, sortOrder?: number) {
  return apiFetch<{ id: number }>(`/api/admin/attributes/${groupId}/values`, {
    method: "POST",
    token: await adminToken(),
    body: { name, sortOrder },
  });
}

export async function adminUpdateAttribute(
  id: number,
  body: { name?: string; groupId?: number; sortOrder?: number },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/attribute-values/${id}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteAttribute(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/attribute-values/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminFilterRow = {
  id: number;
  name: string;
  groupId: number;
  groupName: string;
  sortOrder: number;
};
export type AdminFilterGroup = { id: number; name: string; sortOrder: number; filterCount: number };

export async function adminFilters() {
  return apiFetch<{ rows: AdminFilterRow[]; groups: AdminFilterGroup[] }>("/api/admin/filters", {
    token: await adminToken(),
  });
}

export async function adminCreateFilterGroup(name: string) {
  return apiFetch<{ id: number }>("/api/admin/filters", { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminRenameFilterGroup(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/filters/${id}`, { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminDeleteFilterGroup(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/filters/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminCreateFilter(groupId: number, name: string, sortOrder?: number) {
  return apiFetch<{ id: number }>(`/api/admin/filters/${groupId}/values`, {
    method: "POST",
    token: await adminToken(),
    body: { name, sortOrder },
  });
}

export async function adminUpdateFilter(id: number, body: { name?: string; groupId?: number; sortOrder?: number }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/filter-values/${id}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteFilter(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/filter-values/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminManufacturerRow = { id: number; name: string; image: string; sortOrder: number; productCount: number };

export async function adminManufacturers() {
  return apiFetch<{ rows: AdminManufacturerRow[] }>("/api/admin/manufacturers", { token: await adminToken() });
}

export async function adminCreateManufacturer(body: { name: string; image?: string }) {
  return apiFetch<{ id: number }>("/api/admin/manufacturers", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateManufacturer(id: number, body: { name?: string; image?: string }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/manufacturers/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteManufacturer(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/manufacturers/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export type AdminUserRow = {
  id: number;
  username: string;
  name: string;
  email: string;
  status: boolean;
  group: string;
  groupId: number;
  dateAdded: string;
};

export async function adminUsers() {
  return apiFetch<{ rows: AdminUserRow[] }>("/api/admin/users", { token: await adminToken() });
}

export async function adminCreateUser(body: {
  username: string;
  password: string;
  firstname: string;
  lastname: string;
  email: string;
  userGroupId?: number;
}) {
  return apiFetch<{ id: number }>("/api/admin/users", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateUser(
  id: number,
  body: { firstname?: string; lastname?: string; email?: string; status?: boolean; password?: string; userGroupId?: number },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/users/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteUser(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/users/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminMessageRow = {
  id: number;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
};

export async function adminMessages() {
  return apiFetch<{ rows: AdminMessageRow[] }>("/api/admin/messages", { token: await adminToken() });
}

export async function adminDeleteMessage(messageId: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/messages/${messageId}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

export async function adminCustomers(query: { q?: string; page?: number } = {}) {
  return apiFetch<{ rows: AdminCustomerRow[]; total: number }>("/api/admin/customers", {
    token: await adminToken(),
    query: { q: query.q, page: query.page },
  });
}

export async function adminCustomer(customerId: number) {
  return apiFetch<AdminCustomerDetail>(`/api/admin/customers/${customerId}`, {
    token: await adminToken(),
  });
}

export type AdminSettings = {
  values: Record<string, string>;
  keys: { secretKey: boolean; publishableKey: boolean };
};

export async function adminSettings() {
  return apiFetch<AdminSettings>("/api/admin/settings", { token: await adminToken() });
}

export async function adminSaveSettings(
  group: "shipping" | "payment" | "invoice" | "statuses",
  patch: Record<string, string | string[] | boolean>,
) {
  return apiFetch<AdminSettings>("/api/admin/settings", {
    method: "POST",
    body: { group, ...patch },
    token: await adminToken(),
  });
}

/**
 * Product pictures.
 *
 * The upload goes to the API as multipart form data: the file bytes never touch
 * this app's own storage, and the API is the only place that writes the rows.
 */
export type ProductImageRow = { id: number; url: string };

async function imageRequest<T>(path: string, init: RequestInit): Promise<T> {
  const token = await adminToken();
  const response = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: { accept: "application/json", authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const raw = await response.text();
  const payload = raw === "" ? null : (JSON.parse(raw) as { code?: string; message?: string });
  if (!response.ok) {
    throw new ApiError(response.status, payload?.code ?? "request_failed", payload?.message ?? "تعذّر تنفيذ الطلب.");
  }
  return payload as T;
}

export async function adminUploadImages(productId: number, files: File[]) {
  const form = new FormData();
  for (const file of files) form.append("images", file);
  return imageRequest<{ ok: boolean }>(`/api/admin/products/${productId}/images`, { method: "POST", body: form });
}

export async function adminSetPrimaryImage(productId: number, imageId: number) {
  return imageRequest<{ ok: boolean }>(`/api/admin/products/${productId}/images/${imageId}/primary`, { method: "POST" });
}

export async function adminDeleteImage(productId: number, imageId: number) {
  return imageRequest<{ ok: boolean }>(`/api/admin/products/${productId}/images/${imageId}`, { method: "DELETE" });
}

export async function adminReorderImages(productId: number, ids: number[]) {
  return imageRequest<{ ok: boolean }>(`/api/admin/products/${productId}/images/order`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids }),
  });
}

/** The category tree the dashboard edits. */
export type AdminCategoryRow = {
  id: number;
  name: string;
  parentId: number;
  sortOrder: number;
  status: boolean;
  image: string | null;
  productCount: number;
  depth: number;
  top: boolean;
  columns: number;
  description: string;
  metaTitle: string;
  metaDescription: string;
  metaKeyword: string;
};

export async function adminCategoryTree(): Promise<AdminCategoryRow[]> {
  const result = await apiFetch<{ rows: AdminCategoryRow[] }>("/api/admin/categories/tree", { token: await adminToken() });
  return result.rows;
}

export type CategoryInput = {
  name: string;
  description: string;
  parentId: number;
  sortOrder: number;
  status: boolean;
  top?: boolean;
  columns?: number;
  metaTitle?: string;
  metaDescription?: string;
  metaKeyword?: string;
};

export async function adminCreateCategory(body: CategoryInput) {
  return apiFetch<{ ok: boolean; id: number }>("/api/admin/categories", { method: "POST", body, token: await adminToken() });
}

export async function adminUpdateCategory(id: number, body: CategoryInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/categories/${id}`, { method: "POST", body, token: await adminToken() });
}

export async function adminDeleteCategory(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/categories/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminUploadCategoryImage(id: number, file: File) {
  const form = new FormData();
  form.append("image", file);
  return imageRequest<{ ok: boolean; image: string }>(`/api/admin/categories/${id}/image`, { method: "POST", body: form });
}

/** Coupons, as the dashboard lists and edits them. */
export type AdminCouponRow = {
  id: number;
  name: string;
  code: string;
  type: "P" | "F";
  discount: number;
  total: number;
  shipping: boolean;
  logged: boolean;
  status: boolean;
  dateStart: string | null;
  dateEnd: string | null;
  usesTotal: number;
  usesCustomer: string;
  usedCount: number;
  storeName: string;
};

export type CouponInput = Omit<AdminCouponRow, "id" | "usedCount" | "storeName">;

export async function adminCoupons(): Promise<AdminCouponRow[]> {
  const result = await apiFetch<{ rows: AdminCouponRow[] }>("/api/admin/coupons", { token: await adminToken() });
  return result.rows;
}

export async function adminCreateCoupon(body: CouponInput) {
  return apiFetch<{ ok: boolean; id: number }>("/api/admin/coupons", { method: "POST", body, token: await adminToken() });
}

export async function adminUpdateCoupon(id: number, body: CouponInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/coupons/${id}`, { method: "POST", body, token: await adminToken() });
}

export async function adminDeleteCoupon(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/coupons/${id}/delete`, { method: "POST", token: await adminToken() });
}

/** The store's information pages, for the editor. */
export type AdminInformationRow = {
  id: number;
  status: boolean;
  sortOrder: number;
  bottom: boolean;
  languages: {
    languageId: number;
    code: string;
    title: string;
    description: string;
    metaTitle: string;
    metaDescription: string;
    metaKeyword: string;
  }[];
};

export async function adminInformationPages(): Promise<AdminInformationRow[]> {
  const result = await apiFetch<{ rows: AdminInformationRow[] }>("/api/admin/information", { token: await adminToken() });
  return result.rows;
}

export async function adminSaveInformationPage(body: {
  id: number;
  status: boolean;
  sortOrder?: number;
  bottom?: boolean;
  languages: {
    languageId: number;
    title: string;
    description: string;
    metaTitle?: string;
    metaDescription?: string;
    metaKeyword?: string;
  }[];
}) {
  return apiFetch<{ ok: boolean }>("/api/admin/information", { method: "POST", body, token: await adminToken() });
}

export type AdminVendorRow = {
  storeId: number;
  sellerId: number;
  storeName: string;
  owner: string;
  email: string;
  phone: string;
  address: string;
  published: boolean;
  removed: boolean;
  products: number;
  orders: number;
  createdAt: string;
};

export type AdminVendorDetail = AdminVendorRow & {
  city: string;
  area: string;
  commission: number | null;
  recentOrders: { orderId: number; quantity: number; total: number; statusId: number; createdAt: string }[];
};

export type AdminSellerRow = {
  sellerId: number;
  name: string;
  email: string;
  status: boolean;
  store: string;
  dateAdded: string;
};

/** The old «البائع» list: every seller as a customer, with the shop's name. */
export type AdminCommissionRow = {
  id: number;
  orderId: number;
  productName: string;
  productPrice: number;
  storeName: string;
  percent: number;
  fixed: number;
  shipping: number;
  commission: number;
  createdAt: string;
};

/** العمولات: the store's cut on every seller order line. */
export async function adminCommissions(query: { storeId?: string; from?: string; to?: string } = {}) {
  return apiFetch<{ items: AdminCommissionRow[] }>("/api/admin/commissions", {
    token: await adminToken(),
    query: { ...query },
  });
}

export type AdminCommissionInvoiceRow = {
  id: number;
  storeName: string;
  totalAmount: number;
  totalCommission: number;
  totalPayAmount: number;
  createdAt: string;
};

export async function adminCommissionInvoices(query: { storeId?: string; from?: string; to?: string } = {}) {
  return apiFetch<{ items: AdminCommissionInvoiceRow[] }>("/api/admin/commission-invoices", {
    token: await adminToken(),
    query: { ...query },
  });
}

export type AdminSellerPlanView = {
  sellerId: number;
  sellerName: string;
  storeName: string;
  productsUsed: number;
  productsAllowed: number | null;
  currentPlanName: string;
  currentPlanEnds: string | null;
  rows: {
    id: number;
    planName: string;
    status: number;
    newStatus: number;
    invoiceId: number;
    invoiceStatus: string;
    startDate: string | null;
    endDate: string | null;
  }[];
};

export async function adminSendSellerMessage(sellerId: number, message: string) {
  return apiFetch<{ id: number }>(`/api/admin/sellers/${sellerId}/message`, {
    token: await adminToken(),
    method: "POST",
    body: { message },
  });
}

/**
 * إرسال رسالة إلى كل البائع. The mail half follows the store's config flag, so the result says how
 * many sellers the message would reach and whether it was actually mailed.
 */
export async function adminSendSellerMessageToAll(message: string) {
  return apiFetch<{ recipients: number; mailed: boolean }>("/api/admin/seller-enquiries/message-all", {
    token: await adminToken(),
    method: "POST",
    body: { message },
  });
}

export type AssignSellerPlanResult = {
  invoiceId: number;
  startDate: string;
  endDate: string;
  total: number;
  lines: { code: string; title: string; price: number }[];
};

export async function adminAssignSellerPlan(
  sellerId: number,
  input: { planId: number; startNow: boolean; status: boolean },
) {
  return apiFetch<AssignSellerPlanResult>(`/api/admin/sellers/${sellerId}/plan`, {
    token: await adminToken(),
    method: "POST",
    body: input,
  });
}

export async function adminSellerPlan(sellerId: number) {
  return apiFetch<AdminSellerPlanView>(`/api/admin/sellers/${sellerId}/plan`, {
    token: await adminToken(),
  });
}

export type AdminCommissionInvoiceDetail = {
  id: number;
  createdAt: string;
  totalAmount: number;
  totalCommission: number;
  totalPayAmount: number;
  sellerCouponAmount: number;
  currency: { code: string; symbolLeft: string; symbolRight: string; decimals: number };
  store: { name: string; address: string; telephone: string; email: string; url: string };
  seller: {
    storeName: string;
    address: string;
    city: string;
    country: string;
    zip: string;
    phone: string;
    email: string;
  } | null;
  lines: {
    orderId: number;
    productName: string;
    quantity: number;
    priceTotal: number;
    commissionPercent: number;
    commissionFixed: number;
    totalCommission: number;
  }[];
  totals: { shippingCommission: number; commission: number; coupon: number };
  paymentStatus: string;
};

export async function adminCommissionInvoice(id: number) {
  return apiFetch<AdminCommissionInvoiceDetail>(`/api/admin/commission-invoices/${id}`, {
    token: await adminToken(),
  });
}

export type AdminCategoryCommissionRow = {
  id: number;
  categoryId: number;
  categoryName: string;
  percent: number;
  fixed: number;
  sellerGroup: number;
};

export async function adminCategoryCommissions() {
  return apiFetch<{ items: AdminCategoryCommissionRow[] }>("/api/admin/category-commissions", {
    token: await adminToken(),
  });
}

export async function adminSaveCategoryCommission(body: { categoryId: number; percent: number; fixed: number; sellerGroup: number }) {
  return apiFetch<{ id: number }>("/api/admin/category-commissions", {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export type AdminPlanRow = {
  planId: number;
  name: string;
  status: number;
  productLimit: number;
  validity: number;
  price: number;
};

export async function adminPlans() {
  return apiFetch<{ items: AdminPlanRow[] }>("/api/admin/plans", { token: await adminToken() });
}

export type AdminMigrationRow = {
  name: string;
  state: string;
  startedAt: string;
  finishedAt: string | null;
  steps: number;
};

export async function adminMigrations() {
  return apiFetch<{ rows: AdminMigrationRow[] }>("/api/admin/migrations", { token: await adminToken() });
}

export async function adminBackupTables() {
  return apiFetch<{ tables: { name: string; rows: number }[] }>("/api/admin/backup/tables", {
    token: await adminToken(),
  });
}

/** The backup download URL the browser is sent to; the route streams the dump through. */
export function adminBackupDownloadUrl(tables: string[]): string {
  const query = tables.map((name) => `t=${encodeURIComponent(name)}`).join("&");
  return `/admin/backup/download?${query}`;
}

export type AdminWaclientSettings = {
  status: boolean;
  token: string;
  instance: string;
  countryCode: string;
  delay: string;
  delayMessages: string;
};

export async function adminWaclientSettings() {
  return apiFetch<AdminWaclientSettings>("/api/admin/waclient-settings", { token: await adminToken() });
}

export async function adminSaveWaclientSettings(input: AdminWaclientSettings) {
  return apiFetch<{ saved: boolean }>("/api/admin/waclient-settings", {
    method: "POST",
    token: await adminToken(),
    body: input,
  });
}

export async function adminBulkExport(input: { sellerId: number; languageId: number }) {
  return apiFetch<{ filename: string; csv: string; count: number }>("/api/admin/bulk/export", {
    method: "POST",
    token: await adminToken(),
    body: input,
  });
}

export async function adminBulkImport(input: { sellerId: number; languageId: number; csv: string }) {
  return apiFetch<{ created: number; failed: number; errors: string[] }>("/api/admin/bulk/import", {
    method: "POST",
    token: await adminToken(),
    body: input,
  });
}

export type AdminTotalsReport = {
  kind: "tax" | "shipping";
  from: string;
  to: string;
  rows: { title: string; orders: number; total: number }[];
  orders: number;
  total: number;
};

export async function adminTotalsReport(
  kind: "tax" | "shipping",
  query: { from: string; to: string; unconfirmed?: boolean } = { from: "", to: "" },
) {
  return apiFetch<AdminTotalsReport>("/api/admin/reports/totals", {
    token: await adminToken(),
    query: { kind, from: query.from, to: query.to, unconfirmed: query.unconfirmed ? "1" : undefined },
  });
}

export type AdminRewardReport = {
  from: string;
  to: string;
  rows: { customer: string; email: string; points: number; orders: number }[];
  total: number;
};

export async function adminRewardReport(query: { from: string; to: string } = { from: "", to: "" }) {
  return apiFetch<AdminRewardReport>("/api/admin/reports/reward", {
    token: await adminToken(),
    query: { from: query.from, to: query.to },
  });
}

export type AdminTransactionReport = {
  from: string;
  to: string;
  rows: { customer: string; email: string; description: string; amount: number; dateAdded: string }[];
  total: number;
};

export async function adminTransactionReport(query: { from: string; to: string } = { from: "", to: "" }) {
  return apiFetch<AdminTransactionReport>("/api/admin/reports/transactions", {
    token: await adminToken(),
    query: { from: query.from, to: query.to },
  });
}

export type AdminActivityReport = {
  from: string;
  to: string;
  rows: { customer: string; comment: string; ip: string; dateAdded: string }[];
  total: number;
};

export async function adminActivityReport(query: { from: string; to: string } = { from: "", to: "" }) {
  return apiFetch<AdminActivityReport>("/api/admin/reports/activity", {
    token: await adminToken(),
    query: { from: query.from, to: query.to },
  });
}

export type AdminCouponReport = {
  from: string;
  to: string;
  rows: { name: string; code: string; orders: number; total: number }[];
  total: number;
};

export async function adminCouponReport(query: { from: string; to: string } = { from: "", to: "" }) {
  return apiFetch<AdminCouponReport>("/api/admin/reports/coupon", {
    token: await adminToken(),
    query: { from: query.from, to: query.to },
  });
}

export type AdminSearchReport = {
  from: string;
  to: string;
  rows: { keyword: string; products: number; visits: number }[];
  total: number;
};

export async function adminSearchReport(query: { from: string; to: string } = { from: "", to: "" }) {
  return apiFetch<AdminSearchReport>("/api/admin/reports/search", {
    token: await adminToken(),
    query: { from: query.from, to: query.to },
  });
}

export type AdminMarketingReport = {
  from: string;
  to: string;
  rows: { name: string; code: string; clicks: number; orders: number; total: number }[];
  total: number;
};

export async function adminMarketingReport(query: { from: string; to: string } = { from: "", to: "" }) {
  return apiFetch<AdminMarketingReport>("/api/admin/reports/marketing", {
    token: await adminToken(),
    query: { from: query.from, to: query.to },
  });
}

export type AdminReturnsReport = {
  from: string;
  to: string;
  rows: { returnId: number; orderId: number; dateAdded: string; quantity: number }[];
  total: number;
};

export async function adminReturnsReport(query: { from: string; to: string } = { from: "", to: "" }) {
  return apiFetch<AdminReturnsReport>("/api/admin/reports/returns", {
    token: await adminToken(),
    query: { from: query.from, to: query.to },
  });
}

export type AdminStatisticRow = { code: string; value: number };

export async function adminStatistics() {
  return apiFetch<{ items: AdminStatisticRow[] }>("/api/admin/statistics", { token: await adminToken() });
}

export type AdminOnlineRow = {
  ip: string;
  customer: string;
  url: string;
  referer: string;
  lastClick: string;
};

export async function adminOnline(query: { ip?: string; customer?: string } = {}) {
  return apiFetch<{ items: AdminOnlineRow[] }>("/api/admin/online", { token: await adminToken(), query });
}

export type AdminVendorZoneRow = {
  id: number;
  sellerName: string;
  zoneName: string;
  zoneDescription: string;
  price: number;
};

export async function adminVendorZones() {
  return apiFetch<{ items: AdminVendorZoneRow[] }>("/api/admin/vendor-zones", { token: await adminToken() });
}

export type AdminVendorEmailRow = {
  id: number;
  code: string;
  title: string;
  subject: string;
  note: string;
  type: string;
};

export async function adminVendorEmails() {
  return apiFetch<{ items: AdminVendorEmailRow[] }>("/api/admin/vendor-emails", { token: await adminToken() });
}

export type AdminVendorCustomFieldRow = {
  id: number;
  name: string;
  location: string;
  type: string;
  sortOrder: number;
  customFieldId: number;
};

export async function adminVendorCustomFields() {
  return apiFetch<{ items: AdminVendorCustomFieldRow[]; choices: { id: number; name: string; type: string }[] }>(
    "/api/admin/vendor-custom-fields",
    { token: await adminToken() },
  );
}

export async function adminAddVendorCustomField(body: { customFieldId: number; location: string }) {
  return apiFetch<{ ok: boolean; id: number }>("/api/admin/vendor-custom-fields", {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteVendorCustomField(id: number) {
  return apiFetch<{ ok: boolean }>("/api/admin/vendor-custom-fields/delete", {
    method: "POST",
    token: await adminToken(),
    body: { id },
  });
}

export type AdminSellerContactRow = {
  id: number;
  sellerName: string;
  customerName: string;
  customerEmail: string;
  message: string;
  dateAdded: string;
};

export async function adminSellerContacts(query: { customer?: string; seller?: string; email?: string; dateAdded?: string } = {}) {
  return apiFetch<{ items: AdminSellerContactRow[] }>("/api/admin/seller-contacts", {
    token: await adminToken(),
    query,
  });
}

export async function adminDeleteSellerContact(id: number) {
  return apiFetch<{ ok: boolean }>("/api/admin/seller-contacts/delete", {
    method: "POST",
    token: await adminToken(),
    body: { id },
  });
}

export type AdminSellerAreaRow = { id: number; name: string; sortOrder: number; status: boolean };

export async function adminSellerAreas() {
  return apiFetch<{ items: AdminSellerAreaRow[] }>("/api/admin/seller-areas", { token: await adminToken() });
}

export async function adminSaveSellerArea(body: { id?: number; name: string; sortOrder: number; status: boolean }) {
  return apiFetch<{ ok: boolean; id: number }>("/api/admin/seller-areas", {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeleteSellerArea(id: number) {
  return apiFetch<{ ok: boolean }>("/api/admin/seller-areas/delete", {
    method: "POST",
    token: await adminToken(),
    body: { id },
  });
}

export type AdminPendingPlanInvoiceRow = {
  id: number;
  planName: string;
  sellerName: string;
  subscriptionStatus: string;
  invoiceStatus: string;
  startDate: string;
  createdDate: string;
  invoiceId: number;
};

export async function adminPendingPlanInvoices() {
  return apiFetch<{ items: AdminPendingPlanInvoiceRow[] }>("/api/admin/pending-plan-invoices", {
    token: await adminToken(),
  });
}

export type AdminPlanInvoiceStatusRow = {
  id: number;
  name: string;
  createdAt: string;
  modifiedAt: string;
};

export async function adminPlanInvoiceStatuses() {
  return apiFetch<{ items: AdminPlanInvoiceStatusRow[] }>("/api/admin/plan-invoice-statuses", {
    token: await adminToken(),
  });
}

/** إضافة or تحرير: one status name, new or renamed, per language like the old tabs. */
export async function adminSavePlanInvoiceStatus(body: {
  id?: number;
  name: string;
  languageId?: number;
  names?: { languageId: number; name: string }[];
}) {
  return apiFetch<{ ok: boolean; id: number }>("/api/admin/plan-invoice-statuses", {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export async function adminDeletePlanInvoiceStatus(id: number) {
  return apiFetch<{ ok: boolean }>("/api/admin/plan-invoice-statuses/delete", {
    method: "POST",
    token: await adminToken(),
    body: { id },
  });
}

/** العمولات: create the commission invoices for the selected rows. */
export async function adminGenerateCommissionInvoices(ids: number[]) {
  return apiFetch<{ invoices: { invoiceId: number; sellerId: number; rows: number }[] }>(
    "/api/admin/commissions/invoice",
    { method: "POST", token: await adminToken(), body: { ids } },
  );
}

export async function adminSellers(query: { q?: string; status?: string; subscribed?: string; page?: number } = {}) {
  return apiFetch<{ items: AdminSellerRow[]; total: number }>("/api/admin/sellers", {
    token: await adminToken(),
    query: { q: query.q, status: query.status, subscribed: query.subscribed, page: query.page },
  });
}

export async function adminVendors(query: { q?: string; published?: string; page?: number } = {}) {
  return apiFetch<{ items: AdminVendorRow[]; total: number }>("/api/admin/vendors", {
    token: await adminToken(),
    query: { q: query.q, published: query.published, page: query.page },
  });
}

/** وافق / تعطيل: one status for the whole selection, like the old stores list. */
export async function adminSetVendorsStatus(ids: number[], status: boolean) {
  return apiFetch<{ updated: number }>("/api/admin/vendors/status", {
    method: "POST",
    token: await adminToken(),
    body: { ids, status },
  });
}

export async function adminVendor(storeId: number) {
  return apiFetch<AdminVendorDetail>(`/api/admin/vendors/${storeId}`, {
    token: await adminToken(),
  });
}

export async function adminGenerateCommissionInvoice(
  storeId: number,
  range: { from?: string; to?: string },
): Promise<{ invoiceId: number; lines: number; totalAmount: number; totalCommission: number; totalPayAmount: number }> {
  return apiFetch<{ invoiceId: number; lines: number; totalAmount: number; totalCommission: number; totalPayAmount: number }>(
    `/api/admin/vendors/${storeId}/commission-invoices`,
    { method: "POST", token: await adminToken(), body: range },
  );
}

export type AdminSalesReport = {
  from: string;
  to: string;
  orderCount: number;
  total: number;
  topProducts: { productId: number; name: string; quantity: number; total: number }[];
};

export async function adminSalesReport(
  range: { from?: string; to?: string } = {},
  includeUnconfirmed = false,
) {
  return apiFetch<AdminSalesReport>("/api/admin/reports/sales", {
    token: await adminToken(),
    query: { from: range.from, to: range.to, unconfirmed: includeUnconfirmed ? 1 : undefined },
  });
}

export type AdminProductsReport = {
  topViewed: { productId: number; name: string; viewed: number }[];
  topSold: { productId: number; name: string; quantity: number; total: number }[];
};

export async function adminProductsReport() {
  return apiFetch<AdminProductsReport>("/api/admin/reports/products", { token: await adminToken() });
}

export type AdminCustomersReport = {
  rows: { customerId: number; name: string; email: string; orderCount: number; total: number }[];
};

export async function adminCustomersReport(includeUnconfirmed = false) {
  return apiFetch<AdminCustomersReport>("/api/admin/reports/customers", {
    token: await adminToken(),
    query: { unconfirmed: includeUnconfirmed ? 1 : undefined },
  });
}

export type AdminDownloadRow = {
  id: number;
  name: string;
  nameEn: string;
  filename: string;
  mask: string;
  dateAdded: string;
  vendorStore: string;
  available: boolean;
  sizeBytes: number;
};

export async function adminDownloads() {
  return apiFetch<{ rows: AdminDownloadRow[]; total: number }>("/api/admin/downloads", { token: await adminToken() });
}

export async function adminDeleteDownload(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/downloads/${id}`, { method: "DELETE", token: await adminToken() });
}

/**
 * A download is saved with a file, so it cannot travel as JSON.
 *
 * The form goes to the API as multipart from the server, never from the browser:
 * the admin token stays in this process and the file is streamed once.
 */
export async function adminSaveDownload(form: FormData, id?: number) {
  const token = await adminToken();
  const path = id === undefined ? "/api/admin/downloads" : `/api/admin/downloads/${id}`;
  const response = await fetch(`${apiBase()}${path}`, {
    method: "POST",
    body: form,
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  const body = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string; code?: string };
  if (!response.ok) throw new ApiError(response.status, body.code ?? "save_failed", body.message ?? "تعذّر حفظ الملف.");
  return body;
}

/** The one address a download's bytes have: through the API, after the check. */
export async function adminDownloadBytes(id: number): Promise<Response | null> {
  const token = await adminToken();
  if (!token) return null;
  return fetch(`${apiBase()}/api/admin/downloads/${id}/file`, {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export type AdminLayoutRoute = { id: number; route: string; storeId: number; storeName: string };
export type AdminLayoutModule = { id: number; code: string; name: string; position: string; sortOrder: number };
export type AdminLayout = {
  id: number;
  name: string;
  routes: AdminLayoutRoute[];
  modules: AdminLayoutModule[];
  productCount: number;
};

export async function adminLayouts() {
  return apiFetch<{ rows: AdminLayout[]; stores: { id: number; name: string }[] }>("/api/admin/layouts", {
    token: await adminToken(),
  });
}

export async function adminCreateLayout(name: string) {
  return apiFetch<{ id: number }>("/api/admin/layouts", { method: "POST", body: { name }, token: await adminToken() });
}

export async function adminRenameLayout(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/layouts/${id}`, { method: "POST", body: { name }, token: await adminToken() });
}

export async function adminDeleteLayout(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/layouts/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminAddLayoutRoute(id: number, route: string, storeId: number) {
  return apiFetch<{ id: number }>(`/api/admin/layouts/${id}/routes`, {
    method: "POST",
    body: { route, storeId },
    token: await adminToken(),
  });
}

export async function adminDeleteLayoutRoute(routeId: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/layout-routes/${routeId}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminGroupPermissionRow = {
  code: string;
  type: "payment" | "shipping";
  name: string;
  groups: number[];
  editable: boolean;
};

export async function adminGroupPermissions() {
  return apiFetch<{ groups: { id: number; name: string }[]; rows: AdminGroupPermissionRow[] }>(
    "/api/admin/group-permissions",
    { token: await adminToken() },
  );
}

export async function adminSetGroupPermission(code: string, groupIds: number[]) {
  return apiFetch<{ ok: boolean }>("/api/admin/group-permissions", {
    method: "POST",
    body: { code, groupIds },
    token: await adminToken(),
  });
}

export type AdminVoucher = {
  id: number;
  code: string;
  fromName: string;
  fromEmail: string;
  toName: string;
  toEmail: string;
  amount: number;
  spent: number;
  status: boolean;
  dateAdded: string;
  orderId: number;
  themeId: number;
  themeName: string;
};

export async function adminVouchers() {
  return apiFetch<{ rows: AdminVoucher[]; themes: { id: number; name: string }[] }>("/api/admin/vouchers", {
    token: await adminToken(),
  });
}

export async function adminCreateVoucher(body: {
  fromName: string;
  fromEmail: string;
  toName: string;
  toEmail: string;
  amount: number;
  themeId: number;
  message: string;
}) {
  return apiFetch<{ id: number; code: string }>("/api/admin/vouchers", { method: "POST", body, token: await adminToken() });
}

export async function adminSetVoucherStatus(id: number, status: boolean) {
  return apiFetch<{ ok: boolean }>(`/api/admin/vouchers/${id}`, { method: "POST", body: { status }, token: await adminToken() });
}

export async function adminDeleteVoucher(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/vouchers/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminApiUser = {
  id: number;
  username: string;
  key: string;
  status: boolean;
  dateAdded: string;
  dateModified: string;
  ips: { id: number; ip: string }[];
  sessions: number;
};

export async function adminApiUsers() {
  return apiFetch<{ rows: AdminApiUser[] }>("/api/admin/api-users", { token: await adminToken() });
}

export async function adminCreateApiUser(username: string, ip: string) {
  return apiFetch<{ id: number; key: string }>("/api/admin/api-users", {
    method: "POST",
    body: { username, ip },
    token: await adminToken(),
  });
}

export async function adminSetApiUserStatus(id: number, status: boolean) {
  return apiFetch<{ ok: boolean }>(`/api/admin/api-users/${id}`, { method: "POST", body: { status }, token: await adminToken() });
}

export async function adminRegenerateApiKey(id: number) {
  return apiFetch<{ key: string }>(`/api/admin/api-users/${id}/key`, { method: "POST", token: await adminToken() });
}

export async function adminAddApiIp(id: number, ip: string) {
  return apiFetch<{ id: number }>(`/api/admin/api-users/${id}/ips`, { method: "POST", body: { ip }, token: await adminToken() });
}

export async function adminDeleteApiIp(ipId: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/api-ips/${ipId}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminDeleteApiUser(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/api-users/${id}/delete`, { method: "POST", token: await adminToken() });
}

/** The store's outgoing mail setup. The password is reported as set, never returned. */
export type AdminMailSettings = {
  engine: "mail" | "smtp";
  host: string;
  username: string;
  port: string;
  timeout: string;
  encryption: "" | "ssl" | "tls";
  from: string;
  storeName: string;
  alert: boolean;
  alertEmail: string;
  passwordSet: boolean;
  keys: string[];
  configured: boolean;
};

export async function adminMailSettings() {
  return apiFetch<AdminMailSettings>("/api/admin/mail/settings", { token: await adminToken() });
}

export async function adminSaveMailSettings(input: Omit<AdminMailSettings, "passwordSet" | "keys" | "configured"> & { password?: string }) {
  return apiFetch<AdminMailSettings>("/api/admin/mail/settings", {
    method: "POST",
    body: input,
    token: await adminToken(),
  });
}

export async function adminTestMail(to: string) {
  return apiFetch<{ sent: boolean; reason?: string }>("/api/admin/mail/test", {
    method: "POST",
    body: { to },
    token: await adminToken(),
  });
}

export type AdminLookupRow = {
  id: number;
  name: string;
  names: { languageId: number; languageCode: string; name: string }[];
  usedBy: number;
};

/** The two return look-up lists the old admin keeps under localisation. */
export async function adminReturnReasons() {
  return apiFetch<{ rows: AdminLookupRow[] }>("/api/admin/return-reasons", { token: await adminToken() });
}

export async function adminCreateReturnReason(name: string) {
  return apiFetch<{ id: number }>("/api/admin/return-reasons", { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminRenameReturnReason(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/return-reasons/${id}`, { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminDeleteReturnReason(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/return-reasons/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminReturnActions() {
  return apiFetch<{ rows: AdminLookupRow[] }>("/api/admin/return-actions", { token: await adminToken() });
}

export async function adminCreateReturnAction(name: string) {
  return apiFetch<{ id: number }>("/api/admin/return-actions", { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminRenameReturnAction(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/return-actions/${id}`, { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminDeleteReturnAction(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/return-actions/${id}/delete`, { method: "POST", token: await adminToken() });
}

export async function adminCreateReturnStatus(name: string) {
  return apiFetch<{ id: number }>("/api/admin/return-statuses", { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminRenameReturnStatus(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/return-statuses/${id}`, { method: "POST", token: await adminToken(), body: { name } });
}

export async function adminDeleteReturnStatus(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/return-statuses/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminCountry = {
  id: number;
  name: string;
  isoCode2: string;
  isoCode3: string;
  addressFormat: string;
  postcodeRequired: boolean;
  status: boolean;
  zoneCount: number;
};

export type CountryInput = Omit<AdminCountry, "id" | "zoneCount">;

export async function adminCountries() {
  return apiFetch<{ rows: AdminCountry[] }>("/api/admin/countries", { token: await adminToken() });
}

export async function adminCreateCountry(input: CountryInput) {
  return apiFetch<{ id: number }>("/api/admin/countries", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateCountry(id: number, input: CountryInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/countries/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteCountry(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/countries/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminCurrency = {
  id: number;
  title: string;
  code: string;
  symbolLeft: string;
  symbolRight: string;
  decimalPlace: string;
  value: number;
  status: boolean;
  dateModified: string;
  orderCount: number;
};

export type CurrencyInput = Omit<AdminCurrency, "id" | "dateModified" | "orderCount">;

export async function adminCurrencies() {
  return apiFetch<{ rows: AdminCurrency[] }>("/api/admin/currencies", { token: await adminToken() });
}

export async function adminCreateCurrency(input: CurrencyInput) {
  return apiFetch<{ id: number }>("/api/admin/currencies", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateCurrency(id: number, input: CurrencyInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/currencies/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteCurrency(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/currencies/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminZone = {
  id: number;
  name: string;
  code: string;
  status: boolean;
  countryId: number;
  countryName: string;
  addressCount: number;
};

export type ZoneInput = { name: string; code: string; countryId: number; status: boolean };

export async function adminZones() {
  return apiFetch<{ rows: AdminZone[] }>("/api/admin/zones", { token: await adminToken() });
}

export async function adminCreateZone(input: ZoneInput) {
  return apiFetch<{ id: number }>("/api/admin/zones", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateZone(id: number, input: ZoneInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/zones/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteZone(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/zones/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminGeoZone = {
  id: number;
  name: string;
  description: string;
  members: { countryId: number; zoneId: number; label: string }[];
  taxRateCount: number;
};

export type GeoZoneInput = { name: string; description: string; members: { countryId: number; zoneId: number }[] };

export async function adminGeoZones() {
  return apiFetch<{ rows: AdminGeoZone[] }>("/api/admin/geo-zones", { token: await adminToken() });
}

export async function adminCreateGeoZone(input: GeoZoneInput) {
  return apiFetch<{ id: number }>("/api/admin/geo-zones", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateGeoZone(id: number, input: GeoZoneInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/geo-zones/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteGeoZone(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/geo-zones/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminLanguage = {
  id: number;
  name: string;
  code: string;
  locale: string;
  image: string;
  directory: string;
  sortOrder: number;
  status: boolean;
  isStore: boolean;
  productCount: number;
};

export type LanguageInput = Omit<AdminLanguage, "id" | "isStore" | "productCount">;

export async function adminLanguages() {
  return apiFetch<{ rows: AdminLanguage[] }>("/api/admin/languages", { token: await adminToken() });
}

export async function adminCreateLanguage(input: LanguageInput) {
  return apiFetch<{ id: number }>("/api/admin/languages", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateLanguage(id: number, input: LanguageInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/languages/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteLanguage(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/languages/${id}/delete`, { method: "POST", token: await adminToken() });
}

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

export async function adminLocations() {
  return apiFetch<{ rows: AdminLocation[] }>("/api/admin/locations", { token: await adminToken() });
}

export async function adminCreateLocation(input: LocationInput) {
  return apiFetch<{ id: number }>("/api/admin/locations", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateLocation(id: number, input: LocationInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/locations/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteLocation(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/locations/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminVoucherTheme = { id: number; name: string; image: string };

export type VoucherThemeInput = { name: string; image: string };

export async function adminVoucherThemes() {
  return apiFetch<{ rows: AdminVoucherTheme[] }>("/api/admin/voucher-themes", { token: await adminToken() });
}

export async function adminCreateVoucherTheme(input: VoucherThemeInput) {
  return apiFetch<{ id: number }>("/api/admin/voucher-themes", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateVoucherTheme(id: number, input: VoucherThemeInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/voucher-themes/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteVoucherTheme(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/voucher-themes/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminMarketing = {
  id: number;
  name: string;
  description: string;
  code: string;
  clicks: number;
  orderCount: number;
  dateAdded: string;
};

export type MarketingInput = { name: string; description: string; code: string };

export async function adminMarketing() {
  return apiFetch<{ rows: AdminMarketing[] }>("/api/admin/marketing", { token: await adminToken() });
}

export async function adminCreateMarketing(input: MarketingInput) {
  return apiFetch<{ id: number }>("/api/admin/marketing", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateMarketing(id: number, input: MarketingInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/marketing/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteMarketing(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/marketing/${id}/delete`, { method: "POST", token: await adminToken() });
}

export type AdminCustomField = {
  id: number;
  name: string;
  location: string;
  type: string;
  validation: string;
  sortOrder: number;
  status: boolean;
  values: string[];
  requiredFor: { customerGroupId: number; required: boolean }[];
  usedBy: number;
};

export type CustomFieldInput = {
  name: string;
  location: string;
  type: string;
  validation: string;
  sortOrder: number;
  status: boolean;
  values: string[];
  requiredFor: { customerGroupId: number; required: boolean }[];
};

export async function adminCustomFields() {
  return apiFetch<{ rows: AdminCustomField[] }>("/api/admin/custom-fields", { token: await adminToken() });
}

export async function adminCreateCustomField(input: CustomFieldInput) {
  return apiFetch<{ id: number }>("/api/admin/custom-fields", { method: "POST", token: await adminToken(), body: input });
}

export async function adminUpdateCustomField(id: number, input: CustomFieldInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/custom-fields/${id}`, { method: "POST", token: await adminToken(), body: input });
}

export async function adminDeleteCustomField(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/custom-fields/${id}/delete`, { method: "POST", token: await adminToken() });
}

/** Recurring payment profiles, as the dashboard lists and edits them. */
export type AdminRecurringRow = {
  id: number;
  name: string;
  sortOrder: number;
  price: number;
  frequency: string;
  duration: number;
  cycle: number;
  status: boolean;
};

export async function adminRecurring() {
  return apiFetch<{ rows: AdminRecurringRow[] }>("/api/admin/recurring", { token: await adminToken() });
}

export async function adminCreateRecurring(body: { name: string; sortOrder?: number }) {
  return apiFetch<{ id: number }>("/api/admin/recurring", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateRecurring(id: number, body: { name?: string; sortOrder?: number; status?: boolean }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/recurring/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteRecurring(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/recurring/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

/** The orders sold on a recurring profile. */
export type AdminOrderRecurringRow = {
  id: number;
  orderId: number;
  reference: string;
  customer: string;
  statusName: string;
  dateStart: string;
};

export async function adminOrderRecurring() {
  return apiFetch<{ rows: AdminOrderRecurringRow[] }>("/api/admin/order-recurring", { token: await adminToken() });
}

/** The store's translation overrides, for the language editor. */
export type AdminTranslationRow = {
  id: number;
  storeId: number;
  storeName: string;
  languageId: number;
  languageName: string;
  route: string;
  key: string;
  value: string;
};

export async function adminTranslations() {
  return apiFetch<{
    rows: AdminTranslationRow[];
    stores: { id: number; name: string }[];
    languages: { id: number; name: string }[];
  }>("/api/admin/translations", { token: await adminToken() });
}

export async function adminCreateTranslation(body: {
  storeId: number;
  languageId: number;
  route: string;
  key: string;
  value: string;
}) {
  return apiFetch<{ id: number }>("/api/admin/translations", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateTranslation(id: number, value: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/translations/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { value },
  });
}

export async function adminDeleteTranslation(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/translations/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

/** The error report the old admin prints on its own screen. */
export type AdminErrorLogLine = { at: string; text: string };

export async function adminErrorLog() {
  return apiFetch<{ lines: AdminErrorLogLine[]; path: string; missing: boolean }>("/api/admin/error-log", {
    token: await adminToken(),
  });
}

/** Installed modifications, for ادارة التعديلات. */
export type AdminModificationRow = {
  id: number;
  name: string;
  author: string;
  version: string;
  status: boolean;
  dateAdded: string;
};

export async function adminModifications() {
  return apiFetch<{ rows: AdminModificationRow[] }>("/api/admin/modifications", { token: await adminToken() });
}

export async function adminSetModificationStatus(id: number, status: boolean) {
  return apiFetch<{ ok: boolean }>(`/api/admin/modifications/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { status },
  });
}

export async function adminDeleteModification(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/modifications/${id}/delete`, {
    method: "POST",
    token: await adminToken(),
  });
}

/** Event hooks, for الاحداث. */
export type AdminEventRow = { id: number; code: string; status: boolean; sortOrder: number };

export async function adminEvents() {
  return apiFetch<{ rows: AdminEventRow[] }>("/api/admin/events", { token: await adminToken() });
}

export async function adminCreateEvent(body: { code: string; sortOrder?: number }) {
  return apiFetch<{ id: number }>("/api/admin/events", { method: "POST", token: await adminToken(), body });
}

export async function adminUpdateEvent(id: number, body: { code?: string; status?: boolean; sortOrder?: number }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/events/${id}`, { method: "POST", token: await adminToken(), body });
}

export async function adminDeleteEvent(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/events/${id}/delete`, { method: "POST", token: await adminToken() });
}

/** Carts left behind, for السلات المتروكة. */
export type AdminCartHistoryRow = {
  customerId: number;
  customer: string;
  email: string;
  phone: string;
  products: string;
  quantity: number;
};

export async function adminCartHistory() {
  return apiFetch<{ rows: AdminCartHistoryRow[] }>("/api/admin/cart-history", { token: await adminToken() });
}

/** WhatsApp messages the store sent, for الرسائل المرسلة. */
export type AdminWaclientHistoryRow = {
  id: number;
  phone: string;
  message: string;
  sendState: string;
  state: string;
  dateAdded: string;
};

export async function adminWaclientHistory() {
  return apiFetch<{ rows: AdminWaclientHistoryRow[] }>("/api/admin/waclient-history", { token: await adminToken() });
}

/** Seller products, for منتجات البائع. */
export type AdminSellerProductRow = {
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

export async function adminSellerProducts() {
  return apiFetch<{ rows: AdminSellerProductRow[] }>("/api/admin/seller-products", { token: await adminToken() });
}

/**
 * رسائل البائع: one row per seller, the seller's latest message and its date, as the old list shows
 * them. Only sellers with a live store (store_status = 1) appear.
 */
export type AdminSellerEnquiryRow = {
  sellerId: number;
  seller: string;
  store: string;
  email: string;
  message: string;
  dateAdded: string;
};

export async function adminSellerEnquiries() {
  return apiFetch<{ rows: AdminSellerEnquiryRow[] }>("/api/admin/seller-enquiries", { token: await adminToken() });
}

/** حذف: who the confirm screen is about. */
/**
 * إضافة: create a customer. The old form's fields, and the old validation, which the API repeats.
 */
export type NewCustomerInput = {
  customerGroupId: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  password: string;
  confirm: string;
  newsletter?: boolean;
  status?: boolean;
  safe?: boolean;
  address?: {
    firstname: string;
    lastname: string;
    company?: string;
    address_1: string;
    address_2?: string;
    city: string;
    postcode?: string;
    country_id?: number;
    zone_id?: number;
    default?: boolean;
  } | null;
};

export async function adminCreateCustomer(input: NewCustomerInput) {
  return apiFetch<{ customerId: number; addressId: number | null }>("/api/admin/customers", {
    token: await adminToken(),
    method: "POST",
    body: input,
  });
}

export type AdminSellerDeleteInfo = { sellerId: number; seller: string; store: string; products: number };

export async function adminSellerDeleteInfo(sellerId: number) {
  return apiFetch<AdminSellerDeleteInfo>(`/api/admin/sellers/${sellerId}/delete`, { token: await adminToken() });
}

/**
 * حذف: the old cascade. `confirm` is the explicit step; the API refuses the call without it, and
 * `deleteProducts` is the old «حذف المنتجات» box.
 */
export async function adminDeleteSeller(sellerId: number, input: { deleteProducts: boolean; confirm: boolean }) {
  return apiFetch<{
    sellerId: number;
    productsDeleted: number;
    deleted: { table: string; rows: number }[];
    indirect: { label: string; rows: number }[];
  }>(`/api/admin/sellers/${sellerId}/delete`, {
    token: await adminToken(),
    method: "POST",
    body: input,
  });
}

export type AdminSellerEnquiryMessage = {
  id: number;
  from: "store" | "seller";
  message: string;
  dateAdded: string;
};

/** One seller's whole thread, the page the old list's eye opens. */
export type AdminSellerEnquiryThread = {
  sellerId: number;
  seller: string;
  store: string;
  email: string;
  messages: AdminSellerEnquiryMessage[];
};

export async function adminSellerEnquiryThread(sellerId: number) {
  return apiFetch<AdminSellerEnquiryThread>(`/api/admin/seller-enquiries/${sellerId}`, { token: await adminToken() });
}

/** Seller order shares, for طلبات المبيعات. */
export type AdminSellerOrderRow = {
  id: number;
  orderId: number;
  customer: string;
  store: string;
  orderStatus: string;
  adminStatus: string;
  commission: number;
  shipping: number;
  products: string;
  total: number;
  dateAdded: string;
  dateModified: string;
};

export async function adminSellerOrders() {
  return apiFetch<{ rows: AdminSellerOrderRow[] }>("/api/admin/seller-orders", { token: await adminToken() });
}

/** Reviews of seller stores, for تقييمات البائع. */
export type AdminSellerReviewRow = {
  id: number;
  customer: string;
  store: string;
  title: string;
  rating: number;
  status: boolean;
  dateAdded: string;
};

export async function adminSellerReviews() {
  return apiFetch<{ rows: AdminSellerReviewRow[] }>("/api/admin/seller-reviews", { token: await adminToken() });
}

/** Seller plan subscriptions, for اشتراكات البائع. */
export type AdminSellerSubscriptionRow = { id: number; seller: string; state: string; activePlans: number };

export async function adminSellerSubscriptions() {
  return apiFetch<{ rows: AdminSellerSubscriptionRow[] }>("/api/admin/seller-subscriptions", { token: await adminToken() });
}

/** Installed extensions by type, for الاضافات. */
export type AdminExtensionGroup = { type: string; label: string; items: { code: string; enabled: boolean }[] };

export async function adminExtensions() {
  return apiFetch<{ groups: AdminExtensionGroup[] }>("/api/admin/extensions", { token: await adminToken() });
}

/** The customer editor's save, including the seller block. */
export async function adminUpdateCustomerDetails(
  id: number,
  body: {
    firstname: string;
    lastname: string;
    email: string;
    telephone: string;
    status: boolean;
    customerGroupId: number;
    isSeller: boolean;
    storeName: string;
    commission?: number;
  },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/customers/${id}/details`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}

export type AdminBlogRow = {
  id: number;
  title: string;
  slug: string;
  image: string;
  status: boolean;
  comments: boolean;
  sortOrder: number;
  views: number;
  dateCreated: string | null;
  categories: { id: number; name: string }[];
};

export type AdminBlogDetail = AdminBlogRow & {
  names: { languageId: number; name: string }[];
  bodies: { languageId: number; description: string }[];
  metas: { languageId: number; metaTitle: string; metaKeywords: string; metaDescription: string; keyword: string; tags: string }[];
};

export type AdminBlogInput = {
  image: string;
  status: boolean;
  comments: boolean;
  sortOrder: number;
  names: { languageId: number; name: string }[];
  bodies: { languageId: number; description: string }[];
  metas: { languageId: number; metaTitle: string; metaKeywords: string; metaDescription: string; keyword: string; tags: string }[];
  categoryIds: number[];
};

/** المدونة في لوحة الأدمن: the post list and its categories, as the old admin shows them. */
export async function adminBlogRows(): Promise<{ rows: AdminBlogRow[]; categories: { id: number; name: string }[] }> {
  return apiFetch<{ rows: AdminBlogRow[]; categories: { id: number; name: string }[] }>("/api/admin/blog", {
    token: await adminToken(),
  });
}

export async function adminBlogPost(id: number) {
  return apiFetch<{ post: AdminBlogDetail; categories: { id: number; name: string }[] }>(`/api/admin/blog/${id}`, {
    token: await adminToken(),
  });
}

export async function adminBlogCreate(body: AdminBlogInput) {
  return apiFetch<{ ok: boolean; id: number }>("/api/admin/blog", { method: "POST", body, token: await adminToken() });
}

export async function adminBlogUpdate(id: number, body: AdminBlogInput) {
  return apiFetch<{ ok: boolean }>(`/api/admin/blog/${id}`, { method: "POST", body, token: await adminToken() });
}

export async function adminBlogDelete(id: number) {
  return apiFetch<{ ok: boolean }>(`/api/admin/blog/${id}`, { method: "DELETE", token: await adminToken() });
}

export type OrderStatusColours = {
  enabled: boolean;
  display: string[];
  colours: Record<string, { background: string; font: string }>;
};

/** The old order-status colours, per status id, exactly as the store keeps them. */
export async function getOrderStatusColours(): Promise<OrderStatusColours> {
  return apiFetch<OrderStatusColours>("/api/admin/order-status-colours", { token: await adminToken() });
}
