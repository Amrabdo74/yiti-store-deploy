"use client";

import { useLocale } from "@/lib/i18n/context";
import { formatPrice } from "@/lib/format";

/**
 * One money value, printed in the currency label of the storefront's current
 * language: "5.000 OMR" on English, "5.000 ر.ع." on Arabic, exactly like the
 * old store. Keeping it in one component means no screen can drift.
 */
export function Price({ value }: { value: number }) {
  const locale = useLocale();
  return <>{formatPrice(value, locale)}</>;
}
