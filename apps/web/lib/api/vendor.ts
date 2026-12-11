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
