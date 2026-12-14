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
  const dragStart = useRef<{ x: number; y: number; scroll: number } | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  /** A drag must never open the slide's link, so a click that follows one is cancelled. */
  const suppressClickUntil = useRef(0);
  const resumeTimer = useRef<number | null>(null);
  const scrollTimer = useRef<number | null>(null);

  const go = useCallback(
    (next: number) => {
      if (slides.length === 0) return;
      const wrapped = (next + slides.length) % slides.length;
      setIndex(wrapped);
      const track = trackRef.current;
      if (!track) return;
      // Move the strip and nothing else. `scrollIntoView` on a slide also scrolls
      // the page vertically, which threw the reader to the top of the page every
      // time the slider turned; this measures the slide against the strip and
      // moves only the strip's own scroll position, in either writing direction.
      const slide = track.children[wrapped] as HTMLElement | undefined;
      if (!slide) return;
      // The target is the slide's own place in the strip, not a delta measured
      // against the live scroll position: a delta taken while the strip is still
      // gliding lands between two slides, and the reader sees an empty panel
      // where the picture should be. In rtl the strip scrolls through negative
      // positions, so the place is negated and clamped to the strip's own range.
      const step = slide.getBoundingClientRect().width || track.clientWidth;
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const place = Math.min(wrapped * step, max);
      const rtl = getComputedStyle(track).direction === "rtl";
      track.scrollTo({ left: rtl ? -place : place, behavior: "smooth" });
    },
    [slides.length],
  );

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const timer = window.setInterval(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [index, paused, slides.length, go]);

  useEffect(() => {
    go(0);
  }, [go]);

  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /**
   * Swiping, by hand.
   *
   * The strip is a real scroll container, so on a phone the browser itself
   * carries the finger sideways and snaps it to a slide: that is the mechanism
   * that always works, in either writing direction, with momentum. Nothing is
   * taken away from the browser's gesture.
   *
   * What the browser does not do is stop the link under the finger: a drag that
   * ends on a slide's anchor would open it. So a sideways touch that moves more
   * than a few pixels cancels the click that follows it, and the dot row follows
   * the scroll position while the finger is down.
   *
   * The pointer handler is only a fallback for a browser that refuses the
   * horizontal scroll: it turns the drag into a slide itself, and only when the
   * strip did not move.
   */
  const pauseForUser = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), 8000);
  }, []);

  const onClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntil.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const onTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStart.current = { x: touch.clientX, y: touch.clientY };
    pauseForUser();
  };

  const onTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) suppressClickUntil.current = Date.now() + 800;
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    const track = trackRef.current;
    dragStart.current = { x: event.clientX, y: event.clientY, scroll: track ? track.scrollLeft : 0 };
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    dragStart.current = null;
    if (!start || slides.length < 2) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) <= 10 || Math.abs(dx) <= Math.abs(dy)) return;
    suppressClickUntil.current = Date.now() + 800;
    const track = trackRef.current;
    // The browser already carried the drag with its own scroll: leave it there.
    if (track && Math.abs(track.scrollLeft - start.scroll) > 8) return;
    if (Math.abs(dx) < 40) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = rtl ? dx > 0 : dx < 0;
    go(forward ? index + 1 : index - 1);
  };

  /** Keep the dots on the slide the strip is actually showing, whoever moved it. */
  const onScroll = () => {
    if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      Array.from(track.children).forEach((child, position) => {
        const box = (child as HTMLElement).getBoundingClientRect();
        const distance = Math.abs(box.left + box.width / 2 - center);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = position;
        }
      });
      setIndex(best);
    }, 80);
  };

  useEffect(
    () => () => {
      if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
      if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    },
    [],
  );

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
            onScroll={onScroll}
            onClickCapture={onClickCapture}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            onTouchCancel={() => {
              touchStart.current = null;
            }}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              dragStart.current = null;
            }}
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
