import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type BadgeVariant = "neutral" | "crimson" | "brass" | "navy" | "olive" | "danger";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "bg-surface text-ink-secondary border-hairline",
  crimson: "bg-accent-crimson/10 text-accent-crimson border-accent-crimson/30",
  brass: "bg-accent-brass/10 text-accent-brass border-accent-brass/30",
  navy: "bg-accent-navy/10 text-accent-navy border-accent-navy/30",
  olive: "bg-accent-olive/10 text-accent-olive border-accent-olive/30",
  danger: "bg-accent-danger/10 text-accent-danger border-accent-danger/30",
};

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-archival border px-2 py-0.5 text-xs font-medium tracking-wide",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
