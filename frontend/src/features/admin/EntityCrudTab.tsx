import { useState, type FormEvent } from "react";
import { BookOpen, Crown, Flag, MapPin, Route as RouteIcon, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui";
import { ApiError, adminApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import type { HistoricalEventType, HistoricalRouteType } from "../../types/api";

type EntityKind = "states" | "rulers" | "events" | "routes" | "story-maps";

const ENTITY_TABS: { id: EntityKind; label: string; icon: typeof Flag }[] = [
  { id: "states", label: "Devletler", icon: Flag },
  { id: "rulers", label: "Hükümdarlar", icon: Crown },
  { id: "events", label: "Olaylar", icon: MapPin },
  { id: "routes", label: "Rotalar", icon: RouteIcon },
  { id: "story-maps", label: "StoryMaps", icon: BookOpen },
];

export function EntityCrudTab() {
  const pushToast = useToastStore((s) => s.pushToast);
  const [entityKind, setEntityKind] = useState<EntityKind>("states");
  const [submitting, setSubmitting] = useState(false);

  // State fields
  const [stateName, setStateName] = useState("");
  const [stateSlug, setStateSlug] = useState("");
  const [stateSummary, setStateSummary] = useState("");
  const [stateCapital, setStateCapital] = useState("");
  const [stateFounding, setStateFounding] = useState(1299);
  const [stateDissolution, setStateDissolution] = useState<string>("1922");
  const [stateColor, setStateColor] = useState("#8B2635");
  const [stateRegion, setStateRegion] = useState("anatolia");

  // Ruler fields
  const [rulerStateId, setRulerStateId] = useState("");
  const [rulerName, setRulerName] = useState("");
  const [rulerTitle, setRulerTitle] = useState("");
  const [rulerStart, setRulerStart] = useState(1451);
  const [rulerEnd, setRulerEnd] = useState(1481);

  // Event fields
  const [eventTitle, setEventTitle] = useState("");
  const [eventSlug, setEventSlug] = useState("");
  const [eventYear, setEventYear] = useState(1453);
  const [eventType, setEventType] = useState<HistoricalEventType>("battle");
  const [eventSummary, setEventSummary] = useState("");
  const [eventLat, setEventLat] = useState(41.0082);
  const [eventLng, setEventLng] = useState(28.9784);
  const [eventImportance, setEventImportance] = useState(5);

  // Route fields
  const [routeName, setRouteName] = useState("");
  const [routeType, setRouteType] = useState<HistoricalRouteType>("trade");
  const [routeFrom, setRouteFrom] = useState(1300);
  const [routeTo, setRouteTo] = useState(1600);
  const [routeCoordsText, setRouteCoordsText] = useState("[[28.97, 41.01], [32.85, 39.93]]");
  const [routeColor, setRouteColor] = useState("#9A6B2F");

  // StoryMap fields
  const [storyTitle, setStoryTitle] = useState("");
  const [storySlug, setStorySlug] = useState("");
  const [storySubtitle, setStorySubtitle] = useState("");
  const [storyEra, setStoryEra] = useState("1453–1566");
  const [storyMinutes, setStoryMinutes] = useState(8);
  const [storyPublished, setStoryPublished] = useState(false);

  // Delete by ID
  const [deleteId, setDeleteId] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleSubmitCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      if (entityKind === "states") {
        const created = await adminApi.createState({
          name: stateName.trim(),
          slug: stateSlug.trim(),
          short_summary: stateSummary.trim(),
          capital_name: stateCapital.trim() || null,
          founding_year: stateFounding,
          dissolution_year: stateDissolution.trim() ? Number(stateDissolution) : null,
          color_hex: stateColor,
          region_tag: stateRegion.trim(),
        });
        pushToast({
          title: "Devlet Oluşturuldu",
          description: `${created.name} (UUID: ${created.id})`,
          tone: "success",
        });
        setStateName("");
        setStateSlug("");
        setStateSummary("");
      } else if (entityKind === "rulers") {
        const created = await adminApi.createRuler({
          state_id: rulerStateId.trim(),
          name: rulerName.trim(),
          title: rulerTitle.trim() || null,
          reign_start_year: rulerStart,
          reign_end_year: rulerEnd,
        });
        pushToast({
          title: "Hükümdar Oluşturuldu",
          description: `${created.name} eklendi.`,
          tone: "success",
        });
        setRulerName("");
        setRulerTitle("");
      } else if (entityKind === "events") {
        const created = await adminApi.createEvent({
          title: eventTitle.trim(),
          slug: eventSlug.trim(),
          event_year: eventYear,
          event_type: eventType,
          summary: eventSummary.trim(),
          latitude: eventLat,
          longitude: eventLng,
          importance_level: eventImportance,
        });
        pushToast({
          title: "Olay Oluşturuldu",
          description: `${created.title} (${created.event_year})`,
          tone: "success",
        });
        setEventTitle("");
        setEventSlug("");
        setEventSummary("");
      } else if (entityKind === "routes") {
        const parsedCoords = JSON.parse(routeCoordsText) as number[][];
        const created = await adminApi.createRoute({
          name: routeName.trim(),
          route_type: routeType,
          valid_from_year: routeFrom,
          valid_to_year: routeTo,
          coordinates: parsedCoords,
          color_hex: routeColor,
        });
        pushToast({
          title: "Rota Oluşturuldu",
          description: `${created.name} eklendi.`,
          tone: "success",
        });
        setRouteName("");
      } else {
        const created = await adminApi.createStoryMap({
          title: storyTitle.trim(),
          slug: storySlug.trim(),
          subtitle: storySubtitle.trim() || null,
          era_label: storyEra.trim() || null,
          estimated_minutes: storyMinutes,
          is_published: storyPublished,
        });
        pushToast({
          title: "StoryMap Oluşturuldu",
          description: `${created.title} (${created.id})`,
          tone: "success",
        });
        setStoryTitle("");
        setStorySlug("");
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof SyntaxError
            ? "Koordinat dizisi geçerli JSON formatında olmalıdır."
            : "Varlık oluşturulamadı.";
      pushToast({ title: "Kayıt Hatası", description: message, tone: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const id = deleteId.trim();
    if (!id) return;
    setDeleting(true);
    try {
      if (entityKind === "states") await adminApi.deleteState(id);
      else if (entityKind === "rulers") await adminApi.deleteRuler(id);
      else if (entityKind === "events") await adminApi.deleteEvent(id);
      else if (entityKind === "routes") await adminApi.deleteRoute(id);
      else await adminApi.deleteStoryMap(id);

      setDeleteId("");
      pushToast({
        title: "Varlık Silindi",
        description: `${id} kalıcı olarak silindi ve denetim günlüğüne işlendi.`,
        tone: "info",
      });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Silme işlemi başarısız.";
      pushToast({ title: "Silme Hatası", description: message, tone: "error" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {ENTITY_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={entityKind === tab.id ? "primary" : "secondary"}
              leftIcon={<Icon className="h-4 w-4" strokeWidth={1.5} />}
              onClick={() => setEntityKind(tab.id)}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>
              Yeni {ENTITY_TABS.find((t) => t.id === entityKind)?.label} Kaydı
            </CardTitle>
            <CardDescription>
              Tüm oluşturma ve silme işlemleri otomatik olarak denetim günlüğüne (audit_logs) yazılır.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitCreate} className="space-y-4">
              {entityKind === "states" ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Devlet Adı</span>
                      <input
                        type="text"
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        placeholder="Osmanlı İmparatorluğu"
                        className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Slug</span>
                      <input
                        type="text"
                        required
                        value={stateSlug}
                        onChange={(e) => setStateSlug(e.target.value)}
                        placeholder="osmanli-imparatorlugu"
                        className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Kısa Özet</span>
                    <input
                      type="text"
                      required
                      value={stateSummary}
                      onChange={(e) => setStateSummary(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Başkent</span>
                      <input
                        type="text"
                        value={stateCapital}
                        onChange={(e) => setStateCapital(e.target.value)}
                        placeholder="Konstantiniyye"
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 text-sm"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Kuruluş</span>
                      <input
                        type="number"
                        value={stateFounding}
                        onChange={(e) => setStateFounding(Number(e.target.value))}
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-sm tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Yıkılış</span>
                      <input
                        type="number"
                        value={stateDissolution}
                        onChange={(e) => setStateDissolution(e.target.value)}
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-sm tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-primary">Bölge / Renk</span>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={stateRegion}
                          onChange={(e) => setStateRegion(e.target.value)}
                          className="w-full rounded-archival border border-hairline bg-elevated px-2 py-1.5 text-xs"
                        />
                        <input
                          type="color"
                          value={stateColor}
                          onChange={(e) => setStateColor(e.target.value)}
                          className="h-8 w-10 rounded-archival border border-hairline bg-elevated"
                        />
                      </div>
                    </label>
                  </div>
                </>
              ) : null}

              {entityKind === "rulers" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs sm:col-span-2">
                    <span className="font-medium text-ink-primary">Devlet UUID (state_id)</span>
                    <input
                      type="text"
                      required
                      value={rulerStateId}
                      onChange={(e) => setRulerStateId(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Hükümdar Adı</span>
                    <input
                      type="text"
                      required
                      value={rulerName}
                      onChange={(e) => setRulerName(e.target.value)}
                      placeholder="II. Mehmed"
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Unvan</span>
                    <input
                      type="text"
                      value={rulerTitle}
                      onChange={(e) => setRulerTitle(e.target.value)}
                      placeholder="Fatih Sultan"
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Saltanat Başlangıcı</span>
                    <input
                      type="number"
                      value={rulerStart}
                      onChange={(e) => setRulerStart(Number(e.target.value))}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Saltanat Bitişi</span>
                    <input
                      type="number"
                      value={rulerEnd}
                      onChange={(e) => setRulerEnd(Number(e.target.value))}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm tabular-nums"
                    />
                  </label>
                </div>
              ) : null}

              {entityKind === "events" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Olay Başlığı</span>
                    <input
                      type="text"
                      required
                      value={eventTitle}
                      onChange={(e) => setEventTitle(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Slug</span>
                    <input
                      type="text"
                      required
                      value={eventSlug}
                      onChange={(e) => setEventSlug(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Yıl</span>
                    <input
                      type="number"
                      value={eventYear}
                      onChange={(e) => setEventYear(Number(e.target.value))}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Tür</span>
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value as HistoricalEventType)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    >
                      <option value="battle">Savaş</option>
                      <option value="treaty">Antlaşma</option>
                      <option value="foundation">Kuruluş</option>
                      <option value="reform">Islahat / Reform</option>
                      <option value="discovery">Keşif</option>
                      <option value="crisis">Kriz</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs sm:col-span-2">
                    <span className="font-medium text-ink-primary">Özet</span>
                    <input
                      type="text"
                      required
                      value={eventSummary}
                      onChange={(e) => setEventSummary(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Enlem / Boylam</span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="0.0001"
                        value={eventLat}
                        onChange={(e) => setEventLat(Number(e.target.value))}
                        className="rounded-archival border border-hairline bg-elevated px-2 py-1.5 font-mono text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        value={eventLng}
                        onChange={(e) => setEventLng(Number(e.target.value))}
                        className="rounded-archival border border-hairline bg-elevated px-2 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Önem Derecesi (1-5)</span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={eventImportance}
                      onChange={(e) => setEventImportance(Number(e.target.value))}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm tabular-nums"
                    />
                  </label>
                </div>
              ) : null}

              {entityKind === "routes" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Rota Adı</span>
                    <input
                      type="text"
                      required
                      value={routeName}
                      onChange={(e) => setRouteName(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Rota Tipi</span>
                    <select
                      value={routeType}
                      onChange={(e) => setRouteType(e.target.value as HistoricalRouteType)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    >
                      <option value="trade">Ticaret</option>
                      <option value="campaign">Sefer</option>
                      <option value="migration">Göç</option>
                      <option value="maritime">Deniz</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Başlangıç / Bitiş Yılı</span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        value={routeFrom}
                        onChange={(e) => setRouteFrom(Number(e.target.value))}
                        className="rounded-archival border border-hairline bg-elevated px-2 py-1.5 font-mono text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        value={routeTo}
                        onChange={(e) => setRouteTo(Number(e.target.value))}
                        className="rounded-archival border border-hairline bg-elevated px-2 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Renk</span>
                    <input
                      type="color"
                      value={routeColor}
                      onChange={(e) => setRouteColor(e.target.value)}
                      className="h-9 w-16 rounded-archival border border-hairline bg-elevated"
                    />
                  </label>
                  <label className="space-y-1 text-xs sm:col-span-2">
                    <span className="font-medium text-ink-primary">
                      Koordinatlar ([[boylam, enlem], ...])
                    </span>
                    <textarea
                      rows={2}
                      value={routeCoordsText}
                      onChange={(e) => setRouteCoordsText(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-xs"
                    />
                  </label>
                </div>
              ) : null}

              {entityKind === "story-maps" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">StoryMap Başlığı</span>
                    <input
                      type="text"
                      required
                      value={storyTitle}
                      onChange={(e) => setStoryTitle(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Slug</span>
                    <input
                      type="text"
                      required
                      value={storySlug}
                      onChange={(e) => setStorySlug(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs sm:col-span-2">
                    <span className="font-medium text-ink-primary">Alt Başlık</span>
                    <input
                      type="text"
                      value={storySubtitle}
                      onChange={(e) => setStorySubtitle(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Dönem Etiketi</span>
                    <input
                      type="text"
                      value={storyEra}
                      onChange={(e) => setStoryEra(e.target.value)}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-primary">Tahmini Süre (dk)</span>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={storyMinutes}
                      onChange={(e) => setStoryMinutes(Number(e.target.value))}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm tabular-nums"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={storyPublished}
                      onChange={(e) => setStoryPublished(e.target.checked)}
                    />
                    <span>Hemen yayınla (is_published)</span>
                  </label>
                </div>
              ) : null}

              <div className="flex justify-end">
                <Button type="submit" isLoading={submitting}>
                  Kaydı Oluştur
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">Varlık Silme</CardTitle>
            <CardDescription>
              Seçili varlık tipinden bir kaydı UUID ile kaldırın.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-ink-primary">Kayıt UUID</span>
              <input
                type="text"
                value={deleteId}
                onChange={(e) => setDeleteId(e.target.value)}
                placeholder="00000000-0000-0000-0000-000000000000"
                className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-2 font-mono text-xs"
              />
            </label>
            <Button
              type="button"
              variant="danger"
              isLoading={deleting}
              disabled={!deleteId.trim()}
              leftIcon={<Trash2 className="h-4 w-4" strokeWidth={1.5} />}
              onClick={() => void handleDelete()}
              className="w-full"
            >
              Kalıcı Olarak Sil
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
