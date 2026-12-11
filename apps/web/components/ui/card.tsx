import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border border-line bg-surface",
        "shadow-[0_1px_2px_rgba(27,25,23,0.04)]",
        className,
      )}
      {...props}
    />
  );
}
