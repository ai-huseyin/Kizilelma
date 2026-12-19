import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, GeoJsonObject, Geometry } from "geojson";
import { Compass, Minus, Plus } from "lucide-react";
import { useMapStore } from "../../stores/mapStore";
import type {
  BorderFeatureProperties,
  EventFeatureProperties,
  MapGeoJSONFeature,
  MapGeoJSONFeatureCollection,
  RouteFeatureProperties,
} from "../../types/api";
import { resolveEventColor, resolveRouteStyle, resolveStateColor } from "./palette";

const INITIAL_CENTER: L.LatLngExpression = [39.5, 32.5];
const INITIAL_ZOOM = 5;
const ARCHIVAL_TILE_URL =
  "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png";
const ARCHIVAL_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

interface AtlasMapProps {
  snapshot: MapGeoJSONFeatureCollection | null;
  compareSnapshot?: MapGeoJSONFeatureCollection | null;
  isLoading?: boolean;
  error?: string | null;
}

function isBorderFeature(
  feature: MapGeoJSONFeature,
): feature is MapGeoJSONFeature & { properties: BorderFeatureProperties } {
  return feature.properties.feature_kind === "border";
}

function isRouteFeature(
  feature: MapGeoJSONFeature,
): feature is MapGeoJSONFeature & { properties: RouteFeatureProperties } {
  return feature.properties.feature_kind === "route";
}

function isEventFeature(
  feature: MapGeoJSONFeature,
): feature is MapGeoJSONFeature & { properties: EventFeatureProperties } {
  return feature.properties.feature_kind === "event";
}

function formatAreaKm2(area: number): string {
  return `${Math.round(area).toLocaleString("tr-TR")} km²`;
}

function escapeTooltipText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function computePolygonLabelCenter(layer: L.Layer): L.LatLng | null {
  if ("getBounds" in layer && typeof layer.getBounds === "function") {
    const bounds = (layer as L.Polygon).getBounds();
    if (bounds.isValid()) {
      return bounds.getCenter();
    }
  }
  return null;
}

