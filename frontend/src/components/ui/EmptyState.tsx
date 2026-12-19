import type { ReactNode } from "react";
import { Compass } from "lucide-react";
import { cn } from "../../lib/cn";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-folio border border-dashed border-hairline-strong bg-surface/60 px-6 py-12 text-center",
        className,
      )}
    >
      <div
        className="mb-3 flex h-11 w-11 items-center justify-center rounded-archival border border-hairline bg-elevated text-accent-brass"
        aria-hidden="true"
      >
        {icon ?? <Compass className="h-5 w-5" strokeWidth={1.5} />}
      </div>
      <h3 className="font-serif text-xl font-semibold text-ink-primary">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-ink-secondary leading-relaxed">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
