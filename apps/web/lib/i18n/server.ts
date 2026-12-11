import { headers } from "next/headers";
import { LOCALE_HEADER, defaultLocale, normalizeLocale, type Locale } from "./config";
import { translate } from "./dictionaries";

/**
 * The locale the middleware resolved for this request.
 *
 * The one page Next prerenders at build time is the not-found shell, which has
 * no request behind it; there it renders in the store's own language.
 */
export async function getLocale(): Promise<Locale> {
  try {
    const requestHeaders = await headers();
    return normalizeLocale(requestHeaders.get(LOCALE_HEADER));
  } catch {
    return defaultLocale;
  }
}

/** Interface copy for server components. */
export async function getT() {
  const locale = await getLocale();
  return (source: string) => translate(locale, source);
}
