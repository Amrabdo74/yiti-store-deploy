import type { Translate } from "@/lib/i18n/dictionaries";

/**
 * What customers said about the store, as the old home page published it.
 *
 * Four short quotes with the first names the old site showed. Nothing is
 * rewritten: the Arabic is the store's own text and the English is the same
 * sentence, so a missing translation falls back to the original rather than to
 * an invented quote.
 */
const reviews = [
  { name: "abdula", text: "منتجات مميزة" },
  { name: "imran", text: "منتجات رائعة" },
  { name: "osman", text: "تعامل راقي" },
  { name: "mohmmad", text: "منتجات أصلية" },
];

export function Testimonials({ t }: { t: Translate }) {
  return (
    <section id="testimonials" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pt-12">
      <div className="border-b border-line pb-3">
        <h2 className="text-xl font-semibold text-ink sm:text-2xl">{t("أراء العملاء عنا")}</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted">
          {t(
            "هدفنا الوحيد هو توفير الراحه لعملائنا وتجاوز توقعاتهم وفيما يلي بعض تعليقات عملائنا اذا كان لديك ملاحظات اضافية لا تترد في الاتصال بنا",
          )}
        </p>
      </div>

      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {reviews.map((review) => (
          <li
            key={review.name}
            className="rounded-[var(--radius-card)] border border-line bg-surface p-4"
          >
            <p className="text-sm font-medium text-ink">{t(review.text)}</p>
            <p className="mt-2 text-xs text-muted">{review.name}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
