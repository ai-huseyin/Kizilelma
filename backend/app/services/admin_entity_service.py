"""Admin Entity CRUD service with markdown sanitization and mandatory audit logging."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import HTTPException, status

from app.core.sanitize import sanitize_markdown
from app.repositories.admin_repository import AdminRepository
from app.schemas.admin import (
    CauseEffectAdminResponse,
    CauseEffectCreateRequest,
    CauseEffectUpdateRequest,
    DeleteResponse,
    EventAdminResponse,
    EventCreateRequest,
    EventUpdateRequest,
    RouteAdminResponse,
    RouteCreateRequest,
    RouteUpdateRequest,
    RulerAdminResponse,
    RulerCreateRequest,
    RulerUpdateRequest,
    StateAdminResponse,
    StateCreateRequest,
    StateUpdateRequest,
    StoryMapAdminResponse,
    StoryMapCreateRequest,
    StoryMapUpdateRequest,
    StoryStepAdminResponse,
    StoryStepCreateRequest,
    StoryStepUpdateRequest,
)
from app.services.audit_service import AuditService


class AdminEntityService:
    """CRUD orchestration for states, rulers, events, cause-effects, routes, and StoryMaps."""

    def __init__(self, repo: AdminRepository, audit: AuditService) -> None:
        self._repo = repo
        self._audit = audit

    # ------------------------------------------------------------------
    # States
    # ------------------------------------------------------------------

    async def create_state(
        self,
        *,
        payload: StateCreateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> StateAdminResponse:
        if await self._repo.get_state_by_slug(payload.slug) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu slug ile kayıtlı bir devlet zaten mevcut.",
            )
        data = payload.model_dump()
        data["full_description"] = sanitize_markdown(data.get("full_description"))
        state = await self._repo.create_state(data)
        await self._audit.record(
            actor_user_id=admin_id,
            action="state.create",
            entity_type="state",
            entity_id=state.id,
            diff_json={"after": {"name": state.name, "slug": state.slug}},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return StateAdminResponse.model_validate(state)

    async def update_state(
        self,
        *,
        state_id: uuid.UUID,
        payload: StateUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> StateAdminResponse:
        state = await self._repo.get_state_by_id(state_id)
        if state is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Devlet bulunamadı.")

        updates = payload.model_dump(exclude_unset=True)
        if (
            "slug" in updates
            and updates["slug"] != state.slug
            and await self._repo.get_state_by_slug(updates["slug"]) is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu slug başka bir devlet tarafından kullanılıyor.",
            )

        new_founding = updates.get("founding_year", state.founding_year)
        new_dissolution = updates.get("dissolution_year", state.dissolution_year)
        if new_dissolution is not None and new_dissolution < new_founding:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Yıkılış yılı kuruluş yılından küçük olamaz.",
            )

        if "full_description" in updates:
            updates["full_description"] = sanitize_markdown(updates["full_description"])

        before = {k: getattr(state, k) for k in updates}
        updated = await self._repo.update_state(state, updates)
        await self._audit.record(
            actor_user_id=admin_id,
            action="state.update",
            entity_type="state",
            entity_id=updated.id,
            diff_json={"before": before, "after": updates},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return StateAdminResponse.model_validate(updated)

    async def delete_state(
        self,
        *,
        state_id: uuid.UUID,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> DeleteResponse:
        state = await self._repo.get_state_by_id(state_id)
        if state is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Devlet bulunamadı.")
        snapshot = {"name": state.name, "slug": state.slug}
        await self._repo.delete_state(state)
        await self._audit.record(
            actor_user_id=admin_id,
            action="state.delete",
            entity_type="state",
            entity_id=state_id,
            diff_json={"before": snapshot},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return DeleteResponse(entity_type="state", entity_id=state_id)

    # ------------------------------------------------------------------
    # Rulers
    # ------------------------------------------------------------------

    async def create_ruler(
        self,
        *,
        payload: RulerCreateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> RulerAdminResponse:
        if await self._repo.get_state_by_id(payload.state_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Bağlı devlet bulunamadı."
            )
        data = payload.model_dump()
        data["biography_summary"] = sanitize_markdown(data.get("biography_summary"))
        ruler = await self._repo.create_ruler(data)
        await self._audit.record(
            actor_user_id=admin_id,
            action="ruler.create",
            entity_type="ruler",
            entity_id=ruler.id,
            diff_json={"after": {"name": ruler.name, "state_id": str(ruler.state_id)}},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return RulerAdminResponse.model_validate(ruler)

    async def update_ruler(
        self,
        *,
        ruler_id: uuid.UUID,
        payload: RulerUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> RulerAdminResponse:
        ruler = await self._repo.get_ruler_by_id(ruler_id)
        if ruler is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Hükümdar bulunamadı."
            )
        updates = payload.model_dump(exclude_unset=True)
        if "state_id" in updates and await self._repo.get_state_by_id(updates["state_id"]) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Bağlı devlet bulunamadı."
            )
        new_start = updates.get("reign_start_year", ruler.reign_start_year)
        new_end = updates.get("reign_end_year", ruler.reign_end_year)
        if new_end < new_start:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Saltanat bitiş yılı başlangıç yılından küçük olamaz.",
            )
        if "biography_summary" in updates:
            updates["biography_summary"] = sanitize_markdown(updates["biography_summary"])

        before = {
            k: str(getattr(ruler, k))
            if isinstance(getattr(ruler, k), uuid.UUID)
            else getattr(ruler, k)
            for k in updates
        }
        after_log = {k: str(v) if isinstance(v, uuid.UUID) else v for k, v in updates.items()}
        updated = await self._repo.update_ruler(ruler, updates)
        await self._audit.record(
            actor_user_id=admin_id,
            action="ruler.update",
            entity_type="ruler",
            entity_id=updated.id,
            diff_json={"before": before, "after": after_log},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return RulerAdminResponse.model_validate(updated)

    async def delete_ruler(
        self,
        *,
        ruler_id: uuid.UUID,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> DeleteResponse:
        ruler = await self._repo.get_ruler_by_id(ruler_id)
        if ruler is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Hükümdar bulunamadı."
            )
        snapshot = {"name": ruler.name, "state_id": str(ruler.state_id)}
        await self._repo.delete_ruler(ruler)
        await self._audit.record(
            actor_user_id=admin_id,
            action="ruler.delete",
            entity_type="ruler",
            entity_id=ruler_id,
            diff_json={"before": snapshot},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return DeleteResponse(entity_type="ruler", entity_id=ruler_id)

    # ------------------------------------------------------------------
    # Events
    # ------------------------------------------------------------------

    async def create_event(
        self,
        *,
        payload: EventCreateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> EventAdminResponse:
        if await self._repo.get_event_by_slug(payload.slug) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu slug ile kayıtlı bir olay zaten mevcut.",
            )
        data = payload.model_dump(exclude={"latitude", "longitude"})
        data["detail_md"] = sanitize_markdown(data.get("detail_md"))
        event = await self._repo.create_event(
            data,
            longitude=payload.longitude,
            latitude=payload.latitude,
        )
        await self._audit.record(
            actor_user_id=admin_id,
            action="event.create",
            entity_type="event",
            entity_id=event.id,
            diff_json={
                "after": {"title": event.title, "slug": event.slug, "event_year": event.event_year}
            },
            client_ip=client_ip,
        )
        await self._repo.commit()
        return EventAdminResponse.model_validate(event)

    async def update_event(
        self,
        *,
        event_id: uuid.UUID,
        payload: EventUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> EventAdminResponse:
        event = await self._repo.get_event_by_id(event_id)
        if event is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Olay bulunamadı.")
        updates = payload.model_dump(exclude_unset=True, exclude={"latitude", "longitude"})
        if (
            "slug" in updates
            and updates["slug"] != event.slug
            and await self._repo.get_event_by_slug(updates["slug"]) is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu slug başka bir olay tarafından kullanılıyor.",
            )
        if "detail_md" in updates:
            updates["detail_md"] = sanitize_markdown(updates["detail_md"])

        before = {k: getattr(event, k) for k in updates}
        updated = await self._repo.update_event(
            event,
            updates,
            longitude=payload.longitude,
            latitude=payload.latitude,
        )
        after_log: dict[str, Any] = dict(updates)
        if payload.latitude is not None and payload.longitude is not None:
            after_log["coordinates"] = [payload.longitude, payload.latitude]

        await self._audit.record(
            actor_user_id=admin_id,
            action="event.update",
            entity_type="event",
            entity_id=updated.id,
            diff_json={"before": before, "after": after_log},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return EventAdminResponse.model_validate(updated)

    async def delete_event(
        self,
        *,
        event_id: uuid.UUID,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> DeleteResponse:
        event = await self._repo.get_event_by_id(event_id)
        if event is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Olay bulunamadı.")
        snapshot = {"title": event.title, "slug": event.slug}
        await self._repo.delete_event(event)
        await self._audit.record(
            actor_user_id=admin_id,
            action="event.delete",
            entity_type="event",
            entity_id=event_id,
            diff_json={"before": snapshot},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return DeleteResponse(entity_type="event", entity_id=event_id)

    # ------------------------------------------------------------------
    # Cause-Effect Relations
    # ------------------------------------------------------------------

    async def create_cause_effect(
        self,
        *,
        payload: CauseEffectCreateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> CauseEffectAdminResponse:
        if await self._repo.get_event_by_id(payload.cause_event_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Neden olayı bulunamadı."
            )
        if await self._repo.get_event_by_id(payload.effect_event_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Sonuç olayı bulunamadı."
            )
        if (
            await self._repo.get_cause_effect_pair(payload.cause_event_id, payload.effect_event_id)
            is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu neden-sonuç ilişkisi zaten mevcut.",
            )
        relation = await self._repo.create_cause_effect(payload.model_dump())
        await self._audit.record(
            actor_user_id=admin_id,
            action="cause_effect.create",
            entity_type="cause_effect",
            entity_id=relation.id,
            diff_json={
                "after": {
                    "cause_event_id": str(relation.cause_event_id),
                    "effect_event_id": str(relation.effect_event_id),
                    "relation_type": relation.relation_type,
                }
            },
            client_ip=client_ip,
        )
        await self._repo.commit()
        return CauseEffectAdminResponse.model_validate(relation)

    async def update_cause_effect(
        self,
        *,
        relation_id: uuid.UUID,
        payload: CauseEffectUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> CauseEffectAdminResponse:
        relation = await self._repo.get_cause_effect_by_id(relation_id)
        if relation is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Neden-sonuç ilişkisi bulunamadı.",
            )
        updates = payload.model_dump(exclude_unset=True)
        before = {k: getattr(relation, k) for k in updates}
        updated = await self._repo.update_cause_effect(relation, updates)
        await self._audit.record(
            actor_user_id=admin_id,
            action="cause_effect.update",
            entity_type="cause_effect",
            entity_id=updated.id,
            diff_json={"before": before, "after": updates},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return CauseEffectAdminResponse.model_validate(updated)

    async def delete_cause_effect(
        self,
        *,
        relation_id: uuid.UUID,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> DeleteResponse:
        relation = await self._repo.get_cause_effect_by_id(relation_id)
        if relation is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Neden-sonuç ilişkisi bulunamadı.",
            )
        snapshot = {
            "cause_event_id": str(relation.cause_event_id),
            "effect_event_id": str(relation.effect_event_id),
        }
        await self._repo.delete_cause_effect(relation)
        await self._audit.record(
            actor_user_id=admin_id,
            action="cause_effect.delete",
            entity_type="cause_effect",
            entity_id=relation_id,
            diff_json={"before": snapshot},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return DeleteResponse(entity_type="cause_effect", entity_id=relation_id)

    # ------------------------------------------------------------------
    # Routes
    # ------------------------------------------------------------------

    async def create_route(
        self,
        *,
        payload: RouteCreateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> RouteAdminResponse:
        if (
            payload.state_id is not None
            and await self._repo.get_state_by_id(payload.state_id) is None
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Bağlı devlet bulunamadı."
            )
        data = payload.model_dump(exclude={"coordinates"})
        data["summary"] = sanitize_markdown(data.get("summary"))
        route = await self._repo.create_route(data, coordinates=payload.coordinates)
        await self._audit.record(
            actor_user_id=admin_id,
            action="route.create",
            entity_type="route",
            entity_id=route.id,
            diff_json={"after": {"name": route.name, "route_type": route.route_type}},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return RouteAdminResponse.model_validate(route)

    async def update_route(
        self,
        *,
        route_id: uuid.UUID,
        payload: RouteUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> RouteAdminResponse:
        route = await self._repo.get_route_by_id(route_id)
        if route is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rota bulunamadı.")
        updates = payload.model_dump(exclude_unset=True, exclude={"coordinates"})
        if (
            updates.get("state_id") is not None
            and await self._repo.get_state_by_id(updates["state_id"]) is None
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Bağlı devlet bulunamadı."
            )
        new_from = updates.get("valid_from_year", route.valid_from_year)
        new_to = updates.get("valid_to_year", route.valid_to_year)
        if new_to < new_from:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Bitiş yılı başlangıç yılından küçük olamaz.",
            )
        if "summary" in updates:
            updates["summary"] = sanitize_markdown(updates["summary"])

        before = {
            k: str(getattr(route, k))
            if isinstance(getattr(route, k), uuid.UUID)
            else getattr(route, k)
            for k in updates
        }
        after_log = {k: str(v) if isinstance(v, uuid.UUID) else v for k, v in updates.items()}
        if payload.coordinates is not None:
            after_log["coordinates_count"] = len(payload.coordinates)

        updated = await self._repo.update_route(route, updates, coordinates=payload.coordinates)
        await self._audit.record(
            actor_user_id=admin_id,
            action="route.update",
            entity_type="route",
            entity_id=updated.id,
            diff_json={"before": before, "after": after_log},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return RouteAdminResponse.model_validate(updated)

    async def delete_route(
        self,
        *,
        route_id: uuid.UUID,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> DeleteResponse:
        route = await self._repo.get_route_by_id(route_id)
        if route is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rota bulunamadı.")
        snapshot = {"name": route.name, "route_type": route.route_type}
        await self._repo.delete_route(route)
        await self._audit.record(
            actor_user_id=admin_id,
            action="route.delete",
            entity_type="route",
            entity_id=route_id,
            diff_json={"before": snapshot},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return DeleteResponse(entity_type="route", entity_id=route_id)

    # ------------------------------------------------------------------
    # StoryMaps & StorySteps
    # ------------------------------------------------------------------

    async def create_story_map(
        self,
        *,
        payload: StoryMapCreateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> StoryMapAdminResponse:
        if await self._repo.get_story_map_by_slug(payload.slug) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu slug ile kayıtlı bir StoryMap zaten mevcut.",
            )
        data = payload.model_dump()
        data["created_by"] = admin_id
        story = await self._repo.create_story_map(data)
        await self._audit.record(
            actor_user_id=admin_id,
            action="story_map.create",
            entity_type="story_map",
            entity_id=story.id,
            diff_json={"after": {"title": story.title, "slug": story.slug}},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return StoryMapAdminResponse.model_validate(story)

    async def update_story_map(
        self,
        *,
        story_map_id: uuid.UUID,
        payload: StoryMapUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> StoryMapAdminResponse:
        story = await self._repo.get_story_map_by_id(story_map_id)
        if story is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="StoryMap bulunamadı."
            )
        updates = payload.model_dump(exclude_unset=True)
        if (
            "slug" in updates
            and updates["slug"] != story.slug
            and await self._repo.get_story_map_by_slug(updates["slug"]) is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu slug başka bir StoryMap tarafından kullanılıyor.",
            )
        before = {k: getattr(story, k) for k in updates}
        updated = await self._repo.update_story_map(story, updates)
        await self._audit.record(
            actor_user_id=admin_id,
            action="story_map.update",
            entity_type="story_map",
            entity_id=updated.id,
            diff_json={"before": before, "after": updates},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return StoryMapAdminResponse.model_validate(updated)

    async def delete_story_map(
        self,
        *,
        story_map_id: uuid.UUID,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> DeleteResponse:
        story = await self._repo.get_story_map_by_id(story_map_id)
        if story is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="StoryMap bulunamadı."
            )
        snapshot = {"title": story.title, "slug": story.slug}
        await self._repo.delete_story_map(story)
        await self._audit.record(
            actor_user_id=admin_id,
            action="story_map.delete",
            entity_type="story_map",
            entity_id=story_map_id,
            diff_json={"before": snapshot},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return DeleteResponse(entity_type="story_map", entity_id=story_map_id)

    async def create_story_step(
        self,
        *,
        story_map_id: uuid.UUID,
        payload: StoryStepCreateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> StoryStepAdminResponse:
        if await self._repo.get_story_map_by_id(story_map_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="StoryMap bulunamadı."
            )
        data = payload.model_dump()
        data["story_map_id"] = story_map_id
        data["narration_md"] = sanitize_markdown(data["narration_md"]) or ""
        step = await self._repo.create_story_step(data)
        await self._audit.record(
            actor_user_id=admin_id,
            action="story_step.create",
            entity_type="story_step",
            entity_id=step.id,
            diff_json={
                "after": {
                    "story_map_id": str(story_map_id),
                    "step_order": step.step_order,
                    "title": step.title,
                }
            },
            client_ip=client_ip,
        )
        await self._repo.commit()
        return StoryStepAdminResponse.model_validate(step)

    async def update_story_step(
        self,
        *,
        step_id: uuid.UUID,
        payload: StoryStepUpdateRequest,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> StoryStepAdminResponse:
        step = await self._repo.get_story_step_by_id(step_id)
        if step is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="StoryStep bulunamadı."
            )
        updates = payload.model_dump(exclude_unset=True)
        if "narration_md" in updates:
            updates["narration_md"] = sanitize_markdown(updates["narration_md"]) or ""
        before = {
            k: str(getattr(step, k))
            if isinstance(getattr(step, k), uuid.UUID)
            else getattr(step, k)
            for k in updates
        }
        after_log = {k: str(v) if isinstance(v, uuid.UUID) else v for k, v in updates.items()}
        updated = await self._repo.update_story_step(step, updates)
        await self._audit.record(
            actor_user_id=admin_id,
            action="story_step.update",
            entity_type="story_step",
            entity_id=updated.id,
            diff_json={"before": before, "after": after_log},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return StoryStepAdminResponse.model_validate(updated)

    async def delete_story_step(
        self,
        *,
        step_id: uuid.UUID,
        admin_id: uuid.UUID,
        client_ip: str | None = None,
    ) -> DeleteResponse:
        step = await self._repo.get_story_step_by_id(step_id)
        if step is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="StoryStep bulunamadı."
            )
        snapshot = {"story_map_id": str(step.story_map_id), "title": step.title}
        await self._repo.delete_story_step(step)
        await self._audit.record(
            actor_user_id=admin_id,
            action="story_step.delete",
            entity_type="story_step",
            entity_id=step_id,
            diff_json={"before": snapshot},
            client_ip=client_ip,
        )
        await self._repo.commit()
        return DeleteResponse(entity_type="story_step", entity_id=step_id)
