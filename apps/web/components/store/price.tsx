"use client";

import { useLocale } from "@/lib/i18n/context";
import { formatPrice } from "@/lib/format";

/**
 * One money value, printed in the currency label of the storefront's current
 * language: "5.000 OMR" on English, "5.000 ر.ع." on Arabic, exactly like the
 * old store. Keeping it in one component means no screen can drift.
 *
 */
/**
 * A price, printed in the page's own currency label.
 *
 * The locale can be handed in by the server component that knows it: a price
 * inside a streamed shell is rendered before the language provider is in its
 * tree, and then the context still holds the default language, which printed
 * the Arabic label on an English page.
 */
export function Price({ value, locale: explicit }: { value: number; locale?: string }) {
  const fromProvider = useLocale();
  return <>{formatPrice(value, explicit ?? fromProvider)}</>;
}
