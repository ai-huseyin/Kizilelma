"""Idempotent historical dataset seed runner for KronoHarita (1200-1700).

Usage:
    python -m app.seeds.run_seed
"""

from __future__ import annotations

import asyncio
import json
import secrets
import uuid
from pathlib import Path
from typing import Any

from geoalchemy2.elements import WKTElement
from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.validation import make_valid
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import async_session_factory
from app.models import (
    Border,
    CauseEffect,
    Event,
    EventState,
    Option,
    Question,
    Route,
    Ruler,
    State,
    StoryMap,
    StoryStep,
    User,
)
from app.seeds.data.events_causes import CAUSE_EFFECTS_DATA, EVENTS_DATA
from app.seeds.data.questions_bank import QUESTIONS_DATA
from app.seeds.data.routes_stories import ROUTES_DATA, STORY_MAPS_DATA
from app.seeds.data.states_rulers import RULERS_DATA, STATES_DATA

DATA_DIR = Path(__file__).resolve().parent / "data"
BORDERS_GEOJSON_PATH = DATA_DIR / "borders.geojson"
SYSTEM_CURATOR_EMAIL = "system-curator@kronoharita.local"


def normalize_multipolygon_wkt(geometry_dict: dict[str, Any]) -> str:
    """Validate a GeoJSON Polygon/MultiPolygon with Shapely and return MultiPolygon WKT."""
    geom = shape(geometry_dict)
    if not geom.is_valid:
        geom = make_valid(geom)

    if isinstance(geom, Polygon):
        geom = MultiPolygon([geom])
    elif isinstance(geom, MultiPolygon):
        pass
    elif hasattr(geom, "geoms"):
        polys = [g for g in geom.geoms if isinstance(g, Polygon)]
        if not polys:
            raise ValueError("Geometry collection contains no Polygon")
        geom = MultiPolygon(polys)
    else:
        raise ValueError(f"Unsupported geometry type for border: {geom.geom_type}")

    if not geom.is_valid or geom.is_empty:
        raise ValueError("Normalized MultiPolygon is invalid or empty")
    return geom.wkt


async def _get_or_create_curator_user(session: AsyncSession) -> uuid.UUID:
    """Ensure demo users (when SEED_DEMO_USERS=true) and a curator user exist."""
    settings = get_settings()

    if settings.seed_demo_users:
        if settings.app_env == "production":
            raise RuntimeError("SEED_DEMO_USERS=true is forbidden in production.")

        demo_specs = [
            (
                "KronoHarita Yönetici",
                settings.seed_admin_email,
                settings.seed_admin_password,
                "admin",
            ),
            (
                "KronoHarita Öğretmen",
                settings.seed_teacher_email,
                settings.seed_teacher_password,
                "teacher",
            ),
            (
                "KronoHarita Öğrenci",
                settings.seed_student_email,
                settings.seed_student_password,
                "registered",
            ),
            (
                "KronoHarita Ziyaretçi",
                settings.seed_visitor_email,
                settings.seed_visitor_password,
                "visitor",
            ),
        ]
        admin_id: uuid.UUID | None = None
        for full_name, email, raw_password, role in demo_specs:
            if not raw_password or len(raw_password) < 8:
                raise ValueError(
                    f"SEED_DEMO_USERS=true requires a >=8 char password env var "
                    f"for {role} ({email})."
                )
            existing = await session.scalar(select(User).where(User.email == email))
            if existing is None:
                user = User(
                    full_name=full_name,
                    email=email,
                    password_hash=hash_password(raw_password),
                    role=role,
                    is_active=True,
                    preferred_theme="light",
                )
                session.add(user)
                await session.flush()
                user_id = user.id
            else:
                user_id = existing.id
            if role == "admin":
                admin_id = user_id

        if admin_id is not None:
            return admin_id

    # Fallback non-login system curator for FK integrity when SEED_DEMO_USERS=false
    curator = await session.scalar(select(User).where(User.email == SYSTEM_CURATOR_EMAIL))
    if curator is None:
        curator = User(
            full_name="Sistem Küratörü",
            email=SYSTEM_CURATOR_EMAIL,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            role="admin",
            is_active=False,
            preferred_theme="light",
        )
        session.add(curator)
        await session.flush()
    return curator.id


