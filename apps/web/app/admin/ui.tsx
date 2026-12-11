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
      <div className="flex min-w-0 items-baseline gap-2">
        <h1 className="text-lg font-semibold leading-tight text-ink">{title}</h1>
        {meta ? <span className="whitespace-nowrap text-xs text-muted">{meta}</span> : null}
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

export function StatusPill({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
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
  if (/مكتمل|تم التسليم|مستلم/.test(name)) return "ok";
  if (/ملغ|مرفوض|مرتجع|فشل/.test(name)) return "danger";
  if (/انتظار|معلق|بانتظار|غير مدفوع/.test(name)) return "warn";
  if (/تجهيز|شحن|جاري|قيد|معالجة/.test(name)) return "info";
  return "neutral";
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

export const tableWrap = "overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface";
export const tableHead = "border-b border-line bg-canvas text-xs text-muted";
export const th = "px-3 py-2 text-start font-medium";
export const td = "px-3 py-2 align-middle";
export const trHover = "hover:bg-canvas";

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
 * A date as the store records it: the database holds the store's own local
 * time, so it is shown as written and never shifted to another zone.
 */
export function when(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "—";
  return `${value.toISOString().slice(0, 10)} ${value.toISOString().slice(11, 16)}`;
}
