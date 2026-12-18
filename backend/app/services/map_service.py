"""Business logic for map snapshots, ETag caching, period comparison, details, and search."""

from __future__ import annotations

import time
from collections import OrderedDict
from typing import Any

from fastapi import HTTPException, status

from app.core.sanitize import sanitize_markdown
from app.repositories.map_repository import MapRepository
from app.schemas.map import (
    CauseEffectLinkPublic,
    CompareStateChange,
    CompareSummary,
    EventDetailResponse,
    EventParticipantPublic,
    GeoJSONFeature,
    GeoJSONFeatureCollection,
    MapCompareResponse,
    RulerPublic,
    SearchResponse,
    SearchResultItem,
    StateDetailResponse,
    StateEventBrief,
    TimelineMarkerItem,
    TimelineMarkersResponse,
    parse_bbox,
)

DEFAULT_TIMELINE_MARKERS: list[dict[str, Any]] = [
    {
        "year": 1204,
        "label": "IV. Haçlı Seferi",
        "event_slug": None,
        "importance_level": 5,
    },
    {
        "year": 1243,
        "label": "Kösedağ Muharebesi",
        "event_slug": "kosedag-muharebesi-1243",
        "importance_level": 5,
    },
    {
        "year": 1299,
        "label": "Osmanlı Beyliği'nin Kuruluşu",
        "event_slug": "osmanli-kurulus-sogut-1299",
        "importance_level": 5,
    },
    {
        "year": 1402,
        "label": "Ankara Muharebesi",
        "event_slug": "ankara-muharebesi-1402",
        "importance_level": 5,
    },
    {
        "year": 1453,
        "label": "İstanbul'un Fethi",
        "event_slug": "istanbulun-fethi-1453",
        "importance_level": 5,
    },
    {
        "year": 1517,
        "label": "Ridaniye ve Memlük Seferi",
        "event_slug": "ridaniye-muharebesi-1517",
        "importance_level": 5,
    },
    {
        "year": 1526,
        "label": "Mohaç Meydan Muharebesi",
        "event_slug": "mohac-muharebesi-1526",
        "importance_level": 5,
    },
    {
        "year": 1571,
        "label": "İnebahtı Deniz Savaşı",
        "event_slug": "inebahti-deniz-savasi-1571",
        "importance_level": 4,
    },
    {
        "year": 1683,
        "label": "II. Viyana Kuşatması",
        "event_slug": "ikinci-viyana-kusatmasi-1683",
        "importance_level": 5,
    },
    {
        "year": 1699,
        "label": "Karlofça Antlaşması",
        "event_slug": "karlofca-antlasmasi-1699",
        "importance_level": 5,
    },
]


def zoom_to_tolerance(zoom: int) -> float:
    """Map Leaflet zoom level to ST_SimplifyPreserveTopology tolerance in degrees."""
    if zoom <= 4:
        return 0.08
    if zoom <= 6:
        return 0.03
    return 0.008


class SnapshotTTLCache:
    """Bounded in-memory TTL cache for map snapshot GeoJSON payloads."""

    def __init__(self, ttl_seconds: int = 300, max_entries: int = 256) -> None:
        self._ttl_seconds = ttl_seconds
        self._max_entries = max_entries
        self._store: OrderedDict[str, tuple[float, GeoJSONFeatureCollection]] = OrderedDict()
        self.data_version: str = "v1"

    def get(self, key: str) -> GeoJSONFeatureCollection | None:
        entry = self._store.get(key)
        if entry is None:
            return None
        expires_at, payload = entry
        if time.monotonic() >= expires_at:
            self._store.pop(key, None)
            return None
        self._store.move_to_end(key)
        return payload

    def set(self, key: str, payload: GeoJSONFeatureCollection) -> None:
        if key in self._store:
            self._store.move_to_end(key)
        self._store[key] = (time.monotonic() + self._ttl_seconds, payload)
        while len(self._store) > self._max_entries:
            self._store.popitem(last=False)

    def invalidate(self, new_version: str | None = None) -> None:
        """Clear cached snapshots and bump data_version after data mutations."""
        self._store.clear()
        if new_version:
            self.data_version = new_version
        else:
            current_num = int(self.data_version.lstrip("v") or "1")
            self.data_version = f"v{current_num + 1}"


