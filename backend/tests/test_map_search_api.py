"""Tests for spatial map snapshot, ETag caching, compare, details, search, and timeline."""

from __future__ import annotations

import uuid
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.rate_limit import limiter
from app.main import create_app
from app.routers.map import _get_map_service
from app.services.map_service import MapService, SnapshotTTLCache, zoom_to_tolerance


class FakeMapRepository:
    """In-memory repository simulating PostGIS spatial, detail, and pg_trgm search queries."""

    def __init__(self) -> None:
        self.last_tolerances: list[float] = []
        self.borders: list[dict[str, Any]] = [
            {
                "border_id": str(uuid.uuid4()),
                "state_id": "11111111-1111-1111-1111-111111111111",
                "state_name": "Anadolu Selçuklu Devleti",
                "state_slug": "anadolu-selcuklu",
                "color_hex": "#244C66",
                "capital_name": "Konya",
                "region_tag": "anatolia",
                "valid_from_year": 1200,
                "valid_to_year": 1308,
                "area_km2": 420000.0,
                "geometry": {
                    "type": "MultiPolygon",
                    "coordinates": [
                        [[[29.0, 37.0], [38.0, 37.0], [38.0, 41.0], [29.0, 41.0], [29.0, 37.0]]]
                    ],
                },
            },
            {
                "border_id": str(uuid.uuid4()),
                "state_id": "22222222-2222-2222-2222-222222222222",
                "state_name": "Osmanlı İmparatorluğu",
                "state_slug": "osmanli-imparatorlugu",
                "color_hex": "#8B2635",
                "capital_name": "Söğüt",
                "region_tag": "anatolia",
                "valid_from_year": 1299,
                "valid_to_year": 1452,
                "area_km2": 180000.0,
                "geometry": {
                    "type": "MultiPolygon",
                    "coordinates": [
                        [[[26.0, 38.0], [32.0, 38.0], [32.0, 42.0], [26.0, 42.0], [26.0, 38.0]]]
                    ],
                },
            },
            {
                "border_id": str(uuid.uuid4()),
                "state_id": "22222222-2222-2222-2222-222222222222",
                "state_name": "Osmanlı İmparatorluğu",
                "state_slug": "osmanli-imparatorlugu",
                "color_hex": "#8B2635",
                "capital_name": "İstanbul",
                "region_tag": "anatolia",
                "valid_from_year": 1453,
                "valid_to_year": 1700,
                "area_km2": 1950000.0,
                "geometry": {
                    "type": "MultiPolygon",
                    "coordinates": [
                        [[[18.0, 30.0], [44.0, 30.0], [44.0, 46.0], [18.0, 46.0], [18.0, 30.0]]]
                    ],
                },
            },
        ]
        self.events: list[dict[str, Any]] = [
            {
                "event_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                "title": "Kösedağ Muharebesi",
                "slug": "kosedag-muharebesi-1243",
                "event_year": 1243,
                "event_date_label": "3 Temmuz 1243",
                "event_type": "battle",
                "summary": "Anadolu Selçuklu ile İlhanlılar arasındaki muharebe.",
                "importance_level": 5,
                "geometry": {"type": "Point", "coordinates": [37.98, 40.08]},
            },
            {
                "event_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                "title": "İstanbul'un Fethi",
                "slug": "istanbulun-fethi-1453",
                "event_year": 1453,
                "event_date_label": "29 Mayıs 1453",
                "event_type": "battle",
                "summary": "Fatih Sultan Mehmed'in Konstantinopolis'i fethi.",
                "importance_level": 5,
                "geometry": {"type": "Point", "coordinates": [28.97, 41.01]},
            },
        ]
        self.routes: list[dict[str, Any]] = [
            {
                "route_id": str(uuid.uuid4()),
                "name": "Anadolu İpek Yolu",
                "route_type": "trade",
                "valid_from_year": 1200,
                "valid_to_year": 1600,
                "state_id": None,
                "summary": "Konya-Sivas-Tebriz ticaret hattı.",
                "color_hex": "#9A6B2F",
                "geometry": {"type": "LineString", "coordinates": [[32.48, 37.87], [37.01, 39.75]]},
            }
        ]

    @staticmethod
    def _intersects_bbox(geom: dict[str, Any], bbox: tuple[float, float, float, float]) -> bool:
        min_lon, min_lat, max_lon, max_lat = bbox
        if geom["type"] == "Point":
            lon, lat = geom["coordinates"]
            return min_lon <= lon <= max_lon and min_lat <= lat <= max_lat
        if geom["type"] == "LineString":
            return any(
                min_lon <= x <= max_lon and min_lat <= y <= max_lat
                for x, y in geom["coordinates"]
            )
        coords = geom["coordinates"][0][0]
        xs = [c[0] for c in coords]
        ys = [c[1] for c in coords]
        return not (
            max(xs) < min_lon or min(xs) > max_lon or max(ys) < min_lat or min(ys) > max_lat
        )

    async def get_borders_for_year(
        self,
        *,
        year: int,
        tolerance: float,
        bbox: tuple[float, float, float, float] | None = None,
    ) -> list[dict[str, Any]]:
        self.last_tolerances.append(tolerance)
        items = [b for b in self.borders if b["valid_from_year"] <= year <= b["valid_to_year"]]
        if bbox is not None:
            items = [b for b in items if self._intersects_bbox(b["geometry"], bbox)]
        return items

    async def get_events_for_year_window(
        self,
        *,
        year: int,
        window: int,
        bbox: tuple[float, float, float, float] | None = None,
    ) -> list[dict[str, Any]]:
        items = [e for e in self.events if (year - window) <= e["event_year"] <= (year + window)]
        if bbox is not None:
            items = [e for e in items if self._intersects_bbox(e["geometry"], bbox)]
        return items

    async def get_routes_for_year(
        self,
        *,
        year: int,
        tolerance: float,
        bbox: tuple[float, float, float, float] | None = None,
    ) -> list[dict[str, Any]]:
        items = [r for r in self.routes if r["valid_from_year"] <= year <= r["valid_to_year"]]
        if bbox is not None:
            items = [r for r in items if self._intersects_bbox(r["geometry"], bbox)]
        return items

    async def get_state_detail(self, identifier: str) -> dict[str, Any] | None:
        if identifier not in {"osmanli-imparatorlugu", "22222222-2222-2222-2222-222222222222"}:
            return None
        return {
            "id": "22222222-2222-2222-2222-222222222222",
            "name": "Osmanlı İmparatorluğu",
            "slug": "osmanli-imparatorlugu",
            "short_summary": "1299'da Söğüt'te kurulan cihan imparatorluğu.",
            "full_description": "Tarihsel anlatı <script>alert(1)</script> güvenlidir.",
            "capital_name": "İstanbul",
            "founding_year": 1299,
            "dissolution_year": 1922,
            "color_hex": "#8B2635",
            "region_tag": "anatolia",
            "rulers": [
                {
                    "id": "r1",
                    "name": "II. Mehmed (Fatih)",
                    "title": "Sultan",
                    "reign_start_year": 1451,
                    "reign_end_year": 1481,
                    "biography_summary": "İstanbul'u fetheden padişah.",
                    "portrait_note": None,
                },
                {
                    "id": "r2",
                    "name": "I. Süleyman (Kanunî)",
                    "title": "Sultan",
                    "reign_start_year": 1520,
                    "reign_end_year": 1566,
                    "biography_summary": "En geniş sınırların hükümdarı.",
                    "portrait_note": None,
                },
            ],
            "events": [
                {
                    "id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                    "title": "İstanbul'un Fethi",
                    "slug": "istanbulun-fethi-1453",
                    "event_year": 1453,
                    "event_date_label": "29 Mayıs 1453",
                    "event_type": "battle",
                    "involvement_role": "victor",
                    "importance_level": 5,
                }
            ],
        }

    async def get_event_detail(self, identifier: str) -> dict[str, Any] | None:
        if identifier not in {"istanbulun-fethi-1453", "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"}:
            return None
        return {
            "id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
            "title": "İstanbul'un Fethi",
            "slug": "istanbulun-fethi-1453",
            "event_year": 1453,
            "event_date_label": "29 Mayıs 1453",
            "event_type": "battle",
            "summary": "Fatih Sultan Mehmed tarafından Konstantinopolis'in fethi.",
            "detail_md": (
                "53 günlük kuşatma sonunda şehir fethedildi."
                '<script>alert("xss")</script>'
                '<a href="javascript:evil()">tıkla</a>'
            ),
            "importance_level": 5,
            "lon": 28.97,
            "lat": 41.01,
            "participants": [
                {
                    "state_id": "22222222-2222-2222-2222-222222222222",
                    "state_name": "Osmanlı İmparatorluğu",
                    "state_slug": "osmanli-imparatorlugu",
                    "color_hex": "#8B2635",
                    "involvement_role": "victor",
                }
            ],
            "causes": [
                {
                    "event_id": "c1",
                    "event_title": "Rumeli Hisarı'nın İnşası",
                    "event_slug": "rumeli-hisari-1452",
                    "event_year": 1452,
                    "relation_type": "direct",
                    "explanation": "Boğaz kontrolünü sağladı.",
                    "strength": 5,
                }
            ],
            "effects": [
                {
                    "event_id": "e1",
                    "event_title": "Coğrafi Keşiflerin Hızlanması",
                    "event_slug": "cografi-kesifler",
                    "event_year": 1492,
                    "relation_type": "structural",
                    "explanation": "Ticaret yolları arayışı hızlandı.",
                    "strength": 4,
                }
            ],
        }

    async def search_all(self, *, query: str, limit: int) -> list[dict[str, Any]]:
        q_lower = query.casefold()
        corpus = [
            {
                "entity_type": "event",
                "id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                "title": "İstanbul'un Fethi",
                "subtitle": "Fatih Sultan Mehmed'in Konstantinopolis'i fethi.",
                "slug": "istanbulun-fethi-1453",
                "year": 1453,
                "score": 1.6,
            },
            {
                "entity_type": "state",
                "id": "22222222-2222-2222-2222-222222222222",
                "title": "Osmanlı İmparatorluğu",
                "subtitle": "Söğüt merkezli beylikten cihan devletine.",
                "slug": "osmanli-imparatorlugu",
                "year": 1299,
                "score": 1.45,
            },
            {
                "entity_type": "ruler",
                "id": "r2",
                "title": "I. Süleyman (Kanunî)",
                "subtitle": "Sultan — Osmanlı İmparatorluğu",
                "slug": "osmanli-imparatorlugu",
                "year": 1520,
                "score": 1.35,
            },
            {
                "entity_type": "story_map",
                "id": "s1",
                "title": "Söğüt'ten İstanbul'a Yükseliş",
                "subtitle": "1299-1453 dönem anlatısı",
                "slug": "sogutten-istanbula",
                "year": None,
                "score": 1.2,
            },
        ]
        matched = [
            item
            for item in corpus
            if q_lower in item["title"].casefold()
            or (item["subtitle"] and q_lower in item["subtitle"].casefold())
        ]
        return matched[:limit]

    async def get_timeline_markers(self) -> list[dict[str, Any]]:
        return [
            {
                "year": e["event_year"],
                "label": e["title"],
                "event_slug": e["slug"],
                "importance_level": e["importance_level"],
            }
            for e in self.events
        ]


