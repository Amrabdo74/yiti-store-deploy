"use client";

import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "@/components/store/price";
import { useT } from "@/lib/i18n/context";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/store/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "@/components/store/cart-provider";
import { useLocale } from "@/lib/i18n/context";
import {
  emptyCheckout,
  isValid,
  validateCheckout,
  type CheckoutErrors,
  type CheckoutFields,
} from "@yiti/shared";
import { placeOrder, previewCoupon, type CheckoutState, type CouponPreview } from "./actions";

const FIELDS: {
  name: keyof CheckoutFields;
  label: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  hint?: string;
}[] = [
  { name: "name", label: "الاسم الكامل", required: true, autoComplete: "name" },
  { name: "phone", label: "رقم الهاتف", type: "tel", required: true, autoComplete: "tel" },
  { name: "email", label: "البريد الإلكتروني (اختياري)", type: "email", autoComplete: "email" },
  { name: "city", label: "المدينة", required: true, autoComplete: "address-level2" },
  { name: "address", label: "العنوان", required: true, autoComplete: "street-address" },
];

export default function CheckoutPage() {
  const t = useT();
  const { items, totals, ready, clear } = useCart();
  const locale = useLocale();
  const [shipping, setShipping] = useState<{ title: string; cost: number } | null>(null);

  // The rate comes from the store's settings, not from a number in the page.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/shipping?lang=${locale}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((quote: { enabled?: boolean; title?: string; cost?: number } | null) => {
        if (cancelled) return;
        setShipping(quote?.enabled ? { title: quote.title ?? "", cost: quote.cost ?? 0 } : null);
      })
      .catch(() => {
        if (!cancelled) setShipping(null);
      });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponPending, startCoupon] = useTransition();

  // The discount only ever comes back from the API, which reads the coupon and
  // the catalogue prices itself.
  const discount = coupon?.valid ? coupon.discount : 0;
  const shippingCost = coupon?.valid ? coupon.shipping : shipping?.cost ?? 0;
  const orderTotal = totals.subtotal + shippingCost - discount;
  const [fields, setFields] = useState<CheckoutFields>(emptyCheckout);
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [state, submit, pending] = useActionState<CheckoutState, FormData>(placeOrder, {});

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-72 w-full rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("إتمام الطلب")}</h1>
        <div className="mt-6">
          <EmptyState
            title={t("السلة فاضية")}
            description={t("ضيف منتجات للسلة الأول، وبعدين تقدر تكمل الطلب.")}
            action={
              <LocaleLink href="/products" className={buttonClasses({ variant: "outline", size: "sm" })}>
                {t("تصفّح المنتجات")}
              </LocaleLink>
            }
          />
        </div>
      </div>
    );
  }

  const update = (name: keyof CheckoutFields, value: string) => {
    setFields((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  // The server re-validates everything; this pass only catches mistakes early.
  const onClientValidate = (event: React.FormEvent<HTMLFormElement>) => {
    const nextErrors = validateCheckout(fields);
    setErrors(nextErrors);
    if (!isValid(nextErrors)) event.preventDefault();
  };

  const itemsPayload = JSON.stringify(
    items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("إتمام الطلب")}</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <form
          action={submit}
          onSubmit={onClientValidate}
          noValidate
          className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-5"
        >
          <input type="hidden" name="items" value={itemsPayload} />
          <input type="hidden" name="couponCode" value={coupon?.valid ? coupon.code : ""} />
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((field) => (
              <label
                key={field.name}
                className={field.name === "address" ? "sm:col-span-2" : undefined}
              >
                <span className="mb-1.5 block text-xs font-medium text-ink-soft">
                  {t(field.label)}
                  {field.required ? <span className="text-accent-600"> *</span> : null}
                </span>
                <Input
                  name={field.name}
                  type={field.type ?? "text"}
                  value={fields[field.name]}
                  onChange={(event) => update(field.name, event.target.value)}
                  autoComplete={field.autoComplete}
                  invalid={Boolean(errors[field.name])}
                  aria-describedby={errors[field.name] ? `${field.name}-error` : undefined}
                />
                {errors[field.name] ? (
                  <span id={`${field.name}-error`} className="mt-1 block text-xs text-accent-600">
                    {errors[field.name]}
                  </span>
                ) : null}
              </label>
            ))}

            <label className="sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-ink-soft">
                {t("ملاحظات على الطلب (اختياري)")}
              </span>
              <textarea
                name="notes"
                value={fields.notes}
                onChange={(event) => update("notes", event.target.value)}
                rows={3}
                className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink transition-colors placeholder:text-muted hover:border-ink-soft/60 focus:border-brand-500 focus:outline-none"
              />
              {errors.notes ? (
                <span className="mt-1 block text-xs text-accent-600">{errors.notes}</span>
              ) : null}
            </label>
          </div>

          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
            {pending ? t("بيتم إرسال الطلب…") : t("تأكيد الطلب")}
          </Button>

          {state.error ? (
            <p
              role="alert"
              className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs leading-6 text-accent-600"
            >
              {state.error}
            </p>
          ) : null}

          {state.problems && state.problems.length > 0 ? (
            <ul role="alert" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs leading-6 text-accent-600">
              {state.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : null}

          {state.orderId ? (
            <div role="status" className="rounded-[var(--radius-card)] border border-line bg-canvas p-4 text-sm leading-6 text-ink-soft">
              <p className="font-medium text-ink">{t("تم تسجيل طلبك رقم")} #{state.orderId}.</p>
              <p className="mt-1">{t("هنكلمك على رقم الهاتف لتأكيد التوصيل.")}</p>
              <button
                type="button"
                onClick={() => {
                  clear();
                  setFields(emptyCheckout);
                }}
                className="mt-3 text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
              >
                {t("تفريغ السلة")}
              </button>
            </div>
          ) : null}
        </form>

        <aside className="h-fit rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-ink">{t("ملخص الطلب")}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {items.map((item) => (
              <li key={item.productId} className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-ink-soft">
                  <span className="line-clamp-2">{item.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">× {item.quantity}</span>
                </span>
                <span className="shrink-0 text-ink-soft"><Price value={item.price * item.quantity} /></span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t("الإجمالي الفرعي")}</dt>
              <dd className="text-ink-soft"><Price value={totals.subtotal} /></dd>
            </div>
            {shipping || coupon?.valid ? (
              <div className="flex items-center justify-between">
                <dt className="text-muted">{t(shipping?.title ?? "الشحن")}</dt>
                <dd className="text-ink-soft"><Price value={shippingCost} /></dd>
              </div>
            ) : null}
            {coupon?.valid ? (
              <div className="flex items-center justify-between">
                <dt className="text-muted">{t("خصم الكوبون")} ({coupon.code})</dt>
                <dd className="text-brand-800">-<Price value={coupon.discount} /></dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between text-base">
              <dt className="font-semibold text-ink">{t("الإجمالي")}</dt>
              <dd className="font-semibold text-brand-800"><Price value={orderTotal} /></dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-line pt-3">
            <label className="block text-xs font-medium text-ink-soft" htmlFor="coupon-code">
              {t("كود الخصم")}
            </label>
            <div className="mt-1.5 flex gap-2">
              <Input
                id="coupon-code"
                value={couponCode}
                onChange={(event) => setCouponCode(event.target.value)}
                placeholder={t("اكتب الكود")}
                className="min-w-0 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={couponPending || couponCode.trim() === ""}
                onClick={() =>
                  startCoupon(async () => {
                    const result = await previewCoupon(couponCode.trim(), itemsPayload);
                    setCoupon(result);
                  })
                }
              >
                {couponPending ? t("بيتحقق…") : t("تطبيق")}
              </Button>
            </div>
            {coupon && !coupon.valid ? (
              <p className="mt-1.5 text-xs text-accent-600">{coupon.reason}</p>
            ) : null}
            {coupon?.valid ? (
              <p className="mt-1.5 text-xs text-brand-800">{t("تم تطبيق الكوبون.")}</p>
            ) : null}
          </div>

          <LocaleLink
            href="/cart"
            className="mt-4 block text-center text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {t("تعديل السلة")}
          </LocaleLink>
        </aside>
      </div>
    </div>
  );
}
