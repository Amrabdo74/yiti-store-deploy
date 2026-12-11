"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { useRouter } from "next/navigation";
import { SafeImage } from "./safe-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

/**
 * The store's search field, in two shapes.
 *
 * "header" is the bar's field: it suggests products as the shopper types and
 * still submits to the full search page. "page" is the search screen's own
 * field: typing replaces the listing in place, so the field, the filters, the
 * sort and the page links all keep working on the same URL.
 *
 * Both debounce at 300ms, ask for nothing under two characters, and abort the
 * previous request before starting the next so a slow answer cannot land on top
 * of a newer one. One request per settled query, and no retries here: the API
 * client's retry wrapper is the only one.
 */

const DEBOUNCE_MS = 300;
const MIN_CHARS = 2;

type Suggestion = {
  id: number;
  name: string;
  price: number;
  compareAt: number | null;
  image: string | null;
  inStock: boolean;
};

type SuggestResponse = {
  items?: Suggestion[];
  total?: number;
  unavailable?: boolean;
};

type Status = "idle" | "loading" | "ready" | "unavailable";

export function SearchBox({
  variant,
  initialQuery = "",
  autoFocus = false,
  className,
}: {
  variant: "header" | "page";
  initialQuery?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  if (variant === "page") {
    return <PageSearch initialQuery={initialQuery} autoFocus={autoFocus} className={className} />;
  }
  return <HeaderSearch className={className} />;
}

/** Shared request helper: aborts whatever was in flight and reads the catalogue. */
function useSuggestions(locale: string) {
  const [items, setItems] = useState<Suggestion[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (query: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("loading");

    try {
      const response = await fetch(
        `/api/search-suggest?q=${encodeURIComponent(query)}&lang=${locale}`,
        { signal: controller.signal },
      );
      const data = (await response.json()) as SuggestResponse;
      if (controller.signal.aborted) return;
      if (data.unavailable) {
        setItems([]);
        setTotal(0);
        setStatus("unavailable");
        return;
      }
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setStatus("ready");
    } catch {
      if (controller.signal.aborted) return;
      setItems([]);
      setTotal(0);
      setStatus("unavailable");
    }
  }, [locale]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setItems([]);
    setTotal(0);
    setStatus("idle");
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  return { items, total, status, run, reset };
}

function HeaderSearch({ className }: { className?: string }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { items, total, status, run, reset } = useSuggestions(locale);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastQueryRef = useRef("");

  const inputId = useId();
  const listboxId = useId();

  useEffect(() => {
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const onChange = (next: string) => {
    setValue(next);
    const query = next.trim();
    if (timerRef.current) window.clearTimeout(timerRef.current);

    if (query.length < MIN_CHARS) {
      lastQueryRef.current = "";
      reset();
      setOpen(false);
      setActive(-1);
      return;
    }
    if (query === lastQueryRef.current) return;

    timerRef.current = window.setTimeout(() => {
      lastQueryRef.current = query;
      setActive(-1);
      setOpen(true);
      void run(query);
    }, DEBOUNCE_MS);
  };

  const fullResultsHref = `/search?q=${encodeURIComponent(value.trim())}`;
  const rowCount = items.length + (items.length > 0 ? 1 : 0);

  const go = (index: number) => {
    setOpen(false);
    if (index < items.length) router.push(localeHref(locale, `/product/${items[index].id}`));
    else router.push(localeHref(locale, fullResultsHref));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      if (!open) return;
      event.preventDefault();
      setOpen(false);
      setActive(-1);
      inputRef.current?.focus();
      return;
    }
    if (event.key === "ArrowDown") {
      if (rowCount === 0) return;
      event.preventDefault();
      setOpen(true);
      setActive((current) => (current + 1) % rowCount);
      return;
    }
    if (event.key === "ArrowUp") {
      if (rowCount === 0) return;
      event.preventDefault();
      setOpen(true);
      setActive((current) => (current <= 0 ? rowCount - 1 : current - 1));
      return;
    }
    if (event.key === "Enter" && open && active >= 0) {
      event.preventDefault();
      go(active);
    }
  };

  const activeOption =
    active >= 0 && active < items.length
      ? `${listboxId}-${items[active].id}`
      : active === items.length
        ? `${listboxId}-all`
        : undefined;

  return (
    <div ref={boxRef} className={cn("relative min-w-0 flex-1", className)}>
      <form action="/search" method="get" role="search">
        <label htmlFor={inputId} className="sr-only">
          {t("البحث في المتجر")}
        </label>
        <div className="relative">
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            name="q"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => {
              if (rowCount > 0) setOpen(true);
            }}
            autoComplete="off"
            placeholder={t("ابحث عن منتج أو كود…")}
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={open ? activeOption : undefined}
            className="h-10 w-full rounded-[var(--radius-control)] border border-white/15 bg-white/10 ps-3 pe-10 text-sm text-white transition-colors placeholder:text-white/55 hover:bg-white/15 focus:border-white/40 focus:bg-white/15 focus:outline-none"
          />
          <button
            type="submit"
            aria-label={t("بحث")}
            className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-white/70 transition-colors hover:text-white"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
              <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </form>

      {open ? (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface text-ink shadow-xl">
          <ul id={listboxId} role="listbox" aria-label={t("نتائج البحث")}>
            {status === "loading" && items.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted">{t("بيدوّر…")}</li>
            ) : null}

            {status === "unavailable" ? (
              <li className="px-4 py-3 text-sm text-muted">{t("البحث مش متاح دلوقتي، جرّب تاني.")}</li>
            ) : null}

            {status === "ready" && items.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted">
                {t("مفيش نتائج لـ")} «{value.trim()}»
              </li>
            ) : null}

            {items.map((item, index) => (
              <li key={item.id} role="option" aria-selected={index === active} id={`${listboxId}-${item.id}`}>
                <LocaleLink
                  href={`/product/${item.id}`}
                  onClick={() => setOpen(false)}
                  onMouseEnter={() => setActive(index)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 transition-colors",
                    index === active ? "bg-canvas" : "hover:bg-canvas",
                  )}
                >
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded border border-line bg-canvas">
                    <SafeImage
                      src={item.image}
                      className="h-full w-full object-cover"
                      logoClassName="h-1/2 w-1/2 object-contain opacity-50"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{item.name}</span>
                    <span className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-brand-800">
                        {formatPrice(item.price)}
                      </span>
                      {item.compareAt && item.compareAt > item.price ? (
                        <span className="text-xs text-muted line-through">
                          {formatPrice(item.compareAt)}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </LocaleLink>
              </li>
            ))}

            {items.length > 0 ? (
              <li role="option" aria-selected={active === items.length} id={`${listboxId}-all`}>
                <LocaleLink
                  href={fullResultsHref}
                  onClick={() => setOpen(false)}
                  onMouseEnter={() => setActive(items.length)}
                  className={cn(
                    "flex items-center justify-between gap-2 border-t border-line px-3 py-2.5 text-sm font-medium text-brand-800 transition-colors",
                    active === items.length ? "bg-canvas" : "hover:bg-canvas",
                  )}
                >
                  <span>{t("عرض كل النتائج")}</span>
                  <span className="text-xs text-muted">
                    {total.toLocaleString("en-OM")} {t("نتيجة")}
                  </span>
                </LocaleLink>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function PageSearch({
  initialQuery,
  autoFocus,
  className,
}: {
  initialQuery: string;
  autoFocus: boolean;
  className?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [pending, startTransition] = useTransition();
  const lastPushedRef = useRef(initialQuery);

  // The server renders this field with the URL's own query, so a back, forward
  // or a link from the header lands here with the right text in the box.
  useEffect(() => {
    if (initialQuery !== lastPushedRef.current) {
      lastPushedRef.current = initialQuery;
      setValue(initialQuery);
    }
  }, [initialQuery]);

  const push = useCallback(
    (raw: string) => {
      const query = raw.trim();
      lastPushedRef.current = query;
      // Read the live URL so the filters and the sort already in it survive, and
      // drop only the page: a new query starts its own listing.
      const params = new URLSearchParams(window.location.search);
      params.delete("page");
      if (query) params.set("q", query);
      else params.delete("q");
      const search = params.toString();
      startTransition(() => {
        router.replace(localeHref(locale, search ? `/search?${search}` : "/search"), { scroll: false });
      });
    },
    [router, locale],
  );

  useEffect(() => {
    const query = value.trim();
    if (query === lastPushedRef.current) return;
    const timer = window.setTimeout(() => push(query), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [value, push]);

  return (
    <form
      action="/search"
      method="get"
      role="search"
      className={cn("flex w-full max-w-xl gap-2", className)}
      onSubmit={(event) => {
        event.preventDefault();
        push(value);
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Input
          type="search"
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t("اكتب اسم المنتج أو الكود…")}
          aria-label={t("كلمة البحث")}
          autoFocus={autoFocus}
          autoComplete="off"
          className="pe-10"
        />
        {pending ? (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 end-3 flex items-center text-muted"
          >
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-brand-700" />
          </span>
        ) : null}
      </div>
      <Button type="submit" className="shrink-0">
        {t("بحث")}
      </Button>
    </form>
  );
}
