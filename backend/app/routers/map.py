"""Spatial map snapshot, comparison, state/event detail, search, and timeline endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import limiter
from app.db.session import get_db
from app.repositories.map_repository import MapRepository
from app.schemas.map import (
    EventDetailResponse,
    GeoJSONFeatureCollection,
    MapCompareParams,
    MapCompareResponse,
    MapSnapshotParams,
    SearchResponse,
    StateDetailResponse,
    TimelineMarkersResponse,
)
from app.services.map_service import MapService, etag_matches

router = APIRouter(tags=["map-and-search"])


def _get_map_service(db: AsyncSession = Depends(get_db)) -> MapService:
    """Dependency factory for MapService."""
    return MapService(MapRepository(db))


@router.get(
    "/map/snapshot",
    response_model=GeoJSONFeatureCollection,
    summary="Yıl ve zoom seviyesine göre GeoJSON harita snapshot'ı",
)
async def get_map_snapshot(
    request: Request,
    response: Response,
    year: int = Query(..., ge=500, le=2100, description="Tarihsel yıl"),
    zoom: int = Query(default=5, ge=1, le=18, description="Harita yakınlaştırma seviyesi"),
    bbox: str | None = Query(
        default=None,
        max_length=100,
        description="Opsiyonel sınırlayıcı kutu: min_lon,min_lat,max_lon,max_lat",
    ),
    include_routes: bool = Query(default=True, description="Aktif rotaları dahil et"),
    window: int = Query(default=10, ge=0, le=100, description="Olay yıl penceresi (+/- yıl)"),
    service: MapService = Depends(_get_map_service),
) -> GeoJSONFeatureCollection | Response:
    """Return zoom-simplified GeoJSON FeatureCollection with ETag & Cache-Control."""
    try:
        params = MapSnapshotParams(
            year=year,
            zoom=zoom,
            bbox=bbox,
            include_routes=include_routes,
            window=window,
        )
    except ValidationError as exc:
        safe_errors = [
            {"loc": list(err["loc"]), "msg": err["msg"], "type": err["type"]}
            for err in exc.errors()
        ]
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=safe_errors,
        ) from exc

    expected_etag = service.current_etag(
        year=params.year,
        zoom=params.zoom,
        include_routes=params.include_routes,
        window=params.window,
        bbox=params.bbox,
    )
    cache_headers = {
        "ETag": expected_etag,
        "Cache-Control": "public, max-age=300",
    }

    if etag_matches(request.headers.get("If-None-Match"), expected_etag):
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=cache_headers)

    payload, etag = await service.get_snapshot(
        year=params.year,
        zoom=params.zoom,
        bbox=params.bbox,
        include_routes=params.include_routes,
        window=params.window,
    )
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = "public, max-age=300"
    return payload


@router.get(
    "/map/compare",
    response_model=MapCompareResponse,
    summary="İki tarihsel yıl arasında sınır ve alan kıyaslaması",
)
async def compare_map_years(
    year_a: int = Query(..., ge=500, le=2100, description="İlk yıl"),
    year_b: int = Query(..., ge=500, le=2100, description="İkinci yıl"),
    zoom: int = Query(default=5, ge=1, le=18, description="Harita yakınlaştırma seviyesi"),
    service: MapService = Depends(_get_map_service),
) -> MapCompareResponse:
    """Return GeoJSON layers and state-level area/status diff between year_a and year_b."""
    params = MapCompareParams(year_a=year_a, year_b=year_b, zoom=zoom)
    return await service.compare_years(
        year_a=params.year_a,
        year_b=params.year_b,
        zoom=params.zoom,
    )


@router.get(
    "/states/{identifier}",
    response_model=StateDetailResponse,
    summary="Devlet detayı, aktif hükümdar ve olaylar",
)
async def get_state_detail(
    identifier: str,
    year: int | None = Query(default=None, ge=500, le=2100, description="Aktif hükümdar yılı"),
    service: MapService = Depends(_get_map_service),
) -> StateDetailResponse:
    """Return state details by slug or UUID, including active ruler for optional year."""
    return await service.get_state_detail(identifier=identifier, year=year)


@router.get(
    "/events/{identifier}",
    response_model=EventDetailResponse,
    summary="Olay detayı, katılımcı devletler ve neden-sonuç bağlantıları",
)
async def get_event_detail(
    identifier: str,
    service: MapService = Depends(_get_map_service),
) -> EventDetailResponse:
    """Return event detail by slug or UUID with sanitized detail_md and links."""
    return await service.get_event_detail(identifier=identifier)


@router.get(
    "/search",
    response_model=SearchResponse,
    summary="pg_trgm destekli küresel hızlı arama (Cmd+K)",
)
@limiter.limit("60/minute")
async def search_entities(
    request: Request,
    q: str = Query(..., min_length=2, max_length=120, description="Arama terimi"),
    limit: int = Query(default=20, ge=1, le=50, description="Maksimum sonuç sayısı"),
    service: MapService = Depends(_get_map_service),
) -> SearchResponse:
    """Weighted pg_trgm + ILIKE search across states, rulers, events, and StoryMaps."""
    return await service.search(query=q, limit=limit)


@router.get(
    "/timeline/markers",
    response_model=TimelineMarkersResponse,
    summary="Zaman çizelgesi kritik tarih işaretçileri",
)
async def get_timeline_markers(
    service: MapService = Depends(_get_map_service),
) -> TimelineMarkersResponse:
    """Return key historical milestone years and short labels."""
    return await service.get_timeline_markers()