async def _seed_states_and_rulers(session: AsyncSession) -> dict[str, uuid.UUID]:
    state_ids: dict[str, uuid.UUID] = {}
    for item in STATES_DATA:
        existing = await session.scalar(select(State).where(State.slug == item["slug"]))
        if existing is None:
            state = State(**item)
            session.add(state)
            await session.flush()
            state_ids[item["slug"]] = state.id
        else:
            state_ids[item["slug"]] = existing.id

    for ruler_item in RULERS_DATA:
        state_id = state_ids[ruler_item["state_slug"]]
        existing_ruler = await session.scalar(
            select(Ruler).where(
                Ruler.state_id == state_id,
                Ruler.name == ruler_item["name"],
                Ruler.reign_start_year == ruler_item["reign_start_year"],
            )
        )
        if existing_ruler is None:
            session.add(
                Ruler(
                    state_id=state_id,
                    name=ruler_item["name"],
                    title=ruler_item["title"],
                    reign_start_year=ruler_item["reign_start_year"],
                    reign_end_year=ruler_item["reign_end_year"],
                    biography_summary=ruler_item["biography_summary"],
                    portrait_note=ruler_item["portrait_note"],
                )
            )
    await session.flush()
    return state_ids


async def _seed_borders(session: AsyncSession, state_ids: dict[str, uuid.UUID]) -> int:
    geojson = json.loads(BORDERS_GEOJSON_PATH.read_text(encoding="utf-8"))
    inserted = 0
    for feature in geojson["features"]:
        props = feature["properties"]
        state_id = state_ids[props["state_slug"]]
        valid_from = int(props["valid_from_year"])
        valid_to = int(props["valid_to_year"])

        existing = await session.scalar(
            select(Border).where(
                Border.state_id == state_id,
                Border.valid_from_year == valid_from,
                Border.valid_to_year == valid_to,
            )
        )
        if existing is not None:
            continue

        wkt = normalize_multipolygon_wkt(feature["geometry"])
        valid_geom_expr = func.ST_MakeValid(func.ST_GeomFromText(wkt, 4326))

        border = Border(
            state_id=state_id,
            valid_from_year=valid_from,
            valid_to_year=valid_to,
            geom=valid_geom_expr,
            area_km2=None,
            source_note=props.get("source_note"),
        )
        session.add(border)
        await session.flush()

        # Populate geodesic area_km2 in PostGIS using ST_Area(geom::geography)
        await session.execute(
            text(
                "UPDATE borders "
                "SET area_km2 = ROUND((ST_Area(geom::geography) / 1000000.0)::numeric, 2)::float "
                "WHERE id = :bid"
            ),
            {"bid": border.id},
        )
        inserted += 1
    return inserted


