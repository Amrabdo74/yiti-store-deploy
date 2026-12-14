import { authToken } from "../session";
import { apiFetch } from "./client";

export type AddressRow = {
  id: number;
  firstname: string;
  lastname: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  postcode: string;
  countryId: number;
  zoneId: number;
};

export type CountryRow = { id: number; name: string; zones: { id: number; name: string }[] };

export async function listAddresses(): Promise<AddressRow[]> {
  const token = await authToken();
  if (!token) return [];
  return apiFetch<AddressRow[]>("/api/account/addresses", { token });
}

export async function addAddress(body: {
  firstname: string;
  lastname: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  postcode: string;
  countryId: number;
  zoneId: number;
}): Promise<{ id: number }> {
  return apiFetch<{ id: number }>("/api/account/addresses", {
    method: "POST",
    body,
    token: await authToken(),
  });
}

export async function deleteAddress(addressId: number): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/account/addresses/${addressId}/delete`, {
    method: "POST",
    token: await authToken(),
  });
}

export async function listCountries(): Promise<CountryRow[]> {
  return apiFetch<CountryRow[]>("/api/countries");
}

export type ReturnRow = {
  id: number;
  orderId: number;
  productId: number;
  product: string;
  quantity: number;
  opened: boolean;
  statusName: string;
  comment: string;
  dateAdded: string;
};

export async function listReturns(): Promise<ReturnRow[]> {
  const token = await authToken();
  if (!token) return [];
  return apiFetch<ReturnRow[]>("/api/account/returns", { token });
}

export async function listReturnReasons(lang?: string): Promise<{ id: number; name: string }[]> {
  return apiFetch<{ id: number; name: string }[]>("/api/return-reasons", { query: { lang } });
}

export async function createReturnRequest(body: {
  orderId: number;
  productId: number;
  quantity: number;
  opened: boolean;
  reasonId: number;
  comment: string;
}): Promise<{ returnId: number }> {
  return apiFetch<{ returnId: number }>("/api/account/returns", {
    method: "POST",
    body,
    token: await authToken(),
  });
}

/** The customer's own details. */
export type AccountProfile = {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  dateAdded: string;
};

export async function getAccountProfile(): Promise<AccountProfile> {
  return apiFetch<AccountProfile>("/api/account/profile", { token: await authToken() });
}

export async function saveAccountProfile(body: {
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
}): Promise<AccountProfile> {
  return apiFetch<AccountProfile>("/api/account/profile", {
    method: "POST",
    body,
    token: await authToken(),
  });
}

export async function changeAccountPassword(body: { currentPassword: string; newPassword: string }) {
  return apiFetch<{ ok: boolean }>("/api/account/password", {
    method: "POST",
    body,
    token: await authToken(),
  });
}

/** A guest's order lines, for the return form. */
export async function guestReturnLines(orderId: number, email: string) {
  return apiFetch<{ lines: { id: number; name: string; quantity: number }[] }>("/api/returns/order", {
    method: "POST",
    body: { orderId, email },
  });
}

export async function createGuestReturn(body: {
  orderId: number;
  email: string;
  productId: number;
  quantity: number;
  reasonId: number;
  opened: boolean;
  comment: string;
}) {
  return apiFetch<{ returnId: number }>("/api/returns/request", { method: "POST", body });
}

/** The customer's downloads, reward points and transactions, read only. */
export type HistoryTable = {
  table: string;
  exists: boolean;
  count: number;
  items: Record<string, unknown>[];
};

export type AccountHistory = {
  downloads: HistoryTable;
  rewardPoints: HistoryTable;
  transactions: HistoryTable;
  newsletter: { available: boolean; subscribed: boolean | null };
};

export async function getAccountHistory(): Promise<AccountHistory> {
  return apiFetch<AccountHistory>("/api/account/history");
}


/** حذف الحساب, step one: the customer asked from their own account page. */
export async function requestAccountDeletion() {
  return apiFetch<{ mailed: boolean }>("/api/account/delete-request", {
    method: "POST",
    token: await authToken(),
    body: {},
  });
}

/** حذف الحساب, step two: the link from the mail. The code is the proof, no session needed. */
export async function confirmAccountDeletion(code: string) {
  return apiFetch<{ deleted: boolean; email: string }>("/api/account/delete-confirm", {
    method: "POST",
    body: { code },
  });
}
