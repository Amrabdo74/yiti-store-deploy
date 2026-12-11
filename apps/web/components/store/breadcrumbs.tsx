import { LocaleLink } from "@/lib/i18n/link";

export type Crumb = { label: string; href?: string };

/** RTL breadcrumb trail. The last crumb is the current page. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="مسار التصفح">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2">
              {item.href && !isLast ? (
                <LocaleLink href={item.href} className="transition-colors hover:text-brand-800">
                  {item.label}
                </LocaleLink>
              ) : (
                <span className={isLast ? "text-ink-soft" : undefined} aria-current={isLast ? "page" : undefined}>
                  {item.label}
                </span>
              )}
              {!isLast ? <span aria-hidden="true">/</span> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
