import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GeoJsonObject } from "geojson";
import { AlertTriangle, CheckCircle2, FileUp, Layers, UploadCloud } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui";
import { ApiError, adminApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import type { BorderValidateResponse } from "../../types/api";

const MAX_GEOJSON_BYTES = 5 * 1024 * 1024; // 5 MB
const INITIAL_CENTER: L.LatLngExpression = [39.0, 35.0];
const INITIAL_ZOOM = 4;
const ARCHIVAL_TILE_URL =
  "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png";
const ARCHIVAL_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

export function GeoJsonStudioTab() {
  const pushToast = useToastStore((s) => s.pushToast);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const previewLayerRef = useRef<L.LayerGroup | null>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSizeBytes, setFileSizeBytes] = useState<number | null>(null);
  const [parsedGeoJson, setParsedGeoJson] = useState<Record<string, unknown> | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [autoFix, setAutoFix] = useState(true);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<BorderValidateResponse | null>(null);

  // Import form fields
  const [stateId, setStateId] = useState("");
  const [validFromYear, setValidFromYear] = useState<number>(1453);
  const [validToYear, setValidToYear] = useState<number>(1566);
  const [sourceNote, setSourceNote] = useState("");
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      minZoom: 2,
      maxZoom: 12,
      preferCanvas: true,
      worldCopyJump: true,
    });

    L.tileLayer(ARCHIVAL_TILE_URL, {
      attribution: ARCHIVAL_TILE_ATTRIBUTION,
      subdomains: "abcd",
      maxZoom: 18,
    }).addTo(map);

    const previewLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    previewLayerRef.current = previewLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      previewLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = previewLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    const preview = validationResult?.preview_geojson;
    if (!preview) return;

    try {
      const layer = L.geoJSON(preview as unknown as GeoJsonObject, {
        style: {
          color: "#8B2635",
          weight: 2,
          fillColor: "#9A6B2F",
          fillOpacity: 0.28,
        },
      }).addTo(group);

      const bounds = layer.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [24, 24] });
      }
    } catch {
      // Ignore malformed preview geometry in test environment
    }
  }, [validationResult]);

  const handleFile = async (file: File) => {
    setClientError(null);
    setValidationResult(null);
    setFileName(file.name);
    setFileSizeBytes(file.size);

    if (file.size > MAX_GEOJSON_BYTES) {
      setParsedGeoJson(null);
      setClientError(
        `Dosya boyutu 5 MB sınırını aşıyor (${(file.size / (1024 * 1024)).toFixed(2)} MB). Lütfen geometriyi basitleştirip tekrar yükleyin.`,
      );
      return;
    }

    try {
      const text = await file.text();
      const json = JSON.parse(text) as unknown;
      if (typeof json !== "object" || json === null || Array.isArray(json)) {
        setParsedGeoJson(null);
        setClientError("Geçersiz GeoJSON yapısı: Kök eleman bir JSON nesnesi olmalıdır.");
        return;
      }
      setParsedGeoJson(json as Record<string, unknown>);
    } catch {
      setParsedGeoJson(null);
      setClientError("Dosya geçerli bir JSON / GeoJSON formatında değil.");
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) {
      void handleFile(dropped);
    }
  };

  const handleValidate = async () => {
    if (!parsedGeoJson) return;
    setValidating(true);
    setClientError(null);
    try {
      const result = await adminApi.validateBorder({
        geojson: parsedGeoJson,
        auto_fix: autoFix,
      });
      setValidationResult(result);
      pushToast({
        title: result.is_valid ? "Geometri Geçerli" : "Geometri Hatası",
        description: result.is_valid
          ? `Alan: ${result.area_km2.toLocaleString("tr-TR")} km²`
          : (result.reason ?? "ST_IsValid doğrulamasından geçemedi."),
        tone: result.is_valid ? "success" : "error",
      });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "GeoJSON doğrulama isteği başarısız.";
      setClientError(message);
    } finally {
      setValidating(false);
    }
  };

  const handleImport = async (event: FormEvent) => {
    event.preventDefault();
    if (!parsedGeoJson) return;
    if (!stateId.trim()) {
      setClientError("İçe aktarma için geçerli bir Devlet UUID (state_id) girmelisiniz.");
      return;
    }
    if (validToYear < validFromYear) {
      setClientError("Bitiş yılı başlangıç yılından küçük olamaz.");
      return;
    }

    setImporting(true);
    setClientError(null);
    try {
      const imported = await adminApi.importBorder({
        state_id: stateId.trim(),
        valid_from_year: validFromYear,
        valid_to_year: validToYear,
        source_note: sourceNote.trim() || null,
        auto_fix: autoFix,
        geojson: parsedGeoJson,
      });
      pushToast({
        title: "Sınır PostGIS'e Kaydedildi",
        description: `Alan: ${imported.area_km2.toLocaleString("tr-TR")} km² (${imported.valid_from_year}–${imported.valid_to_year})`,
        tone: "success",
      });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Sınır veritabanına kaydedilemedi.";
      setClientError(message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle>GeoJSON Sınır Yükle</CardTitle>
            <CardDescription>
              İstemci tarafında 5 MB ve JSON format kontrolü yapılır, ardından PostGIS{" "}
              <code className="font-mono text-xs">ST_IsValid</code> ile doğrulanır.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="flex flex-col items-center justify-center rounded-archival border border-dashed border-hairline-strong bg-surface/60 px-4 py-6 text-center"
            >
              <UploadCloud className="h-8 w-8 text-accent-brass" strokeWidth={1.5} />
              <p className="mt-2 text-sm font-medium text-ink-primary">
                .geojson dosyasını buraya sürükleyin
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">Maksimum dosya boyutu: 5 MB</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".geojson,.json,application/geo+json,application/json"
                aria-label="GeoJSON Dosyası Seç"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                }}
                className="sr-only"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-3"
                leftIcon={<FileUp className="h-4 w-4" strokeWidth={1.5} />}
                onClick={() => fileInputRef.current?.click()}
              >
                Dosya Seç
              </Button>
            </div>

            {fileName ? (
              <div className="flex items-center justify-between rounded-archival border border-hairline bg-surface px-3 py-2 text-xs">
                <span className="truncate font-medium text-ink-primary">{fileName}</span>
                {fileSizeBytes !== null ? (
                  <span className="font-mono text-ink-secondary tabular-nums">
                    {(fileSizeBytes / 1024).toFixed(1)} KB
                  </span>
                ) : null}
              </div>
            ) : null}

            <label className="flex items-center gap-2 text-sm text-ink-primary">
              <input
                type="checkbox"
                checked={autoFix}
                onChange={(e) => setAutoFix(e.target.checked)}
              />
              <span>Geçersiz halkaları ST_MakeValid ile otomatik onar</span>
            </label>

            {clientError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-archival border border-semantic-error/30 bg-semantic-error/10 p-3 text-xs text-semantic-error"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{clientError}</span>
              </div>
            ) : null}

            <Button
              type="button"
              disabled={!parsedGeoJson}
              isLoading={validating}
              onClick={() => void handleValidate()}
              className="w-full"
            >
              PostGIS ile Doğrula ve Önizle
            </Button>
          </CardContent>
        </Card>

        {validationResult ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                {validationResult.is_valid ? (
                  <CheckCircle2 className="h-4 w-4 text-accent-olive" strokeWidth={1.5} />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-semantic-error" strokeWidth={1.5} />
                )}
                Doğrulama Raporu
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant={validationResult.is_valid ? "olive" : "crimson"}>
                  {validationResult.is_valid ? "ST_IsValid: Geçerli" : "Geçersiz Geometri"}
                </Badge>
                {validationResult.was_fixed ? (
                  <Badge variant="brass">ST_MakeValid Uygulandı</Badge>
                ) : null}
                <Badge variant="neutral">{validationResult.geometry_type}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-archival border border-hairline bg-surface p-2.5 text-xs">
                <div>
                  <span className="text-ink-secondary">Alan:</span>{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {validationResult.area_km2.toLocaleString("tr-TR")} km²
                  </span>
                </div>
                <div>
                  <span className="text-ink-secondary">Feature Sayısı:</span>{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {validationResult.feature_count}
                  </span>
                </div>
              </div>

              {validationResult.warnings.length > 0 ? (
                <ul className="list-disc space-y-1 pl-4 text-xs text-accent-brass">
                  {validationResult.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              ) : null}

              {validationResult.is_valid ? (
                <form onSubmit={handleImport} className="space-y-3 border-t border-hairline pt-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Devlet UUID (state_id)</span>
                    <input
                      type="text"
                      value={stateId}
                      onChange={(e) => setStateId(e.target.value)}
                      placeholder="00000000-0000-0000-0000-000000000000"
                      className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-xs"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Başlangıç Yılı</span>
                      <input
                        type="number"
                        value={validFromYear}
                        onChange={(e) => setValidFromYear(Number(e.target.value))}
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Bitiş Yılı</span>
                      <input
                        type="number"
                        value={validToYear}
                        onChange={(e) => setValidToYear(Number(e.target.value))}
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Kaynak Notu</span>
                    <input
                      type="text"
                      value={sourceNote}
                      onChange={(e) => setSourceNote(e.target.value)}
                      placeholder="Örn: 1566 Zigetvar Seferi sonrası sınırlar"
                      className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <Button type="submit" isLoading={importing} className="w-full">
                    PostGIS Veritabanına Kaydet
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <div className="lg:col-span-7">
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-accent-brass" strokeWidth={1.5} />
              Canlı Leaflet Sınır Önizlemesi
            </CardTitle>
            <CardDescription>
              Doğrulanan MultiPolygon sınır geometrisi harita üzerinde otomatik odaklanır.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              ref={mapContainerRef}
              data-testid="geojson-preview-map"
              className="h-[460px] w-full overflow-hidden rounded-archival border border-hairline bg-surface"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