snapshot_cache = SnapshotTTLCache(ttl_seconds=300, max_entries=256)


def build_snapshot_etag(
    *,
    year: int,
    zoom: int,
    include_routes: bool,
    window: int,
    bbox: str | None,
    data_version: str,
) -> str:
    """Build deterministic quoted ETag for snapshot caching."""
    routes_flag = "1" if include_routes else "0"
    bbox_part = bbox if bbox else "all"
    return f'"{year}:{zoom}:{routes_flag}:{window}:{bbox_part}:{data_version}"'


def etag_matches(if_none_match: str | None, etag: str) -> bool:
    """Compare HTTP If-None-Match header against current ETag (supports weak/comma lists)."""
    if not if_none_match:
        return False
    target = etag.strip().removeprefix("W/").strip('"')
    for candidate in if_none_match.split(","):
        cleaned = candidate.strip()
        if cleaned == "*":
            return True
        if cleaned.removeprefix("W/").strip('"') == target:
            return True
    return False


class MapService:
    """Service layer orchestrating spatial snapshots, comparisons, details, and search."""

    def __init__(self, repo: MapRepository, cache: SnapshotTTLCache | None = None) -> None:
        self._repo = repo
        self._cache = cache or snapshot_cache

    def current_etag(
        self,
        *,
        year: int,
        zoom: int,
        include_routes: bool,
        window: int,
        bbox: str | None,
    ) -> str:
        """Return the deterministic ETag for the requested snapshot parameters."""
        return build_snapshot_etag(
            year=year,
            zoom=zoom,
            include_routes=include_routes,
            window=window,
            bbox=bbox,
            data_version=self._cache.data_version,
        )

    async def get_snapshot(
        self,
        *,
        year: int,
        zoom: int = 5,
        bbox: str | None = None,
        include_routes: bool = True,
        window: int = 10,
    ) -> tuple[GeoJSONFeatureCollection, str]:
        """Build or return cached GeoJSON FeatureCollection for the given year & zoom."""
        etag = self.current_etag(
            year=year,
            zoom=zoom,
            include_routes=include_routes,
            window=window,
            bbox=bbox,
        )
        cached = self._cache.get(etag)
        if cached is not None:
            return cached, etag

        parsed_bbox = parse_bbox(bbox) if bbox else None
        tolerance = zoom_to_tolerance(zoom)

        borders = await self._repo.get_borders_for_year(
            year=year,
            tolerance=tolerance,
            bbox=parsed_bbox,
        )
        events = await self._repo.get_events_for_year_window(
            year=year,
            window=window,
            bbox=parsed_bbox,
        )
        routes = (
            await self._repo.get_routes_for_year(
                year=year,
                tolerance=tolerance,
                bbox=parsed_bbox,
            )
            if include_routes
            else []
        )

        features: list[GeoJSONFeature] = []
        for border in borders:
            features.append(
                GeoJSONFeature(
                    id=f"border:{border['border_id']}",
                    geometry=border["geometry"],
                    properties={
                        "feature_kind": "border",
                        "border_id": border["border_id"],
                        "state_id": border["state_id"],
                        "state_name": border["state_name"],
                        "state_slug": border["state_slug"],
                        "color_hex": border["color_hex"],
                        "capital_name": border["capital_name"],
                        "region_tag": border["region_tag"],
                        "area_km2": border["area_km2"],
                        "valid_from_year": border["valid_from_year"],
                        "valid_to_year": border["valid_to_year"],
                    },
                )
            )

        for route in routes:
            features.append(
                GeoJSONFeature(
                    id=f"route:{route['route_id']}",
                    geometry=route["geometry"],
                    properties={
                        "feature_kind": "route",
                        "route_id": route["route_id"],
                        "name": route["name"],
                        "route_type": route["route_type"],
                        "color_hex": route["color_hex"],
                        "state_id": route["state_id"],
                        "summary": route["summary"],
                        "valid_from_year": route["valid_from_year"],
                        "valid_to_year": route["valid_to_year"],
                    },
                )
            )

        for event in events:
            features.append(
                GeoJSONFeature(
                    id=f"event:{event['event_id']}",
                    geometry=event["geometry"],
                    properties={
                        "feature_kind": "event",
                        "event_id": event["event_id"],
                        "title": event["title"],
                        "slug": event["slug"],
                        "event_year": event["event_year"],
                        "event_date_label": event["event_date_label"],
                        "event_type": event["event_type"],
                        "summary": event["summary"],
                        "importance_level": event["importance_level"],
                    },
                )
            )

        collection = GeoJSONFeatureCollection(
            features=features,
            metadata={
                "year": year,
                "zoom": zoom,
                "tolerance": tolerance,
                "window": window,
                "include_routes": include_routes,
                "counts": {
                    "borders": len(borders),
                    "routes": len(routes),
                    "events": len(events),
                },
            },
        )
        self._cache.set(etag, collection)
        return collection, etag

    async def compare_years(
        self,
        *,
        year_a: int,
        year_b: int,
        zoom: int = 5,
    ) -> MapCompareResponse:
        """Compare two historical years: return both border layers and area/state diffs."""
        tolerance = zoom_to_tolerance(zoom)
        borders_a = await self._repo.get_borders_for_year(year=year_a, tolerance=tolerance)
        borders_b = await self._repo.get_borders_for_year(year=year_b, tolerance=tolerance)

        layer_a = GeoJSONFeatureCollection(
            features=[
                GeoJSONFeature(
                    id=f"border:{b['border_id']}",
                    geometry=b["geometry"],
                    properties={
                        "feature_kind": "border",
                        "state_id": b["state_id"],
                        "state_name": b["state_name"],
                        "state_slug": b["state_slug"],
                        "color_hex": b["color_hex"],
                        "area_km2": b["area_km2"],
                    },
                )
                for b in borders_a
            ],
            metadata={"year": year_a, "zoom": zoom, "tolerance": tolerance},
        )
        layer_b = GeoJSONFeatureCollection(
            features=[
                GeoJSONFeature(
                    id=f"border:{b['border_id']}",
                    geometry=b["geometry"],
                    properties={
                        "feature_kind": "border",
                        "state_id": b["state_id"],
                        "state_name": b["state_name"],
                        "state_slug": b["state_slug"],
                        "color_hex": b["color_hex"],
                        "area_km2": b["area_km2"],
                    },
                )
                for b in borders_b
            ],
            metadata={"year": year_b, "zoom": zoom, "tolerance": tolerance},
        )

        states_a: dict[str, dict[str, Any]] = {}
        for b in borders_a:
            slug = b["state_slug"]
            if slug not in states_a:
                states_a[slug] = {
                    "state_id": b["state_id"],
                    "state_name": b["state_name"],
                    "state_slug": slug,
                    "color_hex": b["color_hex"],
                    "area_km2": 0.0,
                }
            states_a[slug]["area_km2"] += float(b["area_km2"] or 0.0)

        states_b: dict[str, dict[str, Any]] = {}
        for b in borders_b:
            slug = b["state_slug"]
            if slug not in states_b:
                states_b[slug] = {
                    "state_id": b["state_id"],
                    "state_name": b["state_name"],
                    "state_slug": slug,
                    "color_hex": b["color_hex"],
                    "area_km2": 0.0,
                }
            states_b[slug]["area_km2"] += float(b["area_km2"] or 0.0)

        all_slugs = sorted(set(states_a.keys()) | set(states_b.keys()))
        newly_founded: list[str] = []
        dissolved: list[str] = []
        persisting: list[str] = []
        state_changes: list[CompareStateChange] = []

        for slug in all_slugs:
            info_a = states_a.get(slug)
            info_b = states_b.get(slug)
            area_a = round(info_a["area_km2"], 2) if info_a else 0.0
            area_b = round(info_b["area_km2"], 2) if info_b else 0.0
            diff = round(area_b - area_a, 2)
            meta = info_b or info_a
            assert meta is not None

            if info_a is None and info_b is not None:
                change_status = "founded"
                newly_founded.append(meta["state_name"])
            elif info_a is not None and info_b is None:
                change_status = "dissolved"
                dissolved.append(meta["state_name"])
            else:
                persisting.append(meta["state_name"])
                if diff > 0:
                    change_status = "expanded"
                elif diff < 0:
                    change_status = "contracted"
                else:
                    change_status = "unchanged"

            state_changes.append(
                CompareStateChange(
                    state_id=meta["state_id"],
                    state_name=meta["state_name"],
                    state_slug=slug,
                    color_hex=meta["color_hex"],
                    area_a_km2=area_a,
                    area_b_km2=area_b,
                    area_diff_km2=diff,
                    status=change_status,
                )
            )

        total_a = round(sum(s["area_km2"] for s in states_a.values()), 2)
        total_b = round(sum(s["area_km2"] for s in states_b.values()), 2)

        return MapCompareResponse(
            year_a=year_a,
            year_b=year_b,
            zoom=zoom,
            layer_a=layer_a,
            layer_b=layer_b,
            summary=CompareSummary(
                newly_founded=newly_founded,
                dissolved=dissolved,
                persisting=persisting,
                total_area_a_km2=total_a,
                total_area_b_km2=total_b,
                total_area_diff_km2=round(total_b - total_a, 2),
                state_changes=state_changes,
            ),
        )

    async def get_state_detail(
        self,
        *,
        identifier: str,
        year: int | None = None,
    ) -> StateDetailResponse:
        """Return state metadata, active ruler for queried year, ruler chronology, and events."""
        raw = await self._repo.get_state_detail(identifier)
        if raw is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Devlet kaydı bulunamadı.",
            )

        rulers = [RulerPublic(**r) for r in raw["rulers"]]
        active_ruler: RulerPublic | None = None
        if year is not None:
            for ruler in rulers:
                if ruler.reign_start_year <= year <= ruler.reign_end_year:
                    active_ruler = ruler
                    break

        return StateDetailResponse(
            id=raw["id"],
            name=raw["name"],
            slug=raw["slug"],
            short_summary=raw["short_summary"],
            full_description=sanitize_markdown(raw["full_description"]),
            capital_name=raw["capital_name"],
            founding_year=raw["founding_year"],
            dissolution_year=raw["dissolution_year"],
            color_hex=raw["color_hex"],
            region_tag=raw["region_tag"],
            queried_year=year,
            active_ruler=active_ruler,
            rulers=rulers,
            events=[StateEventBrief(**ev) for ev in raw["events"]],
        )

    async def get_event_detail(self, *, identifier: str) -> EventDetailResponse:
        """Return event detail with sanitized Markdown, participants, and cause-effect links."""
        raw = await self._repo.get_event_detail(identifier)
        if raw is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Olay kaydı bulunamadı.",
            )

        return EventDetailResponse(
            id=raw["id"],
            title=raw["title"],
            slug=raw["slug"],
            event_year=raw["event_year"],
            event_date_label=raw["event_date_label"],
            event_type=raw["event_type"],
            summary=raw["summary"],
            detail_md=sanitize_markdown(raw["detail_md"]),
            importance_level=raw["importance_level"],
            lon=raw["lon"],
            lat=raw["lat"],
            participants=[EventParticipantPublic(**p) for p in raw["participants"]],
            causes=[CauseEffectLinkPublic(**c) for c in raw["causes"]],
            effects=[CauseEffectLinkPublic(**e) for e in raw["effects"]],
        )

    async def search(self, *, query: str, limit: int = 20) -> SearchResponse:
        """Run weighted pg_trgm + ILIKE search across states, rulers, events, and StoryMaps."""
        cleaned_query = query.strip()
        if len(cleaned_query) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Arama sorgusu en az 2 karakter olmalıdır.",
            )
        rows = await self._repo.search_all(query=cleaned_query, limit=limit)
        items = [SearchResultItem(**row) for row in rows]
        return SearchResponse(query=cleaned_query, total=len(items), results=items)

    async def get_timeline_markers(self) -> TimelineMarkersResponse:
        """Return critical historical milestone years and short labels for the timeline."""
        db_markers = await self._repo.get_timeline_markers()
        by_year: dict[int, TimelineMarkerItem] = {}

        for row in db_markers:
            year = int(row["year"])
            if year not in by_year or row["importance_level"] > by_year[year].importance_level:
                by_year[year] = TimelineMarkerItem(
                    year=year,
                    label=row["label"],
                    event_slug=row.get("event_slug"),
                    importance_level=int(row.get("importance_level", 4)),
                )

        if not by_year:
            for item in DEFAULT_TIMELINE_MARKERS:
                by_year[item["year"]] = TimelineMarkerItem(**item)

        markers = sorted(by_year.values(), key=lambda m: m.year)
        return TimelineMarkersResponse(min_year=1200, max_year=1700, markers=markers)
