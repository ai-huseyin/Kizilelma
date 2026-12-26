import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AtlasMap } from "../features/map/AtlasMap";
import { CompareOverlay } from "../features/map/CompareOverlay";
import { EntityDetailPanel } from "../features/map/EntityDetailPanel";
import { LayerControl } from "../features/map/LayerControl";
import { OfflineAtlasControl } from "../features/map/OfflineAtlasControl";
import { TimelineBar } from "../features/map/TimelineBar";
import { useMapSnapshot } from "../features/map/useMapSnapshot";
import { mapApi } from "../lib/api";
import { CRITICAL_TIMELINE_YEARS, useMapStore } from "../stores/mapStore";

export function AtlasPage() {
  const [searchParams] = useSearchParams();

  const year = useMapStore((s) => s.year);
  const compareYear = useMapStore((s) => s.compareYear);
  const zoom = useMapStore((s) => s.zoom);
  const includeRoutes = useMapStore((s) => s.layers.routes);
  const setYear = useMapStore((s) => s.setYear);
  const selectState = useMapStore((s) => s.selectState);
  const selectEvent = useMapStore((s) => s.selectEvent);

  // Sync deep links from Cmd+K search (?devlet=..., ?olay=..., ?yil=...)
  useEffect(() => {
    const yearParam = searchParams.get("yil");
    const stateParam = searchParams.get("devlet");
    const eventParam = searchParams.get("olay");

    if (yearParam) {
      const parsed = Number(yearParam);
      if (Number.isFinite(parsed)) {
        setYear(parsed);
      }
    }
    if (stateParam) {
      selectState(stateParam);
    } else if (eventParam) {
      selectEvent(eventParam);
    }
  }, [searchParams, selectEvent, selectState, setYear]);

  // Fetch critical timeline markers (falls back gracefully to built-in critical years)
  const markersQuery = useQuery({
    queryKey: ["timeline-markers"],
    queryFn: ({ signal }) => mapApi.getTimelineMarkers(signal),
    staleTime: 30 * 60 * 1000,
    retry: false,
  });

  const criticalYears = useMemo(() => {
    const apiYears = markersQuery.data?.markers.map((m) => m.year);
    return apiYears && apiYears.length > 0 ? apiYears : CRITICAL_TIMELINE_YEARS;
  }, [markersQuery.data]);

  // Primary snapshot with AbortController + debounce + LRU cache + adjacent critical year prefetch
  const {
    snapshot,
    isLoading: isSnapshotLoading,
    error: snapshotError,
  } = useMapSnapshot({
    year,
    zoom,
    includeRoutes,
    criticalYears,
  });

  // Period comparison query when compareYear is active
  const compareQuery = useQuery({
    queryKey: ["map-compare", year, compareYear, zoom],
    queryFn: ({ signal }) => mapApi.compareYears(year, compareYear as number, zoom, signal),
    enabled: compareYear !== null,
    staleTime: 5 * 60 * 1000,
  });

  const activePrimarySnapshot =
    compareYear !== null && compareQuery.data ? compareQuery.data.layer_a : snapshot;
  const activeCompareSnapshot =
    compareYear !== null && compareQuery.data ? compareQuery.data.layer_b : null;

  return (
    <div className="relative h-[calc(100vh-3.5rem-3.5rem)] w-full overflow-hidden bg-canvas md:h-[calc(100vh-3.5rem)]">
      <h1 className="sr-only">KronoHarita — Zaman Çizelgeli İnteraktif Tarih Atlası</h1>

      {/* Ana Leaflet Canvas Harita Motoru */}
      <AtlasMap
        snapshot={activePrimarySnapshot}
        compareSnapshot={activeCompareSnapshot}
        isLoading={isSnapshotLoading || (compareYear !== null && compareQuery.isFetching)}
        error={snapshotError}
      />

      {/* Dönem Kıyaslama Sürüklenebilir Perdesi */}
      <CompareOverlay
        summary={compareQuery.data?.summary ?? null}
        isLoading={compareYear !== null && compareQuery.isFetching}
      />

      {/* Sağ Üst Yüzer Katman ve Çevrimdışı Atlas Kontrolü */}
      <div className="pointer-events-none absolute right-3 top-3 z-[450] flex items-center gap-2">
        <OfflineAtlasControl criticalYears={criticalYears} />
        <LayerControl />
      </div>

      {/* Alt Yüzer Zaman Çizelgesi */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[450] mx-auto max-w-4xl">
        <TimelineBar
          markers={markersQuery.data?.markers}
          className="pointer-events-auto"
        />
      </div>

      {/* Web Sağ Drawer / Mobil 3 Kademeli Bottom Sheet */}
      <EntityDetailPanel />
    </div>
  );
}

export default AtlasPage;
