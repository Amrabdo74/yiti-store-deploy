import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

export function Input({ className, invalid = false, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        "h-11 w-full rounded-[var(--radius-control)] border bg-surface px-3.5 text-sm text-ink transition-colors",
        "placeholder:text-muted focus:border-brand-500 focus:outline-none",
        invalid ? "border-accent-500" : "border-line-strong hover:border-ink-soft/60",
        "disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted",
        className,
      )}
      {...props}
    />
  );
}
