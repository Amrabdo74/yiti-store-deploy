import type { ReactNode } from "react";

/**
 * The admin's own small design system.
 *
 * One page header, one status pill, one table density, one empty state. Screens
 * compose these instead of inventing their own padding and weights, so every
 * screen reads at the same rhythm.
 */

/** A page header: title, count, and the screen's one primary action on a line. */
export function PageHeader({
  title,
  meta,
  action,
}: {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="text-[19px] font-semibold leading-tight text-ink">{title}</h1>
        {meta ? <span className="text-xs text-muted">{meta}</span> : null}
      </div>
      {action ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{action}</div> : null}
    </div>
  );
}

/** A section title inside a screen, for forms and detail pages. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-semibold text-ink">{children}</h2>;
}

const TONES = {
  neutral: "border-line bg-canvas text-ink-soft",
  ok: "border-ok-100 bg-ok-100 text-ok-700",
  warn: "border-warn-100 bg-warn-100 text-warn-700",
  info: "border-info-100 bg-info-100 text-info-700",
  danger: "border-danger-100 bg-danger-100 text-danger-700",
} as const;

export type Tone = keyof typeof TONES;

export function StatusPill({
  children,
  tone = "neutral",
  colors,
}: {
  children: ReactNode;
  tone?: Tone;
  /** The old store's own colour for this status, when it has one. */
  colors?: { background: string; font: string };
}) {
  if (colors) {
    return (
      <span
        className="inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium"
        style={{ backgroundColor: colors.background, color: colors.font, borderColor: colors.background }}
      >
        {children}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/**
 * What a status means, from the name the store gives it. An order with no
 * status keeps the neutral pill and the store's own wording.
 */
export function orderTone(statusId: number, name: string): Tone {
  if (!statusId || !name) return "neutral";
  const text = name.toLowerCase();
  // The old store names its statuses in English (Complete, Shipped, Pending...)
  // and the new one in Arabic, so both spellings have to read the same way.
  if (/مكتمل|تم التسليم|مستلم|complete|delivered/.test(name) || /complete|delivered/.test(text)) return "ok";
  if (/ملغ|مرفوض|void|cancel|denied/.test(name) || /void|cancel|denied/.test(text)) return "danger";
  if (/مرتجع|استرداد|chargeback|returned|refund|failed|فشل/.test(name) || /chargeback|returned|refund|failed/.test(text)) return "warn";
  if (/شحن|shipped/.test(name) || /shipped/.test(text)) return "info";
  if (/تجهيز|جاري|معالجة|prepar|process/.test(name) || /prepar|process/.test(text)) return "info";
  return "neutral";
}

/** The gateway names the store's orders are paid with, keyed by payment_code. */
const PAYMENT_LABELS: Record<string, string> = {
  cod: "عند الاستلام",
  thawani: "أونلاين بالبطاقة (تواني)",
  bank_transfer: "تحويل بنكي",
  tap: "بطاقة (Tap)",
};

/**
 * What an order's payment reads as.
 *
 * The code is the fact the store records; the free-text method is often empty
 * on older orders and sometimes carries an <img> from the old store, so it is
 * only the fallback. An unknown code shows as itself rather than as a blank.
 */
export function paymentLabel(code: string, method: string): string {
  const key = (code ?? "").trim().toLowerCase();
  if (key && PAYMENT_LABELS[key]) return PAYMENT_LABELS[key];
  if (key) return key;
  return (method ?? "").trim() || "—";
}

/**
 * The name an order's status shows. Status 0 is the old store's own bucket of
 * orders that never got a status — its admin calls it "missing orders" — and it
 * is named that way instead of reading as an unknown status.
 */
export function statusLabel(statusId: number, name: string): string {
  // The old store wrote 0 for years, and 0 is not a status row: those orders are
  // waiting for a status the store never gave them, so they read as pending.
  if (statusId === 0) return "قيد الانتظار";
  return name || "لم تُحدَّد الحالة";
}

/** A pill for a yes/no flag, such as a product or review being live. */
export function flagTone(on: boolean): Tone {
  return on ? "ok" : "neutral";
}

/**
 * One table, everywhere.
 *
 * Wide: a bordered card with a 44px row, a sticky header and zebra rows.
 * Narrow: the same rows as stacked cards, each cell labelled from its own
 * `data-label`, so nothing has to be read sideways.
 */
export const tableWrap =
  "overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.05)] " +
  "max-md:border-0 max-md:bg-transparent max-md:shadow-none " +
  "[&_table]:w-full [&_table]:text-[13px] " +
  "[&_thead]:max-md:hidden " +
  "md:[&_tbody_tr:nth-child(even)]:bg-canvas/40 " +
  "[&_tbody_tr]:max-md:mb-2 [&_tbody_tr]:max-md:block [&_tbody_tr]:max-md:rounded-[var(--radius-card)] [&_tbody_tr]:max-md:border [&_tbody_tr]:max-md:border-line [&_tbody_tr]:max-md:bg-surface [&_tbody_tr]:max-md:p-3 [&_tbody_tr]:max-md:shadow-[0_1px_2px_rgba(16,24,40,0.05)] " +
  "[&_td]:max-md:block [&_td]:max-md:px-0 [&_td]:max-md:py-1 " +
  "[&_td]:max-md:before:me-2 [&_td]:max-md:before:shrink-0 [&_td]:max-md:before:text-xs [&_td]:max-md:before:text-muted [&_td]:max-md:before:content-[attr(data-label)]";
export const tableHead = "border-b border-line bg-canvas text-[12px] text-muted";
export const th = "px-3 py-2.5 text-start font-medium";
export const td = "h-11 px-3 align-middle";
export const trHover = "transition-colors hover:bg-brand-50/40";

/** A card list for narrow screens: the same row, stacked and labelled. */
export function MobileRow({
  href,
  title,
  right,
  fields,
}: {
  href: string;
  title: ReactNode;
  right?: ReactNode;
  fields: { label: string; value: ReactNode }[];
}) {
  return (
    <li className="rounded-[var(--radius-card)] border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <a href={href} className="min-w-0 text-sm font-medium text-brand-700 hover:underline">
          {title}
        </a>
        {right ? <div className="shrink-0 text-sm font-medium text-ink">{right}</div> : null}
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {fields.map((field) => (
          <div key={field.label} className="flex items-center gap-1.5">
            <dt className="text-muted">{field.label}</dt>
            <dd className="min-w-0 truncate text-ink-soft">{field.value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface px-4 py-10 text-center">
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-[var(--radius-card)] border border-danger-100 bg-danger-100 px-3 py-2 text-sm text-danger-700">
      {children}
    </p>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-[var(--radius-card)] border border-ok-100 bg-ok-100 px-3 py-2 text-sm text-ok-700">
      {children}
    </p>
  );
}

/** Primary and secondary buttons, so one screen never shows two primaries. */
export const btnPrimary =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800";
export const btnSecondary =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm text-ink-soft hover:bg-canvas";
export const btnDanger =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] border border-danger-100 bg-danger-100 px-3 py-2 text-sm font-medium text-danger-700 hover:brightness-95";
export const input =
  "w-full min-w-0 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm placeholder:text-muted";
export const fieldLabel = "text-xs font-medium text-muted";
/** A small action inside a card: the one that acts, and the quiet one beside it. */
export const btnSmall =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] bg-brand-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-brand-800";
export const btnSmallQuiet =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] px-2 py-1.5 text-xs text-muted hover:bg-danger-100 hover:text-danger-700";

/**
 * Old messages carry HTML entities as literal text.
 *
 * `oc_purpletree_vendor_enquiries.message` holds `&quot;Hello…&quot;` in the old rows, and the old admin
 * page printed it unescaped, so the browser turned those entities back into quotes and the admin read
 * real text. Ours prints the stored string as-is, which would show `&quot;` on screen. This decodes the
 * entities for display only: the row itself is never rewritten.
 */
export function decodeEntities(text: string): string {
  const named: Record<string, string> = { quot: '"', amp: "&", lt: "<", gt: ">", apos: "'", nbsp: " " };
  return text.replace(/&(#[xX]?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, code: string) => {
    if (code.startsWith("#")) {
      const hex = code[1] === "x" || code[1] === "X";
      const value = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(value) && value > 0 ? String.fromCodePoint(value) : whole;
    }
    return named[code.toLowerCase()] ?? whole;
  });
}

/**
 * A date as one left-to-right unit.
 *
 * The screens are RTL, and a bare date string inside an RTL cell gets its two halves reordered by the
 * bidi algorithm, which is how «2026-12-14 17:38» came out as «17:38 14-12-2026» on a narrow screen.
 * Isolating the value keeps the store's own order on every width.
 */
export const dateCell = "inline-block whitespace-nowrap tabular-nums";
export const dateBidi = { unicodeBidi: "isolate" } as const;

/**
 * A date as the store records it: the database holds the store's own local
 * time, so it is shown as written and never shifted to another zone.
 */
export function when(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "—";
  return `${value.toISOString().slice(0, 10)} ${value.toISOString().slice(11, 16)}`;
}