@pytest.fixture
def map_test_context() -> tuple[Any, FakeMapRepository, SnapshotTTLCache]:
    repo = FakeMapRepository()
    cache = SnapshotTTLCache(ttl_seconds=300, max_entries=64)
    app = create_app()
    app.dependency_overrides[_get_map_service] = lambda: MapService(repo, cache=cache)
    limiter.reset()
    return app, repo, cache


@pytest.mark.asyncio
async def test_snapshot_year_filtering_and_zoom_simplification(
    map_test_context: tuple[Any, FakeMapRepository, SnapshotTTLCache],
) -> None:
    app, repo, _ = map_test_context
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp_1243 = await client.get("/api/v1/map/snapshot", params={"year": 1243, "zoom": 3})
        assert resp_1243.status_code == 200
        data_1243 = resp_1243.json()
        assert data_1243["type"] == "FeatureCollection"
        border_slugs_1243 = [
            f["properties"]["state_slug"]
            for f in data_1243["features"]
            if f["properties"]["feature_kind"] == "border"
        ]
        assert border_slugs_1243 == ["anadolu-selcuklu"]
        assert data_1243["metadata"]["tolerance"] == 0.08
        assert repo.last_tolerances[-1] == 0.08

        resp_1453 = await client.get(
            "/api/v1/map/snapshot",
            params={"year": 1453, "zoom": 6, "include_routes": False},
        )
        assert resp_1453.status_code == 200
        data_1453 = resp_1453.json()
        border_slugs_1453 = [
            f["properties"]["state_slug"]
            for f in data_1453["features"]
            if f["properties"]["feature_kind"] == "border"
        ]
        route_features_1453 = [
            f for f in data_1453["features"] if f["properties"]["feature_kind"] == "route"
        ]
        assert border_slugs_1453 == ["osmanli-imparatorlugu"]
        assert route_features_1453 == []
        assert data_1453["metadata"]["tolerance"] == 0.03

        resp_high_zoom = await client.get("/api/v1/map/snapshot", params={"year": 1453, "zoom": 9})
        assert resp_high_zoom.status_code == 200
        assert resp_high_zoom.json()["metadata"]["tolerance"] == 0.008


