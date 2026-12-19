"""Admin Studio service: review queue, user management, GeoJSON studio, and bulk export."""

from __future__ import annotations

import math
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status

from app.repositories.admin_repository import AdminRepository
from app.schemas.admin import (
    AdminPendingQuestionItem,
    AdminPendingQuestionListResponse,
    AdminQuestionReviewRequest,
    AdminUserItem,
    AdminUserListResponse,
    AdminUserUpdateRequest,
    BorderImportRequest,
    BorderImportResponse,
    BorderValidateRequest,
    BorderValidateResponse,
    ExportFormatLiteral,
)
from app.services.audit_service import AuditService

MAX_GEOJSON_PAYLOAD_BYTES = 5 * 1024 * 1024  # 5 MB hard limit
_ALLOWED_GEOM_TYPES = frozenset({"Polygon", "MultiPolygon"})


def _validate_ring(
    ring: Any,
    bounds: list[float],
) -> list[list[float]]:
    """Validate a single GeoJSON linear ring and update [min_lng, min_lat, max_lng, max_lat]."""
    if not isinstance(ring, list) or len(ring) < 4:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Her poligon halkası en az 4 koordinat noktası içermelidir.",
        )

    cleaned_ring: list[list[float]] = []
    for coord in ring:
        if not isinstance(coord, list) or len(coord) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Her koordinat [boylam, enlem] biçiminde en az 2 sayı içermelidir.",
            )
        lng_raw, lat_raw = coord[0], coord[1]
        if (
            isinstance(lng_raw, bool)
            or isinstance(lat_raw, bool)
            or not isinstance(lng_raw, (int, float))
            or not isinstance(lat_raw, (int, float))
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Koordinat değerleri sayısal olmalıdır.",
            )
        lng, lat = float(lng_raw), float(lat_raw)
        if not (math.isfinite(lng) and math.isfinite(lat)):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Koordinat değerleri sonlu (finite) olmalıdır.",
            )
        if not (-180.0 <= lng <= 180.0 and -90.0 <= lat <= 90.0):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Koordinat aralığı geçersiz ([{lng}, {lat}]). "
                    "Boylam [-180, 180], enlem [-90, 90] aralığında olmalıdır."
                ),
            )
        bounds[0] = min(bounds[0], lng)
        bounds[1] = min(bounds[1], lat)
        bounds[2] = max(bounds[2], lng)
        bounds[3] = max(bounds[3], lat)
        cleaned_ring.append([lng, lat])

    if cleaned_ring[0] != cleaned_ring[-1]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Poligon halkası kapalı olmalıdır (ilk ve son koordinat eşit olmalı).",
        )
    return cleaned_ring


def _extract_polygon_coords(
    geometry: Any,
    bounds: list[float],
) -> list[list[list[list[float]]]]:
    """Extract and validate Polygon or MultiPolygon coordinates from a GeoJSON geometry object."""
    if not isinstance(geometry, dict):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Geçersiz GeoJSON geometri nesnesi.",
        )

    geom_type = geometry.get("type")
    if geom_type not in _ALLOWED_GEOM_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Desteklenmeyen geometri tipi: '{geom_type}'. "
                "Yalnızca Polygon ve MultiPolygon kabul edilir."
            ),
        )

    coords = geometry.get("coordinates")
    if not isinstance(coords, list) or not coords:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Geometri koordinat listesi boş olamaz.",
        )

    polygons: list[list[list[list[float]]]] = []
    if geom_type == "Polygon":
        polygons.append([_validate_ring(ring, bounds) for ring in coords])
    else:
        for poly in coords:
            if not isinstance(poly, list) or not poly:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="MultiPolygon içinde boş poligon tanımı olamaz.",
                )
            polygons.append([_validate_ring(ring, bounds) for ring in poly])

    return polygons


def normalize_border_geojson(
    geojson: dict[str, Any],
) -> tuple[dict[str, Any], int, list[float]]:
    """Validate GeoJSON schema and normalize Polygon/Feature collections into MultiPolygon."""
    if not isinstance(geojson, dict):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="GeoJSON verisi geçerli bir JSON nesnesi olmalıdır.",
        )

    root_type = geojson.get("type")
    bounds = [180.0, 90.0, -180.0, -90.0]
    all_polygons: list[list[list[list[float]]]] = []
    feature_count = 0

    if root_type in _ALLOWED_GEOM_TYPES:
        all_polygons.extend(_extract_polygon_coords(geojson, bounds))
        feature_count = 1
    elif root_type == "Feature":
        all_polygons.extend(_extract_polygon_coords(geojson.get("geometry"), bounds))
        feature_count = 1
    elif root_type == "FeatureCollection":
        features = geojson.get("features")
        if not isinstance(features, list) or not features:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="FeatureCollection en az bir özellik (feature) içermelidir.",
            )
        for feature in features:
            if not isinstance(feature, dict) or feature.get("type") != "Feature":
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="FeatureCollection içindeki her öğe geçerli bir Feature olmalıdır.",
                )
            all_polygons.extend(_extract_polygon_coords(feature.get("geometry"), bounds))
            feature_count += 1
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Desteklenmeyen GeoJSON tipi: '{root_type}'. "
                "Yalnızca Polygon, MultiPolygon, Feature veya FeatureCollection kabul edilir."
            ),
        )

    if not all_polygons:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="GeoJSON içinde geçerli bir poligon bulunamadı.",
        )

    normalized: dict[str, Any] = {
        "type": "MultiPolygon",
        "coordinates": all_polygons,
    }
    bbox = [round(v, 6) for v in bounds]
    return normalized, feature_count, bbox


