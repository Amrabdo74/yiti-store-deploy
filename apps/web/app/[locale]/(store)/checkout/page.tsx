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
import { payOrder, placeOrder, previewCoupon, type CheckoutState, type CouponPreview } from "./actions";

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
  // One id per render of the form: the server places one order per id, so a
  // double tap or a reload of the response cannot make a second order.
  const [submission, setSubmission] = useState("");

  useEffect(() => {
    // A fresh id per visit: the server places one order per id.
    setSubmission(
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
  }, []);
  const [canPay, setCanPay] = useState(false);
  const [payment, setPayment] = useState<"thawani" | "cod">("cod");
  const [paymentChosen, setPaymentChosen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const placedOrderId = state.orderId ?? null;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/payments/state`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((value: { thawaniEnabled?: boolean } | null) => {
        if (cancelled) return;
        const enabled = Boolean(value?.thawaniEnabled);
        setCanPay(enabled);
        // Card first when the store offers it, unless the shopper already picked.
        if (enabled && !paymentChosen) setPayment("thawani");
      })
      .catch(() => {
        if (!cancelled) setCanPay(false);
      });
    return () => {
      cancelled = true;
    };
  }, [paymentChosen]);

  // The order is placed: the cart has done its job and is emptied for real.
  useEffect(() => {
    if (placedOrderId !== null) clear();
  }, [placedOrderId, clear]);

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-72 w-full rounded-[var(--radius-card)]" />
      </div>
    );
  }

  // A card order never stops here: the action has already sent the shopper to
  // the gateway, so this screen is only the cash-on-delivery confirmation.
  if (placedOrderId !== null) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-center sm:p-8">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-6">
              <path d="m5 13 4 4L19 7" />
            </svg>
          </span>
          <h1 className="mt-4 text-xl font-semibold text-ink sm:text-2xl">{t("تم استلام طلبك")}</h1>
          <p className="mt-2 text-sm text-ink-soft">
            {t("رقم الطلب")} <span className="font-semibold text-ink" dir="ltr">{placedOrderId}</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            {canPay && payment === "thawani"
              ? t("طلبك اتسجل. كمّل الدفع أونلاين دلوقتي.")
              : t("طلبك اتسجل وهنبدأ تجهيزه. الدفع عند الاستلام.")}
          </p>

          {payError ? (
            <p role="alert" className="mx-auto mt-4 max-w-md rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs leading-6 text-accent-600">
              {payError}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col items-stretch justify-center gap-2 sm:flex-row">
            {canPay && payment === "thawani" ? (
              <Button
                type="button"
                size="lg"
                disabled={paying}
                onClick={() => {
                  setPaying(true);
                  setPayError(null);
                  payOrder(placedOrderId, state.orderToken ?? null)
                    .then((result) => {
                      if (result.payUrl) {
                        window.location.href = result.payUrl;
                        return;
                      }
                      setPayError(result.error ?? t("تعذّر بدء الدفع. جرّب تاني."));
                      setPaying(false);
                    })
                    .catch(() => {
                      setPayError(t("تعذّر بدء الدفع. جرّب تاني."));
                      setPaying(false);
                    });
                }}
              >
                {paying ? t("بيتم تحويلك للدفع…") : t("ادفع الآن")}
              </Button>
            ) : null}
            {state.orderToken ? (
              <LocaleLink
                href={`/order/${state.orderToken}`}
                className={buttonClasses({ variant: canPay ? "ghost" : "outline", size: "lg" })}
              >
                {t("تفاصيل الطلب")}
              </LocaleLink>
            ) : null}
            <LocaleLink href="/products" className={buttonClasses({ variant: canPay ? "outline" : "primary", size: "lg" })}>
              {t("رجوع للمتجر")}
            </LocaleLink>
          </div>
        </div>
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
          <input type="hidden" name="submission" value={submission} />
          <input type="hidden" name="paymentCode" value={payment} />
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

          <fieldset className="rounded-[var(--radius-card)] border border-line bg-canvas p-4">
            <legend className="px-1 text-sm font-semibold text-ink">{t("طريقة الدفع")}</legend>
            <div className="mt-2 grid gap-2">
              {canPay ? (
                <label className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-sm">
                  <input
                    type="radio"
                    name="paymentChoice"
                    value="thawani"
                    checked={payment === "thawani"}
                    onChange={() => {
                      setPayment("thawani");
                      setPaymentChosen(true);
                    }}
                    className="mt-0.5 size-4"
                  />
                  <span>
                    <span className="block font-medium text-ink">{t("الدفع أونلاين بالبطاقة")}</span>
                    <span className="mt-0.5 block text-xs text-muted">{t("بتتحول لصفحة ثواني الآمنة بعد تأكيد الطلب.")}</span>
                  </span>
                </label>
              ) : null}
              <label className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-sm">
                <input
                  type="radio"
                  name="paymentChoice"
                  value="cod"
                  checked={payment === "cod"}
                  onChange={() => {
                    setPayment("cod");
                    setPaymentChosen(true);
                  }}
                  className="mt-0.5 size-4"
                />
                <span>
                  <span className="block font-medium text-ink">{t("الدفع عند الاستلام")}</span>
                  <span className="mt-0.5 block text-xs text-muted">{t("تدفع كاش لما الطلب يوصلك.")}</span>
                </span>
              </label>
            </div>
          </fieldset>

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
