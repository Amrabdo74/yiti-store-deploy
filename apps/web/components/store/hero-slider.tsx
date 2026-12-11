"use client";

import { useRef } from "react";
import type { HomeSlide } from "@/content/home";
import { useT } from "@/lib/i18n/context";

/**
 * The store's own slider images, in a scroll-snap strip: swipe on touch,
 * arrows on desktop. No autoplay and no generated copy.
 */
export function HeroSlider({ slides }: { slides: HomeSlide[] }) {
  const t = useT();
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollBySlide = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const amount = track.clientWidth * 0.9;
    // In RTL the browser scrolls the other way, so the sign flips with it.
    const sign = getComputedStyle(track).direction === "rtl" ? -1 : 1;
    track.scrollBy({ left: amount * direction * sign, behavior: "smooth" });
  };

  if (slides.length === 0) return null;

  return (
    <section className="relative border-b border-line bg-surface">
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, index) => (
          <div key={slide.url + index} className="w-full shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.url}
              alt={slide.title}
              className="h-[220px] w-full object-cover sm:h-[320px] lg:h-[420px]"
              loading={index === 0 ? "eager" : "lazy"}
            />
          </div>
        ))}
      </div>

      {slides.length > 1 ? (
        <>
          <button
            type="button"
            aria-label={t("السابق")}
            onClick={() => scrollBySlide(-1)}
            className="absolute inset-y-0 start-0 hidden w-12 items-center justify-center bg-gradient-to-l from-transparent to-black/20 text-white transition-opacity hover:opacity-100 sm:flex"
          >
            <span aria-hidden="true" className="text-2xl">‹</span>
          </button>
          <button
            type="button"
            aria-label={t("التالي")}
            onClick={() => scrollBySlide(1)}
            className="absolute inset-y-0 end-0 hidden w-12 items-center justify-center bg-gradient-to-r from-transparent to-black/20 text-white transition-opacity hover:opacity-100 sm:flex"
          >
            <span aria-hidden="true" className="text-2xl">›</span>
          </button>
        </>
      ) : null}
    </section>
  );
}
