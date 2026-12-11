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