def test_zoom_to_tolerance_thresholds() -> None:
    assert zoom_to_tolerance(1) == 0.08
    assert zoom_to_tolerance(4) == 0.08
    assert zoom_to_tolerance(5) == 0.03
    assert zoom_to_tolerance(6) == 0.03
    assert zoom_to_tolerance(7) == 0.008
    assert zoom_to_tolerance(12) == 0.008


@pytest.mark.asyncio
async def test_snapshot_etag_and_304_not_modified(
    map_test_context: tuple[Any, FakeMapRepository, SnapshotTTLCache],
) -> None:
    app, _, _ = map_test_context
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        first = await client.get("/api/v1/map/snapshot", params={"year": 1453, "zoom": 5})
        assert first.status_code == 200
        etag = first.headers.get("etag")
        assert etag is not None
        assert first.headers.get("cache-control") == "public, max-age=300"

        second = await client.get(
            "/api/v1/map/snapshot",
            params={"year": 1453, "zoom": 5},
            headers={"If-None-Match": etag},
        )
        assert second.status_code == 304
        assert second.headers.get("etag") == etag
        assert second.content == b""


@pytest.mark.asyncio
async def test_snapshot_bbox_and_parameter_validation(
    map_test_context: tuple[Any, FakeMapRepository, SnapshotTTLCache],
) -> None:
    app, _, _ = map_test_context
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        ok = await client.get(
            "/api/v1/map/snapshot",
            params={"year": 1453, "zoom": 5, "bbox": "25.0,36.0,35.0,42.5"},
        )
        assert ok.status_code == 200

        bad_year = await client.get("/api/v1/map/snapshot", params={"year": 100})
        assert bad_year.status_code == 422

        bad_bbox = await client.get(
            "/api/v1/map/snapshot",
            params={"year": 1453, "bbox": "40.0,36.0,30.0,42.0"},
        )
        assert bad_bbox.status_code == 422


