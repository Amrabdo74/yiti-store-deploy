import type { Metadata } from "next";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { createGuestReturn, guestReturnLines, listReturnReasons } from "@/lib/api/account";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("طلب إرجاع") };
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ order?: string; email?: string; saved?: string; error?: string }>;
};

/**
 * A return without an account.
 *
 * The old store lets a shopper open a return from the order they placed, and a
 * guest has no session to prove it — so the order number and the email it was
 * placed with are what opens it. The lines come from the order itself; nothing
 * is typed by hand.
 */
export default async function GuestReturnPage({ params, searchParams }: Props) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const query = await searchParams;

  const orderId = Number(query.order ?? "0");
  const email = String(query.email ?? "").trim();
  let lines: { id: number; name: string; quantity: number }[] = [];
  let lookedUp = false;
  let lookupError: string | null = null;

  if (orderId > 0 && email !== "") {
    lookedUp = true;
    try {
      lines = (await guestReturnLines(orderId, email)).lines;
    } catch (failure) {
      lookupError = failure instanceof ApiError ? failure.message : t("تعذّر قراءة الطلب.");
    }
  }

  const reasons = await listReturnReasons(locale).catch(() => []);

  async function submit(formData: FormData) {
    "use server";
    const orderId = Number(formData.get("orderId") ?? "0");
    const email = String(formData.get("email") ?? "");
    const back = `/${locale}/returns/request?order=${orderId}&email=${encodeURIComponent(email)}`;
    try {
      const result = await createGuestReturn({
        orderId,
        email,
        productId: Number(formData.get("productId") ?? "0"),
        quantity: Number(formData.get("quantity") ?? "1"),
        reasonId: Number(formData.get("reasonId") ?? "0"),
        opened: formData.get("opened") === "on",
        comment: String(formData.get("comment") ?? ""),
      });
      redirect(`${back}&saved=${result.returnId}`);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`${back}&error=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
      <Breadcrumbs items={[{ label: t("الرئيسية"), href: "/" }, { label: t("طلب إرجاع") }]} />
      <h1 className="mt-4 text-2xl font-semibold text-ink">{t("طلب إرجاع")}</h1>
      <p className="mt-1 text-sm text-muted">
        {t("اكتب رقم الطلب والبريد اللي طلبت بيه، وهنعرض لك منتجات الطلب تختار منها.")}
      </p>

      <form method="get" className="mt-6 grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("رقم الطلب")}</span>
          <Input name="order" defaultValue={orderId > 0 ? String(orderId) : ""} inputMode="numeric" dir="ltr" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("البريد الإلكتروني")}</span>
          <Input name="email" type="email" defaultValue={email} required />
        </label>
        <div className="flex items-end">
          <Button type="submit" size="lg" className="w-full">
            {t("اعرض الطلب")}
          </Button>
        </div>
      </form>

      {query.saved ? (
        <p className="mt-4 rounded-[var(--radius-control)] border border-brand-700/30 bg-brand-50 px-3 py-2 text-sm text-brand-800">
          {t("تم إرسال طلب الإرجاع، وهنراجعه ونرد عليك.")}
        </p>
      ) : null}

      {query.error ? (
        <p role="alert" className="mt-4 rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-sm text-accent-600">
          {query.error}
        </p>
      ) : null}

      {lookupError ? (
        <p role="alert" className="mt-4 rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-sm text-accent-600">
          {lookupError}
        </p>
      ) : null}

      {lookedUp && lines.length > 0 ? (
        <form action={submit} className="mt-6 space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="email" value={email} />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("المنتج")}</span>
            <select name="productId" className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-sm" required>
              {lines.map((line) => (
                <option key={line.id} value={line.id}>
                  {line.name} — {t("الكمية")} {line.quantity}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("الكمية")}</span>
              <Input name="quantity" type="number" min={1} defaultValue={1} dir="ltr" required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("السبب")}</span>
              <select name="reasonId" className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-sm">
                {reasons.map((reason) => (
                  <option key={reason.id} value={reason.id}>
                    {reason.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="opened" className="size-4" />
            {t("المنتج مفتوح")}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("ملاحظات")}</span>
            <textarea name="comment" rows={3} maxLength={3000} className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-sm" />
          </label>
          <Button type="submit" size="lg">
            {t("إرسال طلب الإرجاع")}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
