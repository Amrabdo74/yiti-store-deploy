import { LocaleLink } from "@/lib/i18n/link";
import { cn } from "@/lib/cn";

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: { label: string; href: string };
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div className="space-y-1.5">
        <h2 className="text-xl font-semibold text-ink sm:text-2xl">{title}</h2>
        {description ? <p className="text-sm text-muted">{description}</p> : null}
      </div>
      {action ? (
        <LocaleLink
          href={action.href}
          className="shrink-0 text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
        >
          {action.label}
        </LocaleLink>
      ) : null}
    </div>
  );
}
