import { cache } from "react";
import type { Language } from "@yiti/shared";
import { ApiError, apiFetch } from "./client";

export async function getLanguages(): Promise<Language[]> {
  return apiFetch<Language[]>("/api/languages");
}

/** One store language per request: the pages ask for it more than once. */
export const getDefaultLanguage = cache(async (): Promise<Language | null> => {
  try {
    return await apiFetch<Language>("/api/languages/default");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
});
