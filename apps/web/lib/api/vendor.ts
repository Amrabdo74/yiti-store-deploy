import { apiFetch } from "./client";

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
  area: string;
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
  orderId: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  shipping: number;
  statusId: number;
  statusName: string;
  createdAt: string;
};

export async function sellerOrdersRequest(
  token: string,
  params: { page?: number; perPage?: number; status?: number },
): Promise<{ items: SellerOrderRow[]; total: number }> {
  return apiFetch<{ items: SellerOrderRow[]; total: number }>("/api/seller/orders", {
    token,
    query: { ...params },
  });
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