@pytest.mark.asyncio
async def test_map_compare_diff_and_area_changes(
    map_test_context: tuple[Any, FakeMapRepository, SnapshotTTLCache],
) -> None:
    app, _, _ = map_test_context
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get(
            "/api/v1/map/compare",
            params={"year_a": 1305, "year_b": 1453, "zoom": 4},
        )
        assert resp.status_code == 200
        body = resp.json()
        summary = body["summary"]
        assert "Anadolu Selçuklu Devleti" in summary["dissolved"]
        assert "Osmanlı İmparatorluğu" in summary["persisting"]
        changes = {c["state_slug"]: c for c in summary["state_changes"]}
        assert changes["anadolu-selcuklu"]["status"] == "dissolved"
        assert changes["anadolu-selcuklu"]["area_diff_km2"] == -420000.0
        assert changes["osmanli-imparatorlugu"]["status"] == "expanded"
        assert changes["osmanli-imparatorlugu"]["area_diff_km2"] == 1770000.0


@pytest.mark.asyncio
async def test_state_and_event_details_with_sanitization(
    map_test_context: tuple[Any, FakeMapRepository, SnapshotTTLCache],
) -> None:
    app, _, _ = map_test_context
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        state_resp = await client.get(
            "/api/v1/states/osmanli-imparatorlugu",
            params={"year": 1453},
        )
        assert state_resp.status_code == 200
        state_data = state_resp.json()
        assert state_data["active_ruler"]["name"] == "II. Mehmed (Fatih)"
        assert len(state_data["rulers"]) == 2
        assert "<script>" not in (state_data["full_description"] or "")

        missing_state = await client.get("/api/v1/states/olmayan-devlet")
        assert missing_state.status_code == 404

        event_resp = await client.get("/api/v1/events/istanbulun-fethi-1453")
        assert event_resp.status_code == 200
        event_data = event_resp.json()
        assert "<script>" not in (event_data["detail_md"] or "")
        assert "javascript:" not in (event_data["detail_md"] or "")
        assert len(event_data["participants"]) == 1
        assert len(event_data["causes"]) == 1
        assert len(event_data["effects"]) == 1

        missing_event = await client.get("/api/v1/events/olmayan-olay")
        assert missing_event.status_code == 404


@pytest.mark.asyncio
async def test_turkish_search_rate_limit_and_timeline_markers(
    map_test_context: tuple[Any, FakeMapRepository, SnapshotTTLCache],
) -> None:
    app, _, _ = map_test_context
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        short_q = await client.get("/api/v1/search", params={"q": "a"})
        assert short_q.status_code == 422

        tr_search = await client.get("/api/v1/search", params={"q": "İstanbul"})
        assert tr_search.status_code == 200
        tr_data = tr_search.json()
        assert tr_data["total"] >= 1
        assert tr_data["results"][0]["slug"] == "istanbulun-fethi-1453"

        sogut_search = await client.get("/api/v1/search", params={"q": "Söğüt"})
        assert sogut_search.status_code == 200
        assert sogut_search.json()["total"] >= 1

        markers_resp = await client.get("/api/v1/timeline/markers")
        assert markers_resp.status_code == 200
        markers_data = markers_resp.json()
        assert markers_data["min_year"] == 1200
        assert markers_data["max_year"] == 1700
        years = [m["year"] for m in markers_data["markers"]]
        assert years == [1243, 1453]
