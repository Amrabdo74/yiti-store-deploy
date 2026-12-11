import { getDefaultLanguage } from "../queries/languages";

/**
 * Which description rows to read for a request.
 *
 * The catalogue carries two languages (ar and en-gb) and the storefront can ask
 * for either. A product, category or meta field is not always translated, so
 * every read asks for the requested language first and the store's default
 * language second, and the mapping picks the first non-empty value. That way a
 * half-translated product never renders blank.
 */
const CACHE_TTL_MS = 60_000;
let cachedDefault: { id: number; at: number } | null = null;

export async function defaultLanguageId(): Promise<number | null> {
  if (cachedDefault && Date.now() - cachedDefault.at < CACHE_TTL_MS) return cachedDefault.id;

  const language = await getDefaultLanguage();
  if (!language) return null;
  cachedDefault = { id: language.id, at: Date.now() };
  return language.id;
}

/** [requested, default], without repeats. */
export async function languagePreference(languageId: number): Promise<number[]> {
  const fallback = await defaultLanguageId();
  if (fallback === null || fallback === languageId) return [languageId];
  return [languageId, fallback];
}

/** The first row for the most preferred language that has one. */
export function preferredRow<T extends { language_id: number }>(
  rows: T[],
  languageIds: number[],
): T | undefined {
  for (const id of languageIds) {
    const row = rows.find((candidate) => candidate.language_id === id);
    if (row) return row;
  }
  return rows[0];
}

/** Field by field: the requested language's value when it has one, else the default's. */
export function preferredField<T extends { language_id: number }>(
  rows: T[],
  languageIds: number[],
  key: keyof T,
): string {
  for (const id of languageIds) {
    const row = rows.find((candidate) => candidate.language_id === id);
    const value = row?.[key];
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  return "";
}