async def _seed_events_and_causes(
    session: AsyncSession, state_ids: dict[str, uuid.UUID]
) -> dict[str, uuid.UUID]:
    event_ids: dict[str, uuid.UUID] = {}
    for ev in EVENTS_DATA:
        existing = await session.scalar(select(Event).where(Event.slug == ev["slug"]))
        if existing is None:
            point_wkt = f"POINT({ev['lon']} {ev['lat']})"
            event_obj = Event(
                title=ev["title"],
                slug=ev["slug"],
                event_year=ev["event_year"],
                event_date_label=ev["event_date_label"],
                event_type=ev["event_type"],
                summary=ev["summary"],
                detail_md=ev["detail_md"],
                location=WKTElement(point_wkt, srid=4326),
                importance_level=ev["importance_level"],
            )
            session.add(event_obj)
            await session.flush()
            ev_id = event_obj.id
        else:
            ev_id = existing.id
        event_ids[ev["slug"]] = ev_id

        for link in ev["states"]:
            st_id = state_ids[link["state_slug"]]
            existing_link = await session.scalar(
                select(EventState).where(
                    EventState.event_id == ev_id,
                    EventState.state_id == st_id,
                )
            )
            if existing_link is None:
                session.add(
                    EventState(
                        event_id=ev_id,
                        state_id=st_id,
                        involvement_role=link["involvement_role"],
                    )
                )

    for ce in CAUSE_EFFECTS_DATA:
        cause_id = event_ids[ce["cause_slug"]]
        effect_id = event_ids[ce["effect_slug"]]
        existing_ce = await session.scalar(
            select(CauseEffect).where(
                CauseEffect.cause_event_id == cause_id,
                CauseEffect.effect_event_id == effect_id,
            )
        )
        if existing_ce is None:
            session.add(
                CauseEffect(
                    cause_event_id=cause_id,
                    effect_event_id=effect_id,
                    relation_type=ce["relation_type"],
                    explanation=ce["explanation"],
                    strength=ce["strength"],
                )
            )

    await session.flush()
    return event_ids


async def _seed_routes_and_stories(
    session: AsyncSession,
    state_ids: dict[str, uuid.UUID],
    event_ids: dict[str, uuid.UUID],
    curator_id: uuid.UUID,
) -> None:
    for r in ROUTES_DATA:
        existing_route = await session.scalar(select(Route).where(Route.name == r["name"]))
        if existing_route is None:
            coords_str = ", ".join(f"{lon} {lat}" for lon, lat in r["coordinates"])
            line_wkt = f"LINESTRING({coords_str})"
            session.add(
                Route(
                    name=r["name"],
                    route_type=r["route_type"],
                    valid_from_year=r["valid_from_year"],
                    valid_to_year=r["valid_to_year"],
                    state_id=state_ids[r["state_slug"]] if r["state_slug"] else None,
                    summary=r["summary"],
                    geom=WKTElement(line_wkt, srid=4326),
                    color_hex=r["color_hex"],
                )
            )

    for sm in STORY_MAPS_DATA:
        existing_sm = await session.scalar(select(StoryMap).where(StoryMap.slug == sm["slug"]))
        if existing_sm is None:
            story = StoryMap(
                title=sm["title"],
                slug=sm["slug"],
                subtitle=sm["subtitle"],
                era_label=sm["era_label"],
                estimated_minutes=sm["estimated_minutes"],
                is_published=sm["is_published"],
                created_by=curator_id,
            )
            session.add(story)
            await session.flush()
            story_id = story.id
        else:
            story_id = existing_sm.id

        for step in sm["steps"]:
            existing_step = await session.scalar(
                select(StoryStep).where(
                    StoryStep.story_map_id == story_id,
                    StoryStep.step_order == step["step_order"],
                )
            )
            if existing_step is None:
                session.add(
                    StoryStep(
                        story_map_id=story_id,
                        step_order=step["step_order"],
                        target_year=step["target_year"],
                        title=step["title"],
                        narration_md=step["narration_md"],
                        focus_state_id=(
                            state_ids[step["focus_state_slug"]]
                            if step["focus_state_slug"]
                            else None
                        ),
                        focus_event_id=(
                            event_ids[step["focus_event_slug"]]
                            if step["focus_event_slug"]
                            else None
                        ),
                        camera_bbox_json=step["camera_bbox_json"],
                    )
                )
    await session.flush()


