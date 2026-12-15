import { ApiError, apiBase, apiFetch } from "./client";

/** What the API returns for a seller; ids and paths, never prices we compute. */
export type VendorStore = {
  id: number;
  name: string;
  logo: string | null;
  banner: string | null;
  email: string;
  phone: string;
  city: string;
  country: number;
  /** The zone picked at registration, resolved to its name. */
  state: string;
  area: string;
  /** What the admin pays the seller with, filled at registration. */
  bankDetails: string;
  tin: string;
  paypal: string;
  /** PurpleTree's store switch: off means the shop is not published yet. */
  status: boolean;
  removed: boolean;
  commission: number | null;
  createdAt: string;
};

export type VendorProfile = {
  sellerId: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  status: boolean;
  store: VendorStore | null;
};

export type VendorSession = { token: string; seller: VendorProfile };

export async function vendorLoginRequest(email: string, password: string): Promise<VendorSession> {
  return apiFetch<VendorSession>("/api/seller/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export async function vendorMeRequest(token: string): Promise<VendorProfile> {
  return apiFetch<VendorProfile>("/api/seller/me", { token });
}

export type SellerProductRow = {
  productId: number;
  name: string;
  model: string | null;
  price: number;
  quantity: number;
  enabled: boolean;
  approved: boolean;
  featured: boolean;
  categoryFeatured: boolean;
  image: string | null;
};

export async function sellerProductsRequest(
  token: string,
  params: { q?: string; page?: number; perPage?: number },
): Promise<{ items: SellerProductRow[]; total: number }> {
  return apiFetch<{ items: SellerProductRow[]; total: number }>("/api/seller/products", {
    token,
    query: { ...params },
  });
}

export type SellerOrderRow = {
  vendorOrderId: number;
  orderId: number;
  customer: string;
  statusName: string;
  adminStatus: string;
  seen: boolean;
  commission: number;
  total: number;
  shipping: number;
  createdAt: string;
  updatedAt: string;
};

export async function sellerOrdersRequest(
  token: string,
  params: { page?: number; perPage?: number; status?: number; adminStatus?: number; from?: string; to?: string },
): Promise<{
  items: SellerOrderRow[];
  total: number;
  totals: { sale: number; commission: number; pay: number };
  statuses: { id: number; name: string }[];
}> {
  return apiFetch<{
    items: SellerOrderRow[];
    total: number;
    totals: { sale: number; commission: number; pay: number };
    statuses: { id: number; name: string }[];
  }>("/api/seller/orders", { token, query: { ...params } });
}

export type SellerPaymentRow = {
  id: number;
  transactionId: string;
  amount: number;
  paymentMode: string;
  status: string;
  createdAt: string;
};

export async function sellerPaymentsRequest(
  token: string,
  params: { from?: string; to?: string; page?: number },
): Promise<{ items: SellerPaymentRow[]; total: number; from: string; to: string }> {
  return apiFetch<{ items: SellerPaymentRow[]; total: number; from: string; to: string }>(
    "/api/seller/payments",
    { token, query: { ...params } },
  );
}

export type SellerRegistration = {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
  confirm: string;
  telephone: string;
  storeName: string;
  storePhone: string;
  storeAddress: string;
  storeCity: string;
  storeCountry: number;
  storeState: number;
  storeZipcode: string;
  bankDetails: string;
  storeTin?: string;
  sellerPaypal?: string;
  storeLogo?: string;
  storeBanner?: string;
};

export async function sellerRegisterRequest(payload: SellerRegistration): Promise<{
  sellerId: number;
  storeId: number;
  pending: boolean;
}> {
  return apiFetch<{ sellerId: number; storeId: number; pending: boolean }>("/api/seller/register", {
    method: "POST",
    body: payload,
  });
}

export async function registrationOptionsRequest(country?: number): Promise<{
  countries: { id: number; name: string }[];
  zones: { id: number; name: string }[];
}> {
  return apiFetch<{ countries: { id: number; name: string }[]; zones: { id: number; name: string }[] }>(
    "/api/seller/register/options",
    { query: { country } },
  );
}

export type SellerCommissionRow = {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productPrice: number;
  commission: number;
  percent: number;
  fixed: number;
  status: string;
  createdAt: string;
};

export async function sellerCommissionsRequest(
  token: string,
  params: { page?: number; from?: string; to?: string },
): Promise<{ items: SellerCommissionRow[]; total: number; totalCommission: number }> {
  return apiFetch<{ items: SellerCommissionRow[]; total: number; totalCommission: number }>(
    "/api/seller/commissions",
    { token, query: { ...params } },
  );
}

export async function sellerCreateProductRequest(
  token: string,
  payload: {
    name: string;
    description: string;
    model: string;
    sku: string;
    price: number;
    quantity: number;
    metaTitle?: string;
    metaDescription?: string;
    metaKeyword?: string;
    rewardPoints?: number;
  },
): Promise<{ productId: number }> {
  return apiFetch<{ productId: number }>("/api/seller/products", {
    method: "POST",
    token,
    body: { ...payload, categoryIds: [] },
  });
}

/** The seller's summary: four totals and the last five rows of each list. */
export type SellerSummary = {
  totalSales: number;
  paymentsReceived: number;
  pendingPayments: number;
  totalCommission: number;
  latestOrders: {
    orderId: number;
    customer: string;
    statusName: string;
    adminStatusName: string;
    commission: number;
    total: number;
    dateAdded: string;
    dateModified: string;
  }[];
  latestCommissions: {
    orderId: number;
    productName: string;
    productPrice: number;
    commission: number;
    createdAt: string;
  }[];
  latestSettlements: {
    transactionId: string;
    amount: number;
    paymentMode: string;
    status: string;
    createdAt: string;
  }[];
};

export async function sellerSummaryRequest(token: string): Promise<SellerSummary> {
  return apiFetch<SellerSummary>("/api/seller/summary", { token });
}

export type SellerReviewRow = {
  id: number;
  customer: string;
  title: string;
  description: string;
  rating: number;
  status: boolean;
  createdAt: string;
};

export type SellerEnquiryRow = {
  id: number;
  name: string;
  email: string;
  message: string;
  fromCustomer: boolean;
  createdAt: string;
};

export type SellerShippingRow = {
  id: number;
  country: string;
  zipFrom: string;
  zipTo: string;
  weightFrom: number;
  weightTo: number;
  price: number;
  maxDays: number;
};

export async function sellerReviewsRequest(token: string) {
  return apiFetch<{ items: SellerReviewRow[] }>("/api/seller/reviews", { token });
}

export type SellerCouponRow = {
  couponId: number;
  name: string;
  code: string;
  discount: number;
  dateStart: string;
  dateEnd: string;
  status: boolean;
};

export type SellerCouponInput = {
  name: string;
  code: string;
  type: "F" | "P";
  discount: number;
  total: number;
  logged: boolean;
  shipping: boolean;
  dateStart?: string;
  dateEnd?: string;
  usesTotal: number;
  usesCustomer: number;
  status: boolean;
  productIds: number[];
  categoryIds: number[];
};

export async function sellerCouponsRequest(token: string) {
  return apiFetch<{ items: SellerCouponRow[] }>("/api/seller/coupons", { token });
}

export async function sellerCouponOptionsRequest(token: string) {
  return apiFetch<{ products: { id: number; name: string }[]; categories: { id: number; name: string }[] }>(
    "/api/seller/coupons/options",
    { token },
  );
}

export async function sellerCreateCouponRequest(token: string, input: SellerCouponInput) {
  return apiFetch<{ couponId: number }>("/api/seller/coupons", { method: "POST", token, body: input });
}

export async function sellerDeleteCouponRequest(token: string, couponId: number) {
  return apiFetch<{ ok: boolean }>(`/api/seller/coupons/${couponId}`, { method: "DELETE", token });
}

export type SellerReturnRow = {
  returnId: number;
  orderId: number;
  customer: string;
  product: string;
  model: string;
  statusId: number;
  statusName: string;
  dateAdded: string;
  dateModified: string;
};

export async function sellerReturnsRequest(
  token: string,
  params: { returnId?: string; orderId?: string; product?: string; statusId?: string; dateAdded?: string; dateModified?: string } = {},
) {
  return apiFetch<{ items: SellerReturnRow[]; statuses: { id: number; name: string }[] }>("/api/seller/returns", {
    token,
    query: { ...params },
  });
}

export async function sellerBulkExportRequest(token: string) {
  return apiFetch<{ rows: { name: string; model: string; sku: string; price: number; quantity: number; status: boolean }[] }>(
    "/api/seller/bulk/export",
    { token },
  );
}

export async function sellerBulkImportRequest(
  token: string,
  body: {
    rows: { name: string; model: string; sku?: string; price: number; quantity: number; description?: string }[];
    matchBy: "model" | "sku";
    skipExisting: boolean;
  },
) {
  return apiFetch<{ created: number; skipped: number; failed: { row: number; reason: string }[] }>(
    "/api/seller/bulk/import",
    { method: "POST", token, body },
  );
}

export async function sellerRemoveStoreRequest(token: string) {
  return apiFetch<{ ok: boolean }>("/api/seller/store/remove", { method: "POST", token });
}

export async function sellerEnquiriesRequest(token: string) {
  return apiFetch<{ items: SellerEnquiryRow[] }>("/api/seller/enquiries", { token });
}

export async function sellerShippingRequest(token: string) {
  return apiFetch<{ items: SellerShippingRow[] }>("/api/seller/shipping", { token });
}

export type SellerBlogRow = {
  id: number;
  title: string;
  author: string;
  sortOrder: number;
  status: boolean;
  comments: number;
  createdAt: string;
};
export type SellerBlogCommentRow = { id: number; post: string; name: string; email: string; text: string; status: boolean; createdAt: string };
export type SellerPlanRow = {
  planId: number;
  name: string;
  products: number;
  featured: number;
  joiningFee: number;
  price: number;
  validity: number;
  status: boolean;
  isCurrent: boolean;
  endsOn: string | null;
  subscribed: boolean;
};
export type SellerPlanInvoiceRow = { invoiceId: number; plan: string; paymentMode: string; status: string; total: number; createdAt: string };

export async function sellerBlogRequest(token: string) {
  return apiFetch<{ items: SellerBlogRow[] }>("/api/seller/blog", { token });
}
export async function sellerBlogCommentsRequest(token: string) {
  return apiFetch<{ items: SellerBlogCommentRow[] }>("/api/seller/blog-comments", { token });
}
/** إدارة التنزيلات: add a file to the shop, the old downloads/add (multipart). */
export async function sellerCreateDownloadRequest(token: string, form: FormData) {
  const response = await fetch(`${apiBase()}/api/seller/downloads`, {
    method: "POST",
    body: form,
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  const body = (await response.json().catch(() => ({}))) as { downloadId?: number; message?: string; code?: string };
  if (!response.ok) throw new ApiError(response.status, body.code ?? "save_failed", body.message ?? "تعذّر حفظ الملف.");
  return body as { downloadId: number };
}

/** إدارة التنزيلات: remove one of the shop's files. */
export type SellerDownloadDetail = { id: number; nameAr: string; nameEn: string; mask: string; filename: string };

export async function sellerDownloadRequest(token: string, downloadId: number) {
  return apiFetch<SellerDownloadDetail>(`/api/seller/downloads/${downloadId}`, { token });
}

export async function sellerUpdateDownloadRequest(token: string, downloadId: number, form: FormData) {
  const response = await fetch(`${apiBase()}/api/seller/downloads/${downloadId}`, {
    method: "POST",
    body: form,
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  const body = (await response.json().catch(() => ({}))) as { updated?: boolean; message?: string; code?: string };
  if (!response.ok) throw new ApiError(response.status, body.code ?? "save_failed", body.message ?? "تعذّر حفظ الملف.");
  return body as { updated: boolean };
}

export async function sellerDeleteDownloadRequest(token: string, downloadId: number) {
  return apiFetch<{ deleted: boolean }>(`/api/seller/downloads/${downloadId}/delete`, { token, method: "POST" });
}

export async function sellerPlansRequest(token: string) {
  return apiFetch<{ items: SellerPlanRow[] }>("/api/seller/plans", { token });
}
export async function sellerPlanInvoicesRequest(token: string) {
  return apiFetch<{ items: SellerPlanInvoiceRow[] }>("/api/seller/plan-invoices", { token });
}

export type SellerNamedRow = { id: number; name: string; extra?: string; dateAdded?: string };
export type SellerAttributeRow = {
  id: number;
  name: string;
  group: string;
  groupId?: number;
  sortOrder: number;
  names?: { languageId: number; name: string }[];
};

export type SellerLanguageRow = { language_id: number; name: string; code: string };
export type SellerNameInput = { languageId: number; name: string };

export async function sellerAttributesRequest(token: string) {
  return apiFetch<{ items: SellerAttributeRow[]; groups: SellerNamedRow[]; languages: SellerLanguageRow[] }>(
    "/api/seller/attributes",
    { token },
  );
}
/** صفات المنتج: the seller's own attribute, created or edited the way the old form does it. */
export async function sellerCreateAttributeRequest(
  token: string,
  input: { groupId: number; sortOrder: number; names: SellerNameInput[] },
) {
  return apiFetch<{ attributeId: number }>("/api/seller/attributes", { method: "POST", token, body: input });
}
export async function sellerUpdateAttributeRequest(
  token: string,
  attributeId: number,
  input: { groupId: number; sortOrder: number; names: SellerNameInput[] },
) {
  return apiFetch<{ ok: boolean }>(`/api/seller/attributes/${attributeId}`, { method: "POST", token, body: input });
}
export async function sellerDeleteAttributeRequest(token: string, attributeId: number) {
  return apiFetch<{ ok: boolean }>(`/api/seller/attributes/${attributeId}`, { method: "DELETE", token });
}
export async function sellerCreateAttributeGroupRequest(
  token: string,
  input: { sortOrder: number; names: SellerNameInput[] },
) {
  return apiFetch<{ attributeGroupId: number }>("/api/seller/attribute-groups", { method: "POST", token, body: input });
}
export async function sellerUpdateAttributeGroupRequest(
  token: string,
  groupId: number,
  input: { sortOrder: number; names: SellerNameInput[] },
) {
  return apiFetch<{ ok: boolean }>(`/api/seller/attribute-groups/${groupId}`, { method: "POST", token, body: input });
}
export async function sellerDeleteAttributeGroupRequest(token: string, groupId: number) {
  return apiFetch<{ ok: boolean }>(`/api/seller/attribute-groups/${groupId}`, { method: "DELETE", token });
}
/** تبويب الخصائص: replace this product's attribute values. */
export async function sellerSaveProductAttributes(
  token: string,
  productId: string,
  attributes: { attributeId: number; text: string }[],
) {
  return apiFetch<{ saved: number }>(`/api/seller/products/${productId}/attributes`, {
    method: "POST",
    token,
    body: { attributes },
  });
}

export async function sellerAttributeGroupsRequest(token: string) {
  return apiFetch<{ items: SellerNamedRow[] }>("/api/seller/attribute-groups", { token });
}
export type SellerOptionValueRow = {
  id: number;
  image: string;
  sortOrder: number;
  names: { languageId: number; name: string }[];
};
export type SellerOptionRow = {
  id: number;
  name: string;
  group: string;
  sortOrder: number;
  type: string;
  names: { languageId: number; name: string }[];
  values: SellerOptionValueRow[];
};
export type SellerOptionInput = {
  type: string;
  sortOrder: number;
  names: SellerNameInput[];
  values: { id?: number; image: string; sortOrder: number; names: SellerNameInput[] }[];
};

export async function sellerOptionsRequest(token: string) {
  return apiFetch<{ items: SellerOptionRow[]; languages: SellerLanguageRow[]; types: string[] }>("/api/seller/options", {
    token,
  });
}
export async function sellerCreateOptionRequest(token: string, input: SellerOptionInput) {
  return apiFetch<{ optionId: number }>("/api/seller/options", { method: "POST", token, body: input });
}
export async function sellerUpdateOptionRequest(token: string, optionId: number, input: SellerOptionInput) {
  return apiFetch<{ ok: boolean }>(`/api/seller/options/${optionId}`, { method: "POST", token, body: input });
}
export async function sellerDeleteOptionRequest(token: string, optionId: number) {
  return apiFetch<{ ok: boolean }>(`/api/seller/options/${optionId}`, { method: "DELETE", token });
}
export async function sellerDownloadsRequest(token: string) {
  return apiFetch<{ items: SellerNamedRow[] }>("/api/seller/downloads", { token });
}

export type SellerProfileInput = { firstname: string; lastname: string; email: string; telephone: string };

/** Saves the seller's own account fields; the API answers with the fresh profile. */
export async function sellerProfileSaveRequest(token: string, input: SellerProfileInput): Promise<VendorProfile> {
  return apiFetch<VendorProfile>("/api/seller/profile", { method: "POST", token, body: input });
}

export type SellerCommissionInvoice = {
  id: number;
  createdAt: string;
  totalCommission: number;
  totalPayAmount: number;
};

export async function sellerCommissionInvoicesRequest(token: string, params: { from?: string; to?: string } = {}) {
  return apiFetch<{ items: SellerCommissionInvoice[] }>("/api/seller/commission-invoices", { token, query: { ...params } });
}

export async function sellerCommissionInvoiceRequest(token: string, id: string | number) {
  return apiFetch<{
    invoice: SellerCommissionInvoice & { totalAmount?: number; sellerCouponAmount?: number };
    store?: { name: string; owner: string; address: string; email: string; phone: string };
    seller?: {
      name: string;
      company: string;
      address: string;
      city: string;
      zone: string;
      country: string;
      postcode: string;
      phone: string;
      email: string;
    };
    lines: { orderId: number; product: string; quantity: number; price: number; commission: number }[];
  }>(`/api/seller/commission-invoices/${id}`, { token });
}

export type SellerSubscriptionRow = {
  id: number;
  planName: string;
  statusName: string;
  active: string;
  startDate: string;
  endDate: string;
  createdDate: string;
  invoiceId: number;
};

export async function sellerSubscriptionsRequest(token: string) {
  return apiFetch<{ items: SellerSubscriptionRow[] }>("/api/seller/subscriptions", { token });
}

export async function sellerLanguagesRequest(token: string) {
  return apiFetch<{ items: { id: number; name: string }[] }>("/api/seller/languages", { token });
}

export type SellerBlogPost = {
  id: number;
  image: string;
  author: string;
  sortOrder: number;
  status: boolean;
  descriptions: {
    languageId: number;
    title: string;
    description: string;
    metaTitle: string;
    metaKeyword: string;
    metaDescription: string;
    postTags: string;
  }[];
};

export async function sellerBlogPostRequest(token: string, id: string | number) {
  return apiFetch<SellerBlogPost>(`/api/seller/blog/${id}`, { token });
}

export async function sellerSaveBlogPostRequest(
  token: string,
  body: {
    id?: number;
    image: string;
    sortOrder: number;
    status: boolean;
    descriptions: SellerBlogPost["descriptions"];
  },
) {
  return apiFetch<{ ok: boolean; id: number }>("/api/seller/blog", { method: "POST", token, body });
}

export async function sellerCategoriesRequest(token: string) {
  return apiFetch<{ items: { id: number; name: string }[] }>("/api/seller/categories", { token });
}

export type SellerProductEdit = {
  productId: number;
  name: string;
  description: string;
  tag: string;
  metaTitle: string;
  metaDescription: string;
  metaKeyword: string;
  model: string;
  sku: string;
  location: string;
  price: number;
  quantity: number;
  minimum: number;
  points: number;
  weight: number;
  length: number;
  width: number;
  height: number;
  status: boolean;
  subtract: boolean;
  image: string | null;
  dateAvailable: string;
  categoryIds: number[];
  manufacturerId: number;
  attributes?: { attributeId: number; name: string; text: string }[];
  specials?: { id: number; price: number; dateStart: string; dateEnd: string }[];
  discounts?: { id: number; quantity: number; price: number; dateStart: string; dateEnd: string }[];
  relatedIds?: number[];
  images?: { id: number; image: string }[];
  options?: { optionId: number; required: boolean; valueIds: number[] }[];
};

export async function sellerProductRequest(token: string, id: string | number) {
  return apiFetch<SellerProductEdit>(`/api/seller/products/${id}`, { token });
}

/** تبويب عروض خاصة: replace this product's special prices. */
/** تبويب خصومات: replace this product's quantity discounts. */
/** تبويب روابط: replace the products this one is related to. */
/** تبويب صور إضافية: replace the product's extra images. */
export type SellerOptionNode = { optionId: number; name: string; values: { id: number; name: string }[] };

export async function sellerOptionTreeRequest(token: string) {
  return apiFetch<{ options: SellerOptionNode[] }>("/api/seller/option-tree", { token });
}

export async function sellerSaveProductOptions(
  token: string,
  productId: string,
  options: { optionId: number; required: boolean; valueIds: number[] }[],
  removedIds: number[] = [],
) {
  return apiFetch<{ saved: number }>(`/api/seller/products/${productId}/options`, {
    method: "POST",
    token,
    body: { options, removedIds },
  });
}

export async function sellerProductStoresRequest(token: string, productId: string) {
  return apiFetch<{ rows: { storeId: number; name: string; checked: boolean }[] }>(
    `/api/seller/products/${productId}/stores`,
    { token },
  );
}

export async function sellerSaveProductStores(token: string, productId: string, storeIds: number[]) {
  return apiFetch<{ saved: number }>(`/api/seller/products/${productId}/stores`, {
    method: "POST",
    token,
    body: { storeIds },
  });
}

export async function sellerSaveProductImages(
  token: string,
  productId: string,
  images: { id?: number; image: string }[],
  removedIds: number[] = [],
) {
  return apiFetch<{ saved: number }>(`/api/seller/products/${productId}/images`, {
    method: "POST",
    token,
    body: { images, removedIds },
  });
}

export async function sellerSaveProductRelated(token: string, productId: string, relatedIds: number[]) {
  return apiFetch<{ saved: number }>(`/api/seller/products/${productId}/related`, {
    method: "POST",
    token,
    body: { relatedIds },
  });
}

export async function sellerSaveProductDiscounts(
  token: string,
  productId: string,
  discounts: { id?: number; quantity: number; price: number; dateStart: string; dateEnd: string }[],
  removedIds: number[] = [],
) {
  return apiFetch<{ saved: number }>(`/api/seller/products/${productId}/discounts`, {
    method: "POST",
    token,
    body: { discounts, removedIds },
  });
}

export async function sellerSaveProductSpecials(
  token: string,
  productId: string,
  specials: { id?: number; price: number; dateStart: string; dateEnd: string }[],
  removedIds: number[] = [],
) {
  return apiFetch<{ saved: number }>(`/api/seller/products/${productId}/specials`, {
    method: "POST",
    token,
    body: { specials, removedIds },
  });
}

export async function sellerSaveProductRequest(token: string, id: string | number, body: SellerProductEdit) {
  return apiFetch<{ ok: boolean }>(`/api/seller/products/${id}`, { method: "POST", token, body });
}
