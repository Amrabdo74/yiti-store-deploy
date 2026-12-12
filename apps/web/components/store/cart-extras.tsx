"use client";

import { useEffect, useMemo, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { useCart } from "./cart-provider";
import { Price } from "./price";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { localizeName } from "@/lib/geo-names";
import { useLocale } from "@/lib/i18n/context";

type Country = { id: number; name: string; zones: { id: number; name: string }[] };

type CouponAnswer =
  | { valid: true; code: string; discount: number; shipping: number; total: number; freeShipping: boolean }
  | { valid: false; reason: string };

type Quote = { enabled: boolean; title: string; cost: number };

/**
 * The three blocks the old store keeps under the cart table.
 *
 * The coupon is checked against this cart and takes its amount off; the
 * shipping estimate asks for a country, a region and a postcode and answers as
 * soon as one of them changes, with no button to press, because the store has a
 * single flat rate that does not depend on any of them. The gift certificate
 * waits for its own block.
 */
export function CartExtras({
  onTotals,
}: {
  onTotals: (totals: { discount: number; shipping: number | null; shippingTitle: string }) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const { items } = useCart();

  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState<CouponAnswer | null>(null);
  const [checking, setChecking] = useState(false);

  const [countries, setCountries] = useState<Country[]>([]);
  const [countryId, setCountryId] = useState<number>(0);
  const [zoneId, setZoneId] = useState<number>(0);
  const [postcode, setPostcode] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);

  const cartLines = useMemo(
    () => items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    [items],
  );

  // Countries and their regions, once.
  useEffect(() => {
    let alive = true;
    fetch("/api/countries")
      .then((response) => (response.ok ? response.json() : { countries: [] }))
      .then((body: { countries?: Country[] }) => {
        if (!alive) return;
        const list = body.countries ?? [];
        setCountries(list);
        // The old store opens on Oman and Muscat, the store's own country and city.
        const oman = list.find((country) => /عمان|oman/i.test(country.name)) ?? list[0];
        if (oman) {
          setCountryId(oman.id);
          const muscat = oman.zones.find((zone) => /muscat|مسقط/i.test(zone.name)) ?? oman.zones[0];
          setZoneId(muscat?.id ?? 0);
        }
      })
      .catch(() => {
        /* the block still renders; the estimate just has no countries to offer */
      });
    return () => {
      alive = false;
    };
  }, []);

  // The rate the store charges. It is one flat rate, so the country and the
  // region are recorded for the order but do not change the number.
  useEffect(() => {
    let alive = true;
    fetch("/api/shipping")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: Quote | null) => {
        if (alive) setQuote(body);
      })
      .catch(() => {
        /* no quote: the summary then shows the subtotal only */
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    onTotals({
      discount: answer?.valid ? answer.discount : 0,
      shipping: quote?.enabled ? quote.cost : null,
      shippingTitle: quote?.title ? localizeName(quote.title, locale) : "",
    });
  }, [answer, quote, locale, onTotals]);

  const zones = countries.find((country) => country.id === countryId)?.zones ?? [];

  const applyCoupon = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const response = await fetch("/api/cart/coupon", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, items: cartLines }),
      });
      const body = (await response.json()) as CouponAnswer;
      setAnswer(body);
    } catch {
      setAnswer({ valid: false, reason: t("تعذّر التحقق من الكوبون الآن.") });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mt-6 space-y-3">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">{t("استخدم كود الكوبون")}</h2>
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-start gap-2">
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder={t("كود الكوبون")}
              aria-label={t("كود الكوبون")}
              className="max-w-xs"
            />
            <Button type="button" onClick={applyCoupon} disabled={checking || code.trim().length === 0}>
              {checking ? t("بيتأكد…") : t("تطبيق")}
            </Button>
          </div>
          {answer && !answer.valid ? <p className="text-sm text-accent-600">{answer.reason}</p> : null}
          {answer && answer.valid ? (
            <p className="text-sm text-brand-800">
              {t("الكوبون اتطبق")}: {answer.code} — <Price value={answer.discount} /> {t("خصم")}
            </p>
          ) : null}
        </div>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">{t("تقدير الشحن والضرائب")}</h2>
        <div className="space-y-3 p-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("البلد")}</span>
            <select
              value={countryId}
              onChange={(event) => {
                const next = Number(event.target.value);
                setCountryId(next);
                const zones = countries.find((country) => country.id === next)?.zones ?? [];
                // Oman keeps its capital selected, as the old store does.
                const preferred = zones.find((zone) => /muscat|مسقط/i.test(zone.name)) ?? zones[0];
                setZoneId(preferred?.id ?? 0);
              }}
              className="h-10 w-full max-w-xs rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink"
            >
              {countries.map((country) => (
                <option key={country.id} value={country.id}>
                  {localizeName(country.name, locale)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("المنطقة / المحافظة")}</span>
            <select
              value={zoneId}
              onChange={(event) => setZoneId(Number(event.target.value))}
              className="h-10 w-full max-w-xs rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink"
            >
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {localizeName(zone.name, locale)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("صندوق البريد")}</span>
            <Input
              value={postcode}
              onChange={(event) => setPostcode(event.target.value)}
              placeholder={t("صندوق البريد")}
              className="max-w-xs"
            />
          </label>

          {quote?.enabled ? (
            <p className="text-sm text-ink-soft">
              {localizeName(quote.title, locale)} — <Price value={quote.cost} />
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
