import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GeoJsonObject } from "geojson";
import { Compass, MapPin } from "lucide-react";
import { resolveStateColor } from "../map/palette";
import { useMapStore } from "../../stores/mapStore";
import type {
  BorderFeatureProperties,
  FocusCoords,
  MapGeoJSONFeature,
  MapGeoJSONFeatureCollection,
  QuizAnswerFeedbackResponse,
} from "../../types/api";

const INITIAL_CENTER: L.LatLngExpression = [39.5, 32.5];
const INITIAL_ZOOM = 5;
const ARCHIVAL_TILE_URL =
  "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png";
const ARCHIVAL_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

interface QuizFeedbackMapProps {
  snapshot: MapGeoJSONFeatureCollection | null;
  interactiveClick: boolean;
  selectedCoords: FocusCoords | null;
  onSelectCoords: (coords: FocusCoords) => void;
  feedback: QuizAnswerFeedbackResponse | null;
  focusYear: number;
}

function isBorderFeature(
  feature: MapGeoJSONFeature,
): feature is MapGeoJSONFeature & { properties: BorderFeatureProperties } {
  return feature.properties.feature_kind === "border";
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function QuizFeedbackMap({
  snapshot,
  interactiveClick,
  selectedCoords,
  onSelectCoords,
  feedback,
  focusYear,
}: QuizFeedbackMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const canvasRef = useRef<L.Canvas | null>(null);
  const bordersGroupRef = useRef<L.LayerGroup | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);
  const colorBlindMode = useMapStore((s) => s.colorBlindMode);

  const onSelectCoordsRef = useRef(onSelectCoords);
  onSelectCoordsRef.current = onSelectCoords;
  const interactiveClickRef = useRef(interactiveClick);
  interactiveClickRef.current = interactiveClick;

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
    const bordersGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    map.on("click", (event: L.LeafletMouseEvent) => {
      if (!interactiveClickRef.current) return;
      onSelectCoordsRef.current({
        lat: Number(event.latlng.lat.toFixed(5)),
        lng: Number(event.latlng.lng.toFixed(5)),
      });
    });

    mapRef.current = map;
    canvasRef.current = canvas;
    bordersGroupRef.current = bordersGroup;
    markersGroupRef.current = markersGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      canvasRef.current = null;
      bordersGroupRef.current = null;
      markersGroupRef.current = null;
    };
  }, []);

  // Render historical borders on canvas
  useEffect(() => {
    const bordersGroup = bordersGroupRef.current;
    const canvas = canvasRef.current;
    if (!bordersGroup || !canvas) return;

    bordersGroup.clearLayers();
    if (!snapshot) return;

    for (const feature of snapshot.features) {
      if (!isBorderFeature(feature)) continue;
      const props = feature.properties;
      const isFocusedState = feedback?.state_id === props.state_id;
      const fillColor = resolveStateColor(props.state_slug, props.color_hex, colorBlindMode);

      L.geoJSON(feature as unknown as GeoJsonObject, {
        style: () => ({
          renderer: canvas,
          color: isFocusedState ? "#8B2635" : fillColor,
          weight: isFocusedState ? 2.5 : 1,
          opacity: isFocusedState ? 0.95 : 0.65,
          fillColor,
          fillOpacity: isFocusedState ? 0.36 : 0.16,
        }),
      }).addTo(bordersGroup);
    }
  }, [colorBlindMode, feedback?.state_id, snapshot]);

  // Render user selection + feedback focus marker & fly camera
  useEffect(() => {
    const map = mapRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    if (selectedCoords) {
      L.circleMarker([selectedCoords.lat, selectedCoords.lng], {
        radius: 7,
        color: "#1C1917",
        weight: 2,
        fillColor: feedback ? (feedback.is_correct ? "#3D6B4F" : "#A63A3A") : "#9A6B2F",
        fillOpacity: 0.9,
      })
        .bindTooltip("Seçtiğiniz Konum", { direction: "top" })
        .addTo(markersGroup);
    }

    if (feedback?.focus_coords) {
      const targetLatLng: L.LatLngExpression = [
        feedback.focus_coords.lat,
        feedback.focus_coords.lng,
      ];

      L.circleMarker(targetLatLng, {
        radius: 9,
        color: "#1C1917",
        weight: 2,
        fillColor: "#3D6B4F",
        fillOpacity: 0.92,
      })
        .bindTooltip(`Doğru Odak (${feedback.focus_year})`, { direction: "top" })
        .addTo(markersGroup);

      if (selectedCoords && !feedback.is_correct) {
        L.polyline(
          [
            [selectedCoords.lat, selectedCoords.lng],
            [feedback.focus_coords.lat, feedback.focus_coords.lng],
          ],
          {
            color: "#A63A3A",
            weight: 2,
            dashArray: "5 5",
          },
        ).addTo(markersGroup);
      }

      if (prefersReducedMotion()) {
        map.setView(targetLatLng, 6, { animate: false });
      } else {
        map.flyTo(targetLatLng, 6, { duration: 0.75 });
      }
    }
  }, [feedback, selectedCoords]);

  return (
    <div className="relative flex h-72 flex-col overflow-hidden rounded-archival border border-hairline bg-surface lg:h-full lg:min-h-[380px]">
      <div className="flex items-center justify-between border-b border-hairline bg-elevated/90 px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-ink-primary">
          <Compass className="h-3.5 w-3.5 text-accent-brass" strokeWidth={1.5} aria-hidden="true" />
          <span>{feedback ? "Harita Geri Bildirim Odağı" : "Kartografik Bağlam"}</span>
        </div>
        <span className="rounded-archival border border-hairline bg-surface px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary">
          {feedback ? feedback.focus_year : focusYear}
        </span>
      </div>

      <div
        ref={containerRef}
        className={`relative flex-1 ${interactiveClick ? "cursor-crosshair" : ""}`}
        aria-label="Sınav haritası"
      />

      {interactiveClick && !feedback ? (
        <div className="flex items-center justify-between border-t border-hairline bg-elevated/95 px-3 py-2 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-accent-crimson" strokeWidth={1.5} aria-hidden="true" />
            {selectedCoords
              ? `İşaretlenen: ${selectedCoords.lat.toFixed(2)}°, ${selectedCoords.lng.toFixed(2)}°`
              : "Harita üzerinde hedef konuma tıklayın"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
