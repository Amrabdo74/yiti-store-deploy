"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes } from "react";
import { localeHref } from "./config";
import { useLocale } from "./context";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
};

/**
 * A link that stays in the language the shopper is reading.
 *
 * Arabic links carry /ar, English links /en, so a page never drops the reader
 * back into the other language; an unprefixed URL still renders Arabic.
 */
export function LocaleLink({ href, ...rest }: Props) {
  const locale = useLocale();
  return <Link href={localeHref(locale, href) as never} {...rest} />;
}