export function AtlasMap({
  snapshot,
  compareSnapshot = null,
  isLoading = false,
  error = null,
}: AtlasMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const primaryCanvasRef = useRef<L.Canvas | null>(null);
  const compareCanvasRef = useRef<L.Canvas | null>(null);
  const primaryGroupRef = useRef<L.LayerGroup | null>(null);
  const compareGroupRef = useRef<L.LayerGroup | null>(null);
  const labelsGroupRef = useRef<L.LayerGroup | null>(null);

  const layers = useMapStore((s) => s.layers);
  const colorBlindMode = useMapStore((s) => s.colorBlindMode);
  const selectedStateSlug = useMapStore((s) => s.selectedStateSlug);
  const selectedEventSlug = useMapStore((s) => s.selectedEventSlug);
  const compareYear = useMapStore((s) => s.compareYear);
  const compareSplitPercent = useMapStore((s) => s.compareSplitPercent);
  const setZoom = useMapStore((s) => s.setZoom);
  const selectState = useMapStore((s) => s.selectState);
  const selectEvent = useMapStore((s) => s.selectEvent);

  // Initialize Leaflet map with L.canvas() renderer
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      minZoom: 3,
      maxZoom: 10,
      zoomControl: false,
      preferCanvas: true,
      worldCopyJump: true,
    });

    // Dedicated panes for dual-year comparison curtain
    const primaryPane = map.createPane("primaryAtlasPane");
    primaryPane.style.zIndex = "410";

    const comparePane = map.createPane("compareAtlasPane");
    comparePane.style.zIndex = "420";

    const labelsPane = map.createPane("atlasLabelsPane");
    labelsPane.style.zIndex = "430";
    labelsPane.style.pointerEvents = "none";

    L.tileLayer(ARCHIVAL_TILE_URL, {
      attribution: ARCHIVAL_TILE_ATTRIBUTION,
      subdomains: "abcd",
      maxZoom: 18,
    }).addTo(map);

    L.control
      .scale({
        metric: true,
        imperial: false,
        maxWidth: 120,
        position: "bottomleft",
      })
      .addTo(map);

    const primaryCanvas = L.canvas({ padding: 0.5, pane: "primaryAtlasPane" });
    const compareCanvas = L.canvas({ padding: 0.5, pane: "compareAtlasPane" });

    const primaryGroup = L.layerGroup().addTo(map);
    const compareGroup = L.layerGroup().addTo(map);
    const labelsGroup = L.layerGroup().addTo(map);

    map.on("zoomend", () => {
      setZoom(map.getZoom());
    });

    mapRef.current = map;
    primaryCanvasRef.current = primaryCanvas;
    compareCanvasRef.current = compareCanvas;
    primaryGroupRef.current = primaryGroup;
    compareGroupRef.current = compareGroup;
    labelsGroupRef.current = labelsGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      primaryCanvasRef.current = null;
      compareCanvasRef.current = null;
      primaryGroupRef.current = null;
      compareGroupRef.current = null;
      labelsGroupRef.current = null;
    };
  }, [setZoom]);

  // Apply clip-path to dual panes when compare mode is active
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const primaryPane = map.getPane("primaryAtlasPane");
    const comparePane = map.getPane("compareAtlasPane");
    if (!primaryPane || !comparePane) return;

    if (compareYear !== null) {
      const rightInset = Math.max(0, Math.min(100, 100 - compareSplitPercent));
      const leftInset = Math.max(0, Math.min(100, compareSplitPercent));
      primaryPane.style.clipPath = `inset(0 ${rightInset}% 0 0)`;
      comparePane.style.clipPath = `inset(0 0 0 ${leftInset}%)`;
      comparePane.style.display = "block";
    } else {
      primaryPane.style.clipPath = "none";
      comparePane.style.clipPath = "none";
      comparePane.style.display = "none";
    }
  }, [compareSplitPercent, compareYear]);

  // Render primary snapshot (borders, routes, events, labels) onto L.canvas()
  useEffect(() => {
    const primaryGroup = primaryGroupRef.current;
    const labelsGroup = labelsGroupRef.current;
    const canvas = primaryCanvasRef.current;
    if (!primaryGroup || !labelsGroup || !canvas) return;

    primaryGroup.clearLayers();
    labelsGroup.clearLayers();

    if (!snapshot) return;

    // 1. Borders (MultiPolygon / Polygon)
    if (layers.borders) {
      const borderFeatures = snapshot.features.filter(isBorderFeature);
      for (const feature of borderFeatures) {
        const props = feature.properties;
        const fillColor = resolveStateColor(props.state_slug, props.color_hex, colorBlindMode);
        const isSelected = selectedStateSlug === props.state_slug;

        const baseStyle: L.PathOptions = {
          renderer: canvas,
          color: isSelected ? "#1C1917" : fillColor,
          weight: isSelected ? 2.5 : 1.25,
          opacity: isSelected ? 0.95 : 0.85,
          fillColor,
          fillOpacity: isSelected ? 0.44 : 0.28,
        };

        const geoLayer = L.geoJSON(feature as unknown as GeoJsonObject, {
          pane: "primaryAtlasPane",
          style: () => baseStyle,
          onEachFeature: (_f: Feature<Geometry>, layer: L.Layer) => {
            if (layer instanceof L.Path) {
              layer.bindTooltip(
                `<div class="font-serif font-semibold text-sm">${escapeTooltipText(props.state_name)}</div>` +
                  `<div class="font-mono text-[11px] opacity-80">${escapeTooltipText(formatAreaKm2(props.area_km2))}</div>`,
                {
                  sticky: true,
                  className: "kronoharita-tooltip",
                  direction: "top",
                },
              );

              layer.on("mouseover", () => {
                layer.setStyle({
                  weight: 2.5,
                  fillOpacity: 0.46,
                });
              });

              layer.on("mouseout", () => {
                layer.setStyle(baseStyle);
              });

              layer.on("click", () => {
                selectState(props.state_slug);
              });
            }

            if (layers.labels) {
              const center = computePolygonLabelCenter(layer);
              if (center) {
                const labelMarker = L.marker(center, {
                  pane: "atlasLabelsPane",
                  interactive: false,
                  icon: L.divIcon({
                    className: "kronoharita-state-label",
                    html: `<span>${escapeTooltipText(props.state_name)}</span>`,
                    iconSize: [0, 0],
                  }),
                });
                labelsGroup.addLayer(labelMarker);
              }
            }
          },
        });

        primaryGroup.addLayer(geoLayer);
      }
    }

    // 2. Routes (LineString / MultiLineString)
    if (layers.routes) {
      const routeFeatures = snapshot.features.filter(isRouteFeature);
      for (const feature of routeFeatures) {
        const props = feature.properties;
        const routeStyle = resolveRouteStyle(props.route_type, props.color_hex, colorBlindMode);

        const routeLayer = L.geoJSON(feature as unknown as GeoJsonObject, {
          pane: "primaryAtlasPane",
          style: () => ({
            renderer: canvas,
            color: routeStyle.color,
            weight: 2.25,
            opacity: 0.85,
            dashArray: routeStyle.dashArray,
          }),
          onEachFeature: (_f: Feature<Geometry>, layer: L.Layer) => {
            if (layer instanceof L.Path) {
              layer.bindTooltip(
                `<div class="font-serif font-semibold text-xs">${escapeTooltipText(props.name)}</div>` +
                  `<div class="font-mono text-[10px] opacity-75">${props.valid_from_year}–${props.valid_to_year}</div>`,
                {
                  sticky: true,
                  className: "kronoharita-tooltip",
                },
              );
            }
          },
        });

        primaryGroup.addLayer(routeLayer);
      }
    }

    // 3. Events (Point -> importance-scaled CircleMarker on Canvas)
    if (layers.events) {
      const eventFeatures = snapshot.features.filter(isEventFeature);
      for (const feature of eventFeatures) {
        const props = feature.properties;
        const coords = feature.geometry.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) continue;

        const lon = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;

        const isSelected = selectedEventSlug === props.slug;
        const baseRadius = 4 + Math.max(1, Math.min(5, props.importance_level)) * 1.1;
        const color = resolveEventColor(props.event_type, colorBlindMode);

        const marker = L.circleMarker([lat, lon], {
          renderer: canvas,
          pane: "primaryAtlasPane",
          radius: isSelected ? baseRadius + 2.5 : baseRadius,
          color: isSelected ? "#1C1917" : "#FBF9F4",
          weight: isSelected ? 2.5 : 1.5,
          fillColor: color,
          fillOpacity: 0.92,
        });

        marker.bindTooltip(
          `<div class="font-serif font-semibold text-xs">${escapeTooltipText(props.title)}</div>` +
            `<div class="font-mono text-[10px] opacity-80">${props.event_year}${props.event_date_label ? ` · ${escapeTooltipText(props.event_date_label)}` : ""}</div>`,
          {
            className: "kronoharita-tooltip",
            direction: "top",
          },
        );

        marker.on("mouseover", () => {
          marker.setRadius(baseRadius + 2);
        });

        marker.on("mouseout", () => {
          marker.setRadius(isSelected ? baseRadius + 2.5 : baseRadius);
        });

        marker.on("click", () => {
          selectEvent(props.slug);
        });

        primaryGroup.addLayer(marker);
      }
    }
  }, [
    colorBlindMode,
    layers.borders,
    layers.events,
    layers.labels,
    layers.routes,
    selectEvent,
    selectState,
    selectedEventSlug,
    selectedStateSlug,
    snapshot,
  ]);

  // Render secondary compare snapshot onto compareAtlasPane
  useEffect(() => {
    const compareGroup = compareGroupRef.current;
    const canvas = compareCanvasRef.current;
    if (!compareGroup || !canvas) return;

    compareGroup.clearLayers();
    if (compareYear === null || !compareSnapshot || !layers.borders) {
      return;
    }

    const borderFeatures = compareSnapshot.features.filter(isBorderFeature);
    for (const feature of borderFeatures) {
      const props = feature.properties;
      const fillColor = resolveStateColor(props.state_slug, props.color_hex, colorBlindMode);

      const geoLayer = L.geoJSON(feature as unknown as GeoJsonObject, {
        pane: "compareAtlasPane",
        style: () => ({
          renderer: canvas,
          color: fillColor,
          weight: 1.5,
          opacity: 0.9,
          dashArray: "4 3",
          fillColor,
          fillOpacity: 0.34,
        }),
        onEachFeature: (_f: Feature<Geometry>, layer: L.Layer) => {
          if (layer instanceof L.Path) {
            layer.bindTooltip(
              `<div class="font-serif font-semibold text-sm">${escapeTooltipText(props.state_name)} (${compareYear})</div>` +
                `<div class="font-mono text-[11px] opacity-80">${escapeTooltipText(formatAreaKm2(props.area_km2))}</div>`,
              {
                sticky: true,
                className: "kronoharita-tooltip",
                direction: "top",
              },
            );
            layer.on("click", () => {
              selectState(props.state_slug);
            });
          }
        },
      });

      compareGroup.addLayer(geoLayer);
    }
  }, [colorBlindMode, compareSnapshot, compareYear, layers.borders, selectState]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut();
  };

  const handleResetView = () => {
    mapRef.current?.setView(INITIAL_CENTER, INITIAL_ZOOM, { animate: true });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-canvas">
      <div
        ref={containerRef}
        data-testid="atlas-map-canvas"
        aria-label="Tarihsel interaktif harita"
        className="kronoharita-map h-full w-full"
      />

      {/* Minimal Pusula Gülü & Yakınlaştırma Kontrolleri (Sol Üst) */}
      <div className="pointer-events-auto absolute left-3 top-3 z-[450] flex flex-col gap-1.5">
        <div
          className="flex flex-col overflow-hidden rounded-archival border border-hairline-strong bg-elevated/95 shadow-plate"
          role="group"
          aria-label="Harita yakınlaştırma kontrolleri"
        >
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Haritayı yakınlaştır"
            className="flex h-8 w-8 items-center justify-center border-b border-hairline text-ink-primary transition-colors duration-fast hover:bg-surface"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Haritayı uzaklaştır"
            className="flex h-8 w-8 items-center justify-center border-b border-hairline text-ink-primary transition-colors duration-fast hover:bg-surface"
          >
            <Minus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Harita görünümünü merkeze sıfırla"
            title="Görünümü sıfırla (Kuzey)"
            className="flex h-8 w-8 items-center justify-center text-accent-brass transition-colors duration-fast hover:bg-surface"
          >
            <Compass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Minimal Arşiv Pusula Gülü İmzası */}
        <div
          aria-hidden="true"
          className="hidden h-9 w-9 flex-col items-center justify-center rounded-archival border border-hairline bg-elevated/85 font-mono text-[9px] font-semibold text-ink-muted shadow-plate sm:flex"
        >
          <span className="leading-none text-accent-crimson">K</span>
          <span className="my-0.5 h-2.5 w-px bg-accent-brass/70" />
          <span className="leading-none">G</span>
        </div>
      </div>

      {/* Yükleme veya Hata Durum Şeridi */}
      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-1/2 top-3 z-[460] -translate-x-1/2 rounded-archival border border-hairline-strong bg-elevated/95 px-3 py-1 font-mono text-xs text-ink-secondary shadow-plate tabular-nums"
        >
          Harita katmanı güncelleniyor...
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="absolute left-1/2 top-3 z-[460] -translate-x-1/2 rounded-archival border border-accent-danger/40 bg-elevated/95 px-3 py-1.5 text-xs text-accent-danger shadow-plate"
        >
          {error}
        </div>
      ) : null}
    </div>
  );
}
