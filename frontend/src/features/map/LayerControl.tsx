import { useState } from "react";
import { Eye, Layers, MapPin, Route, Shield, Tag } from "lucide-react";
import { cn } from "../../lib/cn";
import { useMapStore, type MapLayerKey } from "../../stores/mapStore";

interface LayerOption {
  key: MapLayerKey;
  label: string;
  icon: typeof Shield;
}

const LAYER_OPTIONS: readonly LayerOption[] = [
  { key: "borders", label: "Sınırlar", icon: Shield },
  { key: "events", label: "Olaylar", icon: MapPin },
  { key: "routes", label: "Rotalar", icon: Route },
  { key: "labels", label: "Etiketler", icon: Tag },
];

export function LayerControl() {
  const [isOpen, setIsOpen] = useState(false);

  const layers = useMapStore((s) => s.layers);
  const colorBlindMode = useMapStore((s) => s.colorBlindMode);
  const toggleLayer = useMapStore((s) => s.toggleLayer);
  const toggleColorBlindMode = useMapStore((s) => s.toggleColorBlindMode);

  return (
    <div className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Harita katmanlarını ve renk paletini aç"
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-archival border px-2.5 text-xs font-medium shadow-plate transition-colors duration-fast",
          isOpen
            ? "border-accent-brass bg-elevated text-accent-brass"
            : "border-hairline-strong bg-elevated/95 text-ink-primary hover:bg-surface",
        )}
      >
        <Layers className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span className="hidden sm:inline">Katmanlar</span>
      </button>

      {isOpen ? (
        <div
          role="region"
          aria-label="Harita katman kontrolü"
          className="absolute right-0 top-11 z-[470] w-56 rounded-folio border border-hairline-strong bg-elevated p-3 shadow-drawer"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Vektör Katmanları
          </p>
          <div className="mt-2 space-y-1">
            {LAYER_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = layers[option.key];
              return (
                <button
                  key={option.key}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => toggleLayer(option.key)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-archival px-2.5 py-1.5 text-xs font-medium transition-colors duration-fast",
                    active
                      ? "bg-surface text-ink-primary"
                      : "text-ink-muted hover:bg-surface/60 hover:text-ink-secondary",
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    {option.label}
                  </span>
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      active ? "bg-accent-olive" : "bg-hairline-strong",
                    )}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-t border-hairline pt-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={colorBlindMode}
              onClick={toggleColorBlindMode}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-archival border px-2.5 py-1.5 text-xs font-medium transition-colors duration-fast",
                colorBlindMode
                  ? "border-accent-navy bg-accent-navy/10 text-accent-navy"
                  : "border-hairline bg-surface/60 text-ink-secondary hover:text-ink-primary",
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Renk Körlüğü Paleti
              </span>
              <span className="font-mono text-[10px] uppercase tabular-nums">
                {colorBlindMode ? "Açık" : "Kapalı"}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