class AdminService:
    """Core administrative workflows with mandatory audit trail recording."""

    def __init__(self, repo: AdminRepository, audit: AuditService) -> None:
        self._repo = repo
        self._audit = audit

    # ------------------------------------------------------------------
    # 8.2 Question Review Queue
    # ------------------------------------------------------------------

    async def list_pending_questions(
        self,
        *,
        page: int = 1,
        page_size: int = 20,
    ) -> AdminPendingQuestionListResponse:
        total, rows = await self._repo.list_pending_questions(page=page, page_size=page_size)
        return AdminPendingQuestionListResponse(
            total=total,
            page=page,
            page_size=page_size,
            items=[AdminPendingQuestionItem.model_validate(q) for q in rows],
        )

    async def review_question(
        self,
        *,
        question_id: uuid.UUID,
        payload: AdminQuestionReviewRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> AdminPendingQuestionItem:
        question = await self._repo.get_question_by_id(question_id)
        if question is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="İncelenecek soru bulunamadı.",
            )

        if payload.decision == "rejected" and not (
            payload.review_note and payload.review_note.strip()
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reddedilen sorular için açıklama (review_note) zorunludur.",
            )

        before = {
            "status": question.status,
            "review_note": question.review_note,
            "approved_by": str(question.approved_by) if question.approved_by else None,
        }
        note = payload.review_note.strip() if payload.review_note else None
        updated = await self._repo.review_question(
            question=question,
            decision=payload.decision,
            review_note=note,
            admin_id=admin_id,
        )
        after = {
            "status": updated.status,
            "review_note": updated.review_note,
            "approved_by": str(updated.approved_by) if updated.approved_by else None,
        }

        await self._audit.record(
            actor_user_id=admin_id,
            action=f"question.{payload.decision}",
            entity_type="question",
            entity_id=updated.id,
            diff_json={"before": before, "after": after},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return AdminPendingQuestionItem.model_validate(updated)

    # ------------------------------------------------------------------
    # 8.3 User Management
    # ------------------------------------------------------------------

    async def list_users(
        self,
        *,
        role: str | None = None,
        is_active: bool | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> AdminUserListResponse:
        total, rows = await self._repo.list_users(
            role=role,
            is_active=is_active,
            search=search,
            page=page,
            page_size=page_size,
        )
        return AdminUserListResponse(
            total=total,
            page=page,
            page_size=page_size,
            items=[AdminUserItem.model_validate(u) for u in rows],
        )

    async def update_user(
        self,
        *,
        user_id: uuid.UUID,
        payload: AdminUserUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> AdminUserItem:
        if user_id == admin_id:
            if payload.role is not None and payload.role != "admin":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Yönetici kendi rolünü düşüremez.",
                )
            if payload.is_active is False:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Yönetici kendi hesabını devre dışı bırakamaz.",
                )

        target_user = await self._repo.get_user_by_id(user_id)
        if target_user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Kullanıcı bulunamadı.",
            )

        before = {"role": target_user.role, "is_active": target_user.is_active}
        updated = await self._repo.update_user(
            user=target_user,
            role=payload.role,
            is_active=payload.is_active,
        )
        after = {"role": updated.role, "is_active": updated.is_active}

        await self._audit.record(
            actor_user_id=admin_id,
            action="user.update",
            entity_type="user",
            entity_id=updated.id,
            diff_json={"before": before, "after": after},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return AdminUserItem.model_validate(updated)

    # ------------------------------------------------------------------
    # 8.5 GeoJSON Border Validation & Import Studio
    # ------------------------------------------------------------------

    async def validate_border(
        self,
        *,
        payload: BorderValidateRequest,
    ) -> BorderValidateResponse:
        normalized, feature_count, bbox = normalize_border_geojson(payload.geojson)
        pg_result = await self._repo.validate_border_geometry(
            multipolygon_geojson=normalized,
            auto_fix=payload.auto_fix,
        )

        warnings: list[str] = []
        if not pg_result.original_is_valid and not payload.auto_fix:
            warnings.append(
                "Geometri PostGIS ST_IsValid kontrolünden geçemedi. "
                "Otomatik onarım için auto_fix=true (ST_MakeValid) seçeneğini kullanabilirsiniz."
            )
        elif pg_result.was_fixed:
            warnings.append(
                "Bozuk geometri PostGIS ST_MakeValid ile onarıldı; "
                "kaydetmeden önce önizlemeyi inceleyiniz."
            )

        preview_feature = (
            {
                "type": "Feature",
                "properties": {
                    "area_km2": pg_result.area_km2,
                    "is_valid": pg_result.is_valid,
                    "was_fixed": pg_result.was_fixed,
                },
                "geometry": pg_result.normalized_geojson,
            }
            if pg_result.normalized_geojson is not None
            else None
        )

        return BorderValidateResponse(
            is_valid=pg_result.is_valid,
            original_is_valid=pg_result.original_is_valid,
            was_fixed=pg_result.was_fixed,
            reason=pg_result.reason,
            geometry_type="MultiPolygon",
            feature_count=feature_count,
            area_km2=pg_result.area_km2,
            bbox=bbox,
            warnings=warnings,
            preview_geojson=preview_feature,
        )

    async def import_border(
        self,
        *,
        payload: BorderImportRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> BorderImportResponse:
        state = await self._repo.get_state_by_id(payload.state_id)
        if state is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Belirtilen devlet kaydı bulunamadı.",
            )

        normalized, _, _ = normalize_border_geojson(payload.geojson)
        pg_result = await self._repo.validate_border_geometry(
            multipolygon_geojson=normalized,
            auto_fix=payload.auto_fix,
        )

        if not pg_result.is_valid or pg_result.normalized_geojson is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Sınır geometrisi geçersiz: {pg_result.reason or 'ST_IsValid=false'}. "
                    "Onararak içe aktarmak için auto_fix=true kullanın."
                ),
            )

        border = await self._repo.create_border(
            state_id=payload.state_id,
            valid_from_year=payload.valid_from_year,
            valid_to_year=payload.valid_to_year,
            multipolygon_geojson=pg_result.normalized_geojson,
            area_km2=pg_result.area_km2,
            source_note=payload.source_note,
        )

        warnings: list[str] = []
        if pg_result.was_fixed:
            warnings.append("Geometri içe aktarma sırasında ST_MakeValid ile onarıldı.")

        await self._audit.record(
            actor_user_id=admin_id,
            action="border.import",
            entity_type="border",
            entity_id=border.id,
            diff_json={
                "after": {
                    "state_id": str(border.state_id),
                    "valid_from_year": border.valid_from_year,
                    "valid_to_year": border.valid_to_year,
                    "area_km2": pg_result.area_km2,
                    "was_fixed": pg_result.was_fixed,
                    "source_note": border.source_note,
                }
            },
            client_ip=client_ip,
        )
        await self._repo.commit()

        return BorderImportResponse(
            id=border.id,
            state_id=border.state_id,
            valid_from_year=border.valid_from_year,
            valid_to_year=border.valid_to_year,
            area_km2=pg_result.area_km2,
            source_note=border.source_note,
            was_fixed=pg_result.was_fixed,
            warnings=warnings,
            created_at=border.created_at,
        )

    # ------------------------------------------------------------------
    # 8.6 Bulk Export (JSON / GeoJSON)
    # ------------------------------------------------------------------

    async def export_data(
        self,
        *,
        export_format: ExportFormatLiteral,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> tuple[dict[str, Any], str]:
        dataset = await self._repo.export_dataset()
        exported_at = datetime.now(UTC).isoformat()

        if export_format == "geojson":
            features: list[dict[str, Any]] = []
            for border in dataset["borders"]:
                if border["geometry"] is not None:
                    features.append(
                        {
                            "type": "Feature",
                            "id": border["id"],
                            "properties": {
                                "layer": "border",
                                "state_id": border["state_id"],
                                "valid_from_year": border["valid_from_year"],
                                "valid_to_year": border["valid_to_year"],
                                "area_km2": border["area_km2"],
                                "source_note": border["source_note"],
                            },
                            "geometry": border["geometry"],
                        }
                    )
            for event in dataset["events"]:
                if event["geometry"] is not None:
                    features.append(
                        {
                            "type": "Feature",
                            "id": event["id"],
                            "properties": {
                                "layer": "event",
                                "title": event["title"],
                                "slug": event["slug"],
                                "event_year": event["event_year"],
                                "event_type": event["event_type"],
                                "importance_level": event["importance_level"],
                            },
                            "geometry": event["geometry"],
                        }
                    )
            for route in dataset["routes"]:
                if route["geometry"] is not None:
                    features.append(
                        {
                            "type": "Feature",
                            "id": route["id"],
                            "properties": {
                                "layer": "route",
                                "name": route["name"],
                                "route_type": route["route_type"],
                                "valid_from_year": route["valid_from_year"],
                                "valid_to_year": route["valid_to_year"],
                                "state_id": route["state_id"],
                                "color_hex": route["color_hex"],
                            },
                            "geometry": route["geometry"],
                        }
                    )

            payload: dict[str, Any] = {
                "type": "FeatureCollection",
                "metadata": {
                    "exported_at": exported_at,
                    "format": "geojson",
                    "feature_count": len(features),
                },
                "features": features,
            }
            filename = "kronoharita_export.geojson"
        else:
            payload = {
                "exported_at": exported_at,
                "format": "json",
                "counts": {key: len(val) for key, val in dataset.items()},
                "data": dataset,
            }
            filename = "kronoharita_export.json"

        await self._audit.record(
            actor_user_id=admin_id,
            action="system.export",
            entity_type="export",
            entity_id=None,
            diff_json={"format": export_format},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return payload, filename
