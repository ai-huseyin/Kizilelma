import { useEffect, useMemo, useRef, useState } from "react";
import { mapApi } from "../../lib/api";
import { getOfflineSnapshot } from "../../lib/offlineAtlas";
import { CRITICAL_TIMELINE_YEARS } from "../../stores/mapStore";
import type { MapGeoJSONFeatureCollection } from "../../types/api";

const MAX_CACHE_ENTRIES = 64;
const snapshotMemoryCache = new Map<string, MapGeoJSONFeatureCollection>();

export function buildSnapshotCacheKey(year: number, zoom: number, includeRoutes: boolean): string {
  // Bucket zoom into the 3 server-side tolerance tiers (<=4, <=6, >6) for high cache hit rate
  const zoomBucket = zoom <= 4 ? 4 : zoom <= 6 ? 6 : 8;
  return `${year}:${zoomBucket}:${includeRoutes ? 1 : 0}`;
}

export function getCachedSnapshot(
  year: number,
  zoom: number,
  includeRoutes: boolean,
): MapGeoJSONFeatureCollection | undefined {
  const key = buildSnapshotCacheKey(year, zoom, includeRoutes);
  const existing = snapshotMemoryCache.get(key);
  if (existing) {
    // Refresh LRU position
    snapshotMemoryCache.delete(key);
    snapshotMemoryCache.set(key, existing);
  }
  return existing;
}

export function setCachedSnapshot(
  year: number,
  zoom: number,
  includeRoutes: boolean,
  data: MapGeoJSONFeatureCollection,
): void {
  const key = buildSnapshotCacheKey(year, zoom, includeRoutes);
  if (snapshotMemoryCache.has(key)) {
    snapshotMemoryCache.delete(key);
  }
  snapshotMemoryCache.set(key, data);
  while (snapshotMemoryCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = snapshotMemoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      snapshotMemoryCache.delete(oldestKey);
    } else {
      break;
    }
  }
}

export function clearSnapshotCache(): void {
  snapshotMemoryCache.clear();
}

/**
 * Returns up to 2 adjacent critical years (immediate previous & next) to prefetch
 * in the background for <100ms timeline scrubbing.
 */
export function getNeighborCriticalYears(
  currentYear: number,
  criticalYears: readonly number[] = CRITICAL_TIMELINE_YEARS,
): number[] {
  const sorted = [...criticalYears].sort((a, b) => a - b);
  let prev: number | null = null;
  let next: number | null = null;

  for (const candidate of sorted) {
    if (candidate < currentYear) {
      prev = candidate;
    } else if (candidate > currentYear && next === null) {
      next = candidate;
      break;
    }
  }

  const neighbors: number[] = [];
  if (prev !== null) neighbors.push(prev);
  if (next !== null) neighbors.push(next);
  return neighbors;
}

export interface UseMapSnapshotOptions {
  year: number;
  zoom: number;
  includeRoutes?: boolean;
  debounceMs?: number;
  criticalYears?: readonly number[];
  enabled?: boolean;
}

export interface UseMapSnapshotResult {
  snapshot: MapGeoJSONFeatureCollection | null;
  isLoading: boolean;
  error: string | null;
  fromCache: boolean;
}

export function useMapSnapshot({
  year,
  zoom,
  includeRoutes = true,
  debounceMs = 90,
  criticalYears = CRITICAL_TIMELINE_YEARS,
  enabled = true,
}: UseMapSnapshotOptions): UseMapSnapshotResult {
  const initialCached = useMemo(
    () => (enabled ? getCachedSnapshot(year, zoom, includeRoutes) ?? null : null),
    [enabled, includeRoutes, year, zoom],
  );

  const [snapshot, setSnapshot] = useState<MapGeoJSONFeatureCollection | null>(initialCached);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState<boolean>(initialCached !== null);

  const activeControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    // Immediate cache hit (<100ms, zero network wait)
    const cached = getCachedSnapshot(year, zoom, includeRoutes);
    if (cached) {
      activeControllerRef.current?.abort();
      setSnapshot(cached);
      setIsLoading(false);
      setError(null);
      setFromCache(true);
      return;
    }

    const controller = new AbortController();
    activeControllerRef.current?.abort();
    activeControllerRef.current = controller;

    setFromCache(false);

    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setError(null);

      mapApi
        .getSnapshot({ year, zoom, includeRoutes }, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          setCachedSnapshot(year, zoom, includeRoutes, data);
          setSnapshot(data);
          setError(null);
        })
        .catch(async (err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          if (controller.signal.aborted) return;

          const offlineData = await getOfflineSnapshot(year, zoom, includeRoutes);
          if (controller.signal.aborted) return;
          if (offlineData) {
            setCachedSnapshot(year, zoom, includeRoutes, offlineData);
            setSnapshot(offlineData);
            setFromCache(true);
            setError(null);
            return;
          }

          setError("Harita verileri yüklenirken bir sorun oluştu.");
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [debounceMs, enabled, includeRoutes, year, zoom]);

  // Background prefetch of adjacent critical years
  useEffect(() => {
    if (!enabled || !snapshot) {
      return;
    }

    const neighbors = getNeighborCriticalYears(year, criticalYears).filter(
      (neighborYear) => !getCachedSnapshot(neighborYear, zoom, includeRoutes),
    );

    if (neighbors.length === 0) {
      return;
    }

    const prefetchController = new AbortController();
    const prefetchTimer = window.setTimeout(() => {
      for (const neighborYear of neighbors) {
        mapApi
          .getSnapshot({ year: neighborYear, zoom, includeRoutes }, prefetchController.signal)
          .then((data) => {
            if (!prefetchController.signal.aborted) {
              setCachedSnapshot(neighborYear, zoom, includeRoutes, data);
            }
          })
          .catch(() => {
            // Prefetch failures are non-fatal and silent
          });
      }
    }, 180);

    return () => {
      window.clearTimeout(prefetchTimer);
      prefetchController.abort();
    };
  }, [criticalYears, enabled, includeRoutes, snapshot, year, zoom]);

  return { snapshot, isLoading, error, fromCache };
}
