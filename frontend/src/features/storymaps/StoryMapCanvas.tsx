import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GeoJsonObject } from "geojson";
import { Compass } from "lucide-react";
import { resolveEventColor, resolveRouteStyle, resolveStateColor } from "../map/palette";
import { useMapStore } from "../../stores/mapStore";
import type {
  BorderFeatureProperties,
  EventFeatureProperties,
  MapGeoJSONFeature,
  MapGeoJSONFeatureCollection,
  RouteFeatureProperties,
  StoryCameraBBox,
} from "../../types/api";

const INITIAL_CENTER: L.LatLngExpression = [39.5, 32.5];
const INITIAL_ZOOM = 5;
const ARCHIVAL_TILE_URL =
  "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png";
const ARCHIVAL_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

interface StoryMapCanvasProps {
  snapshot: MapGeoJSONFeatureCollection | null;
  cameraBbox: StoryCameraBBox | null;
  focusStateId: string | null;
  focusEventId: string | null;
  targetYear: number;
  isLoading?: boolean;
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

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function StoryMapCanvas({
  snapshot,
  cameraBbox,
  focusStateId,
  focusEventId,
  targetYear,
  isLoading = false,
}: StoryMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const canvasRef = useRef<L.Canvas | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const colorBlindMode = useMapStore((s) => s.colorBlindMode);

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

    L.tileLayer(ARCHIVAL_TILE_URL, {
      attribution: ARCHIVAL_TILE_ATTRIBUTION,
      subdomains: "abcd",
      maxZoom: 18,
    }).addTo(map);

    const canvas = L.canvas({ padding: 0.5 });
    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    canvasRef.current = canvas;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      canvasRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Render snapshot features and focus highlight
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    const canvas = canvasRef.current;
    if (!map || !group || !canvas) return;

    group.clearLayers();

    let fallbackBounds: L.LatLngBounds | null = null;

    if (snapshot) {
      for (const feature of snapshot.features) {
        if (isBorderFeature(feature)) {
          const props = feature.properties;
          const isFocused = focusStateId !== null && props.state_id === focusStateId;
          const fillColor = resolveStateColor(props.state_slug, props.color_hex, colorBlindMode);

          const layer = L.geoJSON(feature as unknown as GeoJsonObject, {
            style: () => ({
              renderer: canvas,
              color: isFocused ? "#8B2635" : fillColor,
              weight: isFocused ? 2.5 : 1.2,
              opacity: isFocused ? 0.95 : 0.75,
              fillColor,
              fillOpacity: isFocused ? 0.42 : 0.22,
            }),
          });
          layer.bindTooltip(props.state_name, { sticky: true });
          group.addLayer(layer);

          if (isFocused && !fallbackBounds) {
            const b = layer.getBounds();
            if (b.isValid()) fallbackBounds = b;
          }
        } else if (isRouteFeature(feature)) {
          const props = feature.properties;
          const routeStyle = resolveRouteStyle(props.route_type, props.color_hex, colorBlindMode);
          const routeLayer = L.geoJSON(feature as unknown as GeoJsonObject, {
            style: () => ({
              renderer: canvas,
              color: routeStyle.color,
              weight: 2.25,
              opacity: 0.85,
              dashArray: routeStyle.dashArray,
            }),
          });
          routeLayer.bindTooltip(props.name, { sticky: true });
          group.addLayer(routeLayer);
        } else if (isEventFeature(feature)) {
          const props = feature.properties;
          const coords = feature.geometry.coordinates;
          if (Array.isArray(coords) && coords.length >= 2) {
            const lon = Number(coords[0]);
            const lat = Number(coords[1]);
            if (Number.isFinite(lon) && Number.isFinite(lat)) {
              const isFocused = focusEventId !== null && props.event_id === focusEventId;
              const eventColor = resolveEventColor(props.event_type, colorBlindMode);
              const marker = L.circleMarker([lat, lon], {
                renderer: canvas,
                radius: isFocused ? 9 : 5.5,
                color: "#FBF9F4",
                weight: isFocused ? 2.5 : 1.5,
                fillColor: isFocused ? "#8B2635" : eventColor,
                fillOpacity: 0.95,
              });
              marker.bindTooltip(`${props.title} (${props.event_year})`);
              group.addLayer(marker);

              if (isFocused) {
                fallbackBounds = L.latLngBounds([lat - 1.5, lon - 2], [lat + 1.5, lon + 2]);
              }
            }
          }
        }
      }
    }

    const reduceMotion = prefersReducedMotion();
    if (
      cameraBbox &&
      Number.isFinite(cameraBbox.south) &&
      Number.isFinite(cameraBbox.west) &&
      Number.isFinite(cameraBbox.north) &&
      Number.isFinite(cameraBbox.east)
    ) {
      const bounds = L.latLngBounds(
        [cameraBbox.south, cameraBbox.west],
        [cameraBbox.north, cameraBbox.east],
      );
      if (bounds.isValid()) {
        map.flyToBounds(bounds, {
          padding: [32, 32],
          animate: !reduceMotion,
          duration: reduceMotion ? 0 : 0.85,
        });
      }
    } else if (fallbackBounds && fallbackBounds.isValid()) {
      map.flyToBounds(fallbackBounds, {
        padding: [40, 40],
        animate: !reduceMotion,
        duration: reduceMotion ? 0 : 0.85,
      });
    }
  }, [cameraBbox, colorBlindMode, focusEventId, focusStateId, snapshot]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-hairline bg-surface">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label={`${targetYear} yılı StoryMap haritası`}
      />

      <div className="pointer-events-none absolute left-3 top-3 z-[410] flex items-center gap-2 rounded-md border border-hairline bg-elevated/95 px-3 py-1.5 shadow-sm">
        <Compass className="h-3.5 w-3.5 text-accent-brass" strokeWidth={1.5} />
        <span className="font-mono text-xs font-semibold tabular-nums text-primary">
          {targetYear}
        </span>
        {isLoading && <span className="text-xs text-muted">Yükleniyor…</span>}
      </div>
    </div>
  );
}
