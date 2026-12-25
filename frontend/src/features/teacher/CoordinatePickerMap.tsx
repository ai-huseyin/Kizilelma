import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair } from "lucide-react";

const INITIAL_CENTER: L.LatLngExpression = [39.0, 35.0];
const INITIAL_ZOOM = 5;
const ARCHIVAL_TILE_URL =
  "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png";
const ARCHIVAL_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

interface CoordinatePickerMapProps {
  lat: number | null;
  lng: number | null;
  toleranceKm: number;
  onChange: (lat: number, lng: number) => void;
}

export function CoordinatePickerMap({
  lat,
  lng,
  toleranceKm,
  onChange,
}: CoordinatePickerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      minZoom: 2,
      maxZoom: 12,
      zoomControl: true,
      preferCanvas: true,
      worldCopyJump: true,
    });

    L.tileLayer(ARCHIVAL_TILE_URL, {
      attribution: ARCHIVAL_TILE_ATTRIBUTION,
      subdomains: "abcd",
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    map.on("click", (event: L.LeafletMouseEvent) => {
      onChangeRef.current(
        Number(event.latlng.lat.toFixed(5)),
        Number(event.latlng.lng.toFixed(5)),
      );
    });

    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) {
      return;
    }

    const clampedRadiusMeters = Math.max(1000, Math.min(toleranceKm, 2000) * 1000);

    L.circle([lat, lng], {
      radius: clampedRadiusMeters,
      color: "#9A6B2F",
      weight: 1.5,
      dashArray: "4 4",
      fillColor: "#9A6B2F",
      fillOpacity: 0.14,
    }).addTo(group);

    L.circleMarker([lat, lng], {
      radius: 7,
      color: "#8B2635",
      weight: 2,
      fillColor: "#8B2635",
      fillOpacity: 0.9,
    }).addTo(group);
  }, [lat, lng, toleranceKm]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
          <Crosshair className="h-3.5 w-3.5 text-accent-crimson" strokeWidth={1.5} />
          Hedef Konum Seçici (Haritaya tıklayın)
        </span>
        <span className="font-mono tabular-nums">
          {lat !== null && lng !== null
            ? `${lat.toFixed(4)}, ${lng.toFixed(4)} (±${toleranceKm} km)`
            : "Henüz koordinat seçilmedi"}
        </span>
      </div>
      <div
        ref={containerRef}
        data-testid="coordinate-picker-map"
        className="h-64 w-full overflow-hidden rounded-archival border border-hairline bg-surface"
      />
    </div>
  );
}
