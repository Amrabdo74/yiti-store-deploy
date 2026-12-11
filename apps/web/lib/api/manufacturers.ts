import type { ManufacturerSummary } from "@yiti/shared";
import { apiFetch } from "./client";

export async function listManufacturers(lang?: string): Promise<ManufacturerSummary[]> {
  return apiFetch<ManufacturerSummary[]>("/api/manufacturers", { query: { lang } });
}
