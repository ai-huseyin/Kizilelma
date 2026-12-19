import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "block" | "circle";
}

export function Skeleton({ variant = "block", className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse bg-surface border border-hairline/60",
        variant === "text" && "h-4 w-full rounded-archival",
        variant === "block" && "h-24 w-full rounded-folio",
        variant === "circle" && "h-10 w-10 rounded-full",
        className,
      )}
      {...props}
    />
  );
}
