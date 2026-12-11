import type { CustomerProfile, OrderDetail, OrderSummary } from "@yiti/shared";
import { authToken } from "../session";
import { ApiError, apiFetch } from "./client";

/**
 * Customer reads.
 *
 * Every call carries the session token, and the API reads the customer id from
 * that token: nothing in the browser or the URL can ask for someone else's
 * orders.
 */

export async function getCustomerProfile(): Promise<CustomerProfile | null> {
  const token = await authToken();
  if (!token) return null;

  try {
    return await apiFetch<CustomerProfile>("/api/auth/me", { token });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return null;
    throw error;
  }
}

export async function listOrdersForCustomer(params: { limit?: number }): Promise<OrderSummary[]> {
  const token = await authToken();
  if (!token) return [];

  try {
    return await apiFetch<OrderSummary[]>("/api/account/orders", {
      token,
      query: { limit: params.limit },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return [];
    throw error;
  }
}

export async function getOrderForCustomer(orderId: number): Promise<OrderDetail | null> {
  const token = await authToken();
  if (!token) return null;

  try {
    return await apiFetch<OrderDetail>(`/api/account/orders/${orderId}`, { token });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return null;
    throw error;
  }
}