async def _seed_questions(
    session: AsyncSession,
    state_ids: dict[str, uuid.UUID],
    event_ids: dict[str, uuid.UUID],
    curator_id: uuid.UUID,
) -> None:
    for q in QUESTIONS_DATA:
        existing_q = await session.scalar(
            select(Question).where(
                Question.prompt_text == q["prompt_text"],
                Question.question_type == q["question_type"],
            )
        )
        if existing_q is None:
            target_geom = None
            if q["target_lon"] is not None and q["target_lat"] is not None:
                target_geom = WKTElement(f"POINT({q['target_lon']} {q['target_lat']})", srid=4326)

            question = Question(
                prompt_text=q["prompt_text"],
                question_type=q["question_type"],
                year_from=q["year_from"],
                year_to=q["year_to"],
                state_id=state_ids[q["state_slug"]] if q["state_slug"] else None,
                event_id=event_ids[q["event_slug"]] if q["event_slug"] else None,
                target_geom=target_geom,
                difficulty=q["difficulty"],
                explanation=q["explanation"],
                status="approved",
                created_by=curator_id,
                approved_by=curator_id,
            )
            session.add(question)
            await session.flush()
            q_id = question.id
        else:
            q_id = existing_q.id

        for opt in q["options"]:
            existing_opt = await session.scalar(
                select(Option).where(
                    Option.question_id == q_id,
                    Option.sort_order == opt["sort_order"],
                )
            )
            if existing_opt is None:
                session.add(
                    Option(
                        question_id=q_id,
                        option_text=opt["option_text"],
                        sort_order=opt["sort_order"],
                        is_correct=opt["is_correct"],
                        feedback_text=opt["feedback_text"],
                        metadata_json=opt["metadata_json"],
                    )
                )
    await session.flush()


async def validate_postgis_geometries(session: AsyncSession) -> dict[str, int]:
    """Verify all seeded PostGIS geometries satisfy ST_IsValid(geom) = true."""
    checks = {
        "borders": "SELECT COUNT(*) FROM borders WHERE NOT ST_IsValid(geom)",
        "routes": "SELECT COUNT(*) FROM routes WHERE NOT ST_IsValid(geom)",
        "events": "SELECT COUNT(*) FROM events WHERE NOT ST_IsValid(location)",
        "questions": (
            "SELECT COUNT(*) FROM questions "
            "WHERE target_geom IS NOT NULL AND NOT ST_IsValid(target_geom)"
        ),
    }
    invalid_counts: dict[str, int] = {}
    for table, sql in checks.items():
        count = int(await session.scalar(text(sql)) or 0)
        invalid_counts[table] = count
        if count > 0:
            raise ValueError(f"Invalid PostGIS geometries detected in {table}: {count}")
    return invalid_counts


async def run_seed(session: AsyncSession | None = None) -> dict[str, int]:
    """Run the full idempotent 1200-1700 seed pipeline."""
    if session is None:
        async with async_session_factory() as own_session:
            counts = await run_seed(own_session)
            await own_session.commit()
            return counts

    curator_id = await _get_or_create_curator_user(session)
    state_ids = await _seed_states_and_rulers(session)
    await _seed_borders(session, state_ids)
    event_ids = await _seed_events_and_causes(session, state_ids)
    await _seed_routes_and_stories(session, state_ids, event_ids, curator_id)
    await _seed_questions(session, state_ids, event_ids, curator_id)

    await validate_postgis_geometries(session)

    counts: dict[str, int] = {}
    for model, name in [
        (State, "states"),
        (Ruler, "rulers"),
        (Border, "borders"),
        (Event, "events"),
        (EventState, "event_states"),
        (CauseEffect, "cause_effects"),
        (Route, "routes"),
        (StoryMap, "story_maps"),
        (StoryStep, "story_steps"),
        (Question, "questions"),
        (Option, "options"),
    ]:
        counts[name] = int(await session.scalar(select(func.count()).select_from(model)) or 0)
    return counts


def main() -> None:
    """CLI entry point for `python -m app.seeds.run_seed`."""
    counts = asyncio.run(run_seed())
    print("KronoHarita seed completed successfully:")
    for key, val in counts.items():
        print(f"  - {key}: {val}")


if __name__ == "__main__":
    main()
