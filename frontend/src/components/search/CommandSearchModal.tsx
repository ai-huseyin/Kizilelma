import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  CornerDownLeft,
  Crown,
  Landmark,
  Loader2,
  ScrollText,
  Search,
  X,
} from "lucide-react";
import { searchApi } from "../../lib/api";
import { cn } from "../../lib/cn";
import type { SearchEntityType, SearchResultItem } from "../../types/api";
import { Badge, type BadgeVariant } from "../ui";

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ENTITY_META: Record<
  SearchEntityType,
  { label: string; badgeVariant: BadgeVariant }
> = {
  state: { label: "Devlet", badgeVariant: "crimson" },
  ruler: { label: "Hükümdar", badgeVariant: "brass" },
  event: { label: "Olay", badgeVariant: "navy" },
  story_map: { label: "StoryMap", badgeVariant: "olive" },
};

function EntityIcon({ type }: { type: SearchEntityType }) {
  switch (type) {
    case "state":
      return <Landmark className="h-4 w-4 text-accent-crimson shrink-0" strokeWidth={1.5} />;
    case "ruler":
      return <Crown className="h-4 w-4 text-accent-brass shrink-0" strokeWidth={1.5} />;
    case "event":
      return <ScrollText className="h-4 w-4 text-accent-navy shrink-0" strokeWidth={1.5} />;
    case "story_map":
      return <BookOpen className="h-4 w-4 text-accent-olive shrink-0" strokeWidth={1.5} />;
  }
}

function resolveSearchResultPath(item: SearchResultItem): string {
  const key = encodeURIComponent(item.slug ?? item.id);
  const yearSuffix = item.year !== null ? `&yil=${item.year}` : "";

  switch (item.entity_type) {
    case "state":
      return `/?devlet=${key}${yearSuffix}`;
    case "event":
      return `/?olay=${key}${yearSuffix}`;
    case "ruler":
      return `/?hukumdar=${encodeURIComponent(item.id)}${yearSuffix}`;
    case "story_map":
      return `/storymaps/${key}`;
  }
}

export function CommandSearchModal({ isOpen, onClose }: CommandSearchModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const listboxId = useId();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();

    if (trimmed.length < 2) {
      setResults([]);
      setErrorMessage(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setErrorMessage(null);
      searchApi
        .search(trimmed, 12, controller.signal)
        .then((response) => {
          setResults(response.results);
          setActiveIndex(0);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          setResults([]);
          setErrorMessage("Arama sonuçları alınırken bir hata oluştu.");
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  if (!isOpen) {
    return null;
  }

  const handleSelect = (item: SearchResultItem) => {
    const targetPath = resolveSearchResultPath(item);
    onClose();
    setQuery("");
    navigate(targetPath);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (results.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const selected = results[activeIndex];
      if (selected) {
        handleSelect(selected);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink-primary/40 px-4 pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-folio border border-hairline-strong bg-elevated shadow-drawer">
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <label id={titleId} htmlFor="global-search-input" className="sr-only">
            Küresel tarih araması
          </label>
          <input
            ref={inputRef}
            id="global-search-input"
            type="search"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listboxId}
            aria-activedescendant={
              results[activeIndex] ? `search-option-${results[activeIndex].id}` : undefined
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Devlet, hükümdar, olay veya StoryMap ara... (örn. 1453, Osmanlı)"
            className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          {isLoading ? (
            <Loader2
              className="h-4 w-4 animate-spin text-accent-brass shrink-0"
              strokeWidth={1.5}
              aria-label="Aranıyor"
            />
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Aramayı kapat"
            className="rounded-archival p-1 text-ink-muted hover:bg-surface hover:text-ink-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {errorMessage ? (
            <p role="alert" className="px-3 py-6 text-center text-sm text-accent-danger">
              {errorMessage}
            </p>
          ) : query.trim().length < 2 ? (
            <p className="px-3 py-6 text-center text-xs text-ink-muted">
              Arama başlatmak için en az 2 karakter yazın. Ok tuşlarıyla gezinebilir, Enter ile
              seçebilirsiniz.
            </p>
          ) : !isLoading && results.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-ink-secondary">
              &ldquo;{query.trim()}&rdquo; için arşiv kaydı bulunamadı.
            </p>
          ) : (
            <ul id={listboxId} role="listbox" className="space-y-1">
              {results.map((item, index) => {
                const isSelected = index === activeIndex;
                const meta = ENTITY_META[item.entity_type];
                return (
                  <li
                    key={`${item.entity_type}-${item.id}`}
                    id={`search-option-${item.id}`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => handleSelect(item)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-archival px-3 py-2.5 text-left transition-colors duration-fast",
                        isSelected
                          ? "bg-surface text-ink-primary"
                          : "text-ink-secondary hover:bg-surface/60",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <EntityIcon type={item.entity_type} />
                        <div className="min-w-0">
                          <p className="truncate font-serif text-base font-semibold text-ink-primary">
                            {item.title}
                          </p>
                          {item.subtitle ? (
                            <p className="truncate text-xs text-ink-muted">{item.subtitle}</p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {item.year !== null ? (
                          <span className="font-mono text-xs text-ink-secondary tabular-nums">
                            {item.year}
                          </span>
                        ) : null}
                        <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-hairline bg-surface/60 px-4 py-2 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <CornerDownLeft className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            Açmak için Enter
          </span>
          <span className="font-mono tabular-nums">ESC kapatır</span>
        </div>
      </div>
    </div>
  );
}
