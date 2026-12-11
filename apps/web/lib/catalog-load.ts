import { connection } from "next/server";
import { logFailure } from "./log";
import { getDefaultLanguage } from "./api/languages";
import { getLocale } from "./i18n/server";
import type { Locale } from "./i18n/config";

/**
 * Result of a catalogue read, as a value rather than an exception.
 *
 * Pages render from this union, so the JSX is never built inside a try/catch
 * and a missing database shows an honest state instead of a crash.
 */
export type LoadState<T> =
  | { status: "ready"; data: T }
  | { status: "empty" }
  | { status: "no-language" }
  | { status: "error" };

export type StoreContext = { languageId: number; lang: Locale };

/**
 * Resolves the store language for the request and runs the loader.
 * Store data is per-request: `connection()` keeps a build-time snapshot out.
 */
export async function loadStoreData<T>(
  label: string,
  load: (context: StoreContext) => Promise<LoadState<T>>,
): Promise<LoadState<T>> {
  await connection();
  try {
    const [language, lang] = await Promise.all([getDefaultLanguage(), getLocale()]);
    if (!language) return { status: "no-language" };
    return await load({ languageId: language.id, lang });
  } catch (error) {
    logFailure(label, error);
    return { status: "error" };
  }
}

/** Numeric route segment, or null when it is not a positive integer. */
export function parseId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
