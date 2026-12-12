"use client";

import { useEffect, useRef, useState } from "react";
import { ProductCard } from "./product-card";
import { useT } from "@/lib/i18n/context";
import type { ProductCard as ProductCardData } from "@yiti/shared";

const AUTOPLAY_MS = 4000;

/**
 * One row of products that turns by itself, the way the old store's rows do.
 *
 * One card moves at a time and the row wraps: after the last card it starts
 * again from the first, so the loop never stops. The arrows move it by hand and
 * the pointer stops the automatic turn while it is over the row. Nothing shows a
 * scrollbar, and a card is never cut: the track moves by whole cards.
 */
export function ProductCarousel({
  title,
  href,
  products,
  locale,
}: {
  title: string;
  href: string;
  products: ProductCardData[];
  locale: string;
}) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(5);
  const trackRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const measure = () => {
      const width = window.innerWidth;
      setVisible(width < 640 ? 2 : width < 1024 ? 3 : 5);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (paused || products.length <= visible) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % products.length);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, products.length, visible]);

  if (products.length === 0) return null;

  const step = 100 / visible;
  const rtl = trackRef.current ? getComputedStyle(trackRef.current).direction === "rtl" : false;
  const shift = index * step * (rtl ? 1 : -1);

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-10">
      <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
        <h2 className="text-xl font-semibold text-ink sm:text-2xl">{title}</h2>
        <div className="flex items-center gap-2">
          <a href={href} className="shrink-0 text-sm font-medium text-brand-700 hover:text-brand-900">
            {t("عرض الكل")}
          </a>
          <div className="flex">
            <button
              type="button"
              aria-label={t("السابق")}
              onClick={() => {
                setPaused(true);
                setIndex((current) => (current - 1 + products.length) % products.length);
              }}
              className="flex h-8 w-8 items-center justify-center border border-line bg-surface text-ink-soft hover:border-ink-soft/60"
            >
              <span aria-hidden="true">{rtl ? "›" : "‹"}</span>
            </button>
            <button
              type="button"
              aria-label={t("التالي")}
              onClick={() => {
                setPaused(true);
                setIndex((current) => (current + 1) % products.length);
              }}
              className="flex h-8 w-8 items-center justify-center border border-line bg-surface text-ink-soft hover:border-ink-soft/60"
            >
              <span aria-hidden="true">{rtl ? "‹" : "›"}</span>
            </button>
          </div>
        </div>
      </div>

      <div
        className="mt-4 overflow-hidden"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <ul
          ref={trackRef}
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(${shift}%)` }}
        >
          {products.map((product) => (
            <li key={product.id} className="shrink-0 pe-[7.5px]" style={{ width: `${step}%` }}>
              <ProductCard product={product} locale={locale} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
