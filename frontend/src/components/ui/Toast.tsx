import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { useToastStore, type ToastTone } from "../../stores/toastStore";
import { cn } from "../../lib/cn";

const toneStyles: Record<ToastTone, string> = {
  info: "border-l-accent-navy",
  success: "border-l-accent-olive",
  warning: "border-l-accent-brass",
  error: "border-l-accent-danger",
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  switch (tone) {
    case "success":
      return <CheckCircle2 className="h-4 w-4 text-accent-olive shrink-0" strokeWidth={1.5} />;
    case "warning":
      return <TriangleAlert className="h-4 w-4 text-accent-brass shrink-0" strokeWidth={1.5} />;
    case "error":
      return <AlertCircle className="h-4 w-4 text-accent-danger shrink-0" strokeWidth={1.5} />;
    case "info":
    default:
      return <Info className="h-4 w-4 text-accent-navy shrink-0" strokeWidth={1.5} />;
  }
}

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Bildirimler"
      className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-full max-w-sm flex-col gap-2 md:bottom-5"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            "pointer-events-auto flex items-start gap-3 rounded-folio border border-hairline border-l-4 bg-elevated px-4 py-3 text-ink-primary shadow-drawer",
            toneStyles[toast.tone],
          )}
        >
          <div className="mt-0.5" aria-hidden="true">
            <ToastIcon tone={toast.tone} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink-primary">{toast.title}</p>
            {toast.description ? (
              <p className="mt-0.5 text-xs text-ink-secondary leading-relaxed">
                {toast.description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Bildirimi kapat"
            className="rounded-archival p-1 text-ink-muted hover:bg-surface hover:text-ink-primary"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      ))}
    </div>
  );
}
