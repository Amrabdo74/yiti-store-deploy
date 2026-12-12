"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { useT } from "@/lib/i18n/context";
import type { HomeSlide } from "@/content/home";

export type HeroBanner = { url: string; href: string; title: string };

const AUTOPLAY_MS = 6000;

/**
 * The old home page's opening row: the main slider at seventy percent and two
 * stacked banners beside it at thirty.
 *
 * The words are inside the pictures, so a slide is an image and a link and
 * nothing else. The slider advances on its own, shows where it is with dots and
 * a thin progress bar, and stops while the pointer is over it or the browser
 * tab is hidden. Corners stay square, like the old theme.
 */
export function HomeHero({ slides, banners }: { slides: HomeSlide[]; banners: HeroBanner[] }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);

  const go = useCallback(
    (next: number) => {
      if (slides.length === 0) return;
      const wrapped = (next + slides.length) % slides.length;
      setIndex(wrapped);
      const track = trackRef.current;
      if (!track) return;
      // Bring the slide itself into view: scrollLeft arithmetic has to be
      // mirrored in right-to-left, and this does not.
      const slide = track.children[wrapped] as HTMLElement | undefined;
      if (slide) slide.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    },
    [slides.length],
  );

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const timer = window.setInterval(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [index, paused, slides.length, go]);

  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /**
   * Swiping, by hand.
   *
   * The strip is a scroll container, but on a phone a drag that starts on a
   * picture is also a drag of the link under it, and the browser may keep the
   * gesture for itself. So the horizontal drag is measured here and turned into
   * a slide, while `touch-action: pan-y` leaves the vertical gesture to the page.
   */
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    dragStart.current = event.clientX;
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    dragStart.current = null;
    if (start === null || slides.length < 2) return;
    const delta = event.clientX - start;
    if (Math.abs(delta) < 40) return;
    // Dragging towards the start of the strip goes forward, in either direction.
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = rtl ? delta > 0 : delta < 0;
    go(forward ? index + 1 : index - 1);
  };

  if (slides.length === 0) return null;

  const hasBanners = banners.length > 0;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-3">
      <div className={hasBanners ? "grid items-start gap-[7.5px] lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]" : ""}>
        <div
          data-hero-slider
          className="relative w-full min-w-0 overflow-hidden bg-canvas lg:aspect-[2000/700]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div
            ref={trackRef}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              dragStart.current = null;
            }}
            style={{ touchAction: "pan-y" }}
            className="flex snap-x snap-mandatory select-none overflow-x-auto scroll-smooth overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {slides.map((slide, position) => (
              <LocaleLink
                key={slide.url + position}
                href={slide.href ?? "/products"}
                className="w-full shrink-0 snap-center"
                draggable={false}
                aria-hidden={position === index ? undefined : true}
                tabIndex={position === index ? undefined : -1}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slide.url}
                  alt={slide.title}
                  className="aspect-[2000/700] w-full object-cover object-center"
                  draggable={false}
                  loading={position === 0 ? "eager" : "lazy"}
                />
              </LocaleLink>
            ))}
          </div>

          {slides.length > 1 ? (
            <>
              <button
                type="button"
                aria-label={t("السابق")}
                onClick={() => go(index - 1)}
                className="absolute inset-y-0 start-0 hidden w-10 items-center justify-center bg-gradient-to-l from-transparent to-black/20 text-white sm:flex"
              >
                <span aria-hidden="true" className="text-2xl">‹</span>
              </button>
              <button
                type="button"
                aria-label={t("التالي")}
                onClick={() => go(index + 1)}
                className="absolute inset-y-0 end-0 hidden w-10 items-center justify-center bg-gradient-to-r from-transparent to-black/20 text-white sm:flex"
              >
                <span aria-hidden="true" className="text-2xl">›</span>
              </button>

              <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-1.5">
                {slides.map((slide, position) => (
                  <button
                    key={`dot-${slide.url}-${position}`}
                    type="button"
                    aria-label={`${t("شريحة")} ${position + 1}`}
                    aria-current={position === index ? "true" : undefined}
                    onClick={() => go(position)}
                    className={
                      position === index
                        ? "h-2 w-5 bg-white"
                        : "h-2 w-2 bg-white/60 transition-colors hover:bg-white"
                    }
                  />
                ))}
              </div>
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/25">
                <div
                  key={`${index}-${paused}`}
                  className="h-full bg-white"
                  style={{
                    width: paused ? "0%" : "100%",
                    transition: paused ? "none" : `width ${AUTOPLAY_MS}ms linear`,
                  }}
                />
              </div>
            </>
          ) : null}
        </div>

        {hasBanners ? (
          <div
            data-hero-banners
            className="grid min-h-0 gap-[7.5px] sm:grid-cols-2 lg:h-full lg:grid-cols-1 lg:grid-rows-[minmax(0,3fr)_minmax(0,2fr)]"
          >
            {banners.slice(0, 2).map((banner) => (
              <LocaleLink
                key={banner.url}
                href={banner.href}
                className="relative block aspect-[2.45/1] overflow-hidden bg-canvas lg:aspect-auto lg:h-full"
              >
                {/* Absolute, so the picture never decides the column's height:
                    the slider's own ratio does, and the banners fill their share
                    of it. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={banner.url}
                  alt={banner.title}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                  loading="lazy"
                />
              </LocaleLink>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
