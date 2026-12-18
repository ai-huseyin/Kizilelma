"""GIS validity, historical dataset completeness, security, and idempotency tests for FAZ 03."""

import json
import os
from collections import Counter

import pytest
from shapely.geometry import LineString, Point, shape
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.seeds.data.events_causes import CAUSE_EFFECTS_DATA, EVENTS_DATA
from app.seeds.data.questions_bank import QUESTIONS_DATA
from app.seeds.data.routes_stories import ROUTES_DATA, STORY_MAPS_DATA
from app.seeds.data.states_rulers import RULERS_DATA, STATES_DATA
from app.seeds.run_seed import (
    BORDERS_GEOJSON_PATH,
    _get_or_create_curator_user,
    normalize_multipolygon_wkt,
    run_seed,
    validate_postgis_geometries,
)


def test_states_and_rulers_completeness() -> None:
    """All 9 required 1200-1700 states and their rulers must be valid."""
    state_slugs = {s["slug"] for s in STATES_DATA}
    required_states = {
        "anadolu-selcuklu",
        "bizans-imparatorlugu",
        "osmanli-imparatorlugu",
        "memluk-sultanligi",
        "ilhanlilar",
        "safevi-devleti",
        "venedik-cumhuriyeti",
        "macaristan-kralligi",
        "habsburg-monarsisi",
    }
    assert required_states.issubset(state_slugs)

    for ruler in RULERS_DATA:
        assert ruler["state_slug"] in state_slugs
        assert ruler["reign_end_year"] >= ruler["reign_start_year"]


def test_borders_geojson_shapely_validity() -> None:
    """Every border feature must be valid MultiPolygon geometry with valid year ranges."""
    geojson = json.loads(BORDERS_GEOJSON_PATH.read_text(encoding="utf-8"))
    features = geojson["features"]
    assert len(features) >= 15

    state_slugs = {s["slug"] for s in STATES_DATA}
    ottoman_slices: list[tuple[int, int]] = []

    for feat in features:
        props = feat["properties"]
        assert props["state_slug"] in state_slugs
        assert props["valid_to_year"] >= props["valid_from_year"]

        geom = shape(feat["geometry"])
        assert geom.is_valid, f"Invalid border geometry for {props}"
        assert not geom.is_empty
        wkt = normalize_multipolygon_wkt(feat["geometry"])
        assert wkt.startswith("MULTIPOLYGON")

        if props["state_slug"] == "osmanli-imparatorlugu":
            ottoman_slices.append((props["valid_from_year"], props["valid_to_year"]))

    # Verify critical Ottoman period coverage (1299-1700)
    for critical_year in (1299, 1402, 1453, 1517, 1526, 1571, 1683, 1699):
        assert any(start <= critical_year <= end for start, end in ottoman_slices)


def test_events_and_cause_effects_integrity() -> None:
    """At least 18 events with critical years, valid Points, and non-cyclic cause-effects."""
    assert len(EVENTS_DATA) >= 18
    event_years = {e["event_year"] for e in EVENTS_DATA}
    for critical_year in (1243, 1299, 1402, 1453, 1516, 1517, 1526, 1571, 1683, 1699):
        assert critical_year in event_years

    state_slugs = {s["slug"] for s in STATES_DATA}
    event_slugs = {e["slug"] for e in EVENTS_DATA}

    for ev in EVENTS_DATA:
        pt = Point(ev["lon"], ev["lat"])
        assert pt.is_valid
        assert -180.0 <= ev["lon"] <= 180.0
        assert -90.0 <= ev["lat"] <= 90.0
        assert 1 <= ev["importance_level"] <= 5
        for link in ev["states"]:
            assert link["state_slug"] in state_slugs

    assert len(CAUSE_EFFECTS_DATA) >= 10
    for ce in CAUSE_EFFECTS_DATA:
        assert ce["cause_slug"] in event_slugs
        assert ce["effect_slug"] in event_slugs
        assert ce["cause_slug"] != ce["effect_slug"]
        assert 1 <= ce["strength"] <= 5


def test_routes_and_storymaps_validity() -> None:
    """Routes must be valid LineStrings and all 3 StoryMaps must link to valid entities."""
    assert len(ROUTES_DATA) >= 4
    for route in ROUTES_DATA:
        line = LineString(route["coordinates"])
        assert line.is_valid
        assert len(route["coordinates"]) >= 2
        assert route["valid_to_year"] >= route["valid_from_year"]

    assert len(STORY_MAPS_DATA) >= 3
    state_slugs = {s["slug"] for s in STATES_DATA}
    event_slugs = {e["slug"] for e in EVENTS_DATA}
    for sm in STORY_MAPS_DATA:
        assert sm["is_published"] is True
        assert len(sm["steps"]) >= 3
        for step in sm["steps"]:
            if step["focus_state_slug"]:
                assert step["focus_state_slug"] in state_slugs
            if step["focus_event_slug"]:
                assert step["focus_event_slug"] in event_slugs


def test_questions_bank_4_types_and_24_approved() -> None:
    """Question bank must contain at least 24 questions across all 4 types."""
    assert len(QUESTIONS_DATA) >= 24
    type_counts = Counter(q["question_type"] for q in QUESTIONS_DATA)
    for q_type in ("mcq", "map_click", "chronology", "cause_effect_match"):
        assert type_counts[q_type] >= 4

    for q in QUESTIONS_DATA:
        assert q["year_to"] >= q["year_from"]
        assert len(q["options"]) >= 1
        assert any(opt["is_correct"] for opt in q["options"])
        if q["question_type"] == "map_click":
            assert q["target_lon"] is not None and q["target_lat"] is not None
            assert Point(q["target_lon"], q["target_lat"]).is_valid


def test_argon2id_hashing_and_production_seed_guard(monkeypatch: pytest.MonkeyPatch) -> None:
    """Password hashing uses Argon2id and demo user seeding is blocked in production."""
    hashed = hash_password("StrongTestPass123!")
    assert hashed.startswith("$argon2id$")
    assert verify_password("StrongTestPass123!", hashed) is True
    assert verify_password("WrongPass123!", hashed) is False

    monkeypatch.setenv("SEED_DEMO_USERS", "true")
    monkeypatch.setenv("APP_ENV", "production")
    get_settings.cache_clear()
    try:
        with pytest.raises(RuntimeError, match="forbidden in production"):
            import asyncio

            asyncio.run(_get_or_create_curator_user(None))  # type: ignore[arg-type]
    finally:
        get_settings.cache_clear()


@pytest.mark.asyncio
async def test_live_postgis_seed_idempotency_and_st_isvalid() -> None:
    """Run seed twice against live PostGIS DB (if available) and verify idempotency + ST_IsValid."""
    db_url = os.getenv("TEST_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not db_url:
        pytest.skip("TEST_DATABASE_URL/DATABASE_URL not set for live PostGIS seed test")

    engine = create_async_engine(db_url)
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - skipped when DB daemon is offline
        await engine.dispose()
        pytest.skip(f"Live PostGIS database not reachable: {exc}")

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    try:
        async with session_factory() as session:
            first_counts = await run_seed(session)
            await session.commit()

            second_counts = await run_seed(session)
            await session.commit()

            assert first_counts == second_counts
            assert first_counts["states"] >= 9
            assert first_counts["events"] >= 18
            assert first_counts["questions"] >= 24

            invalid_counts = await validate_postgis_geometries(session)
            assert all(cnt == 0 for cnt in invalid_counts.values())
    finally:
        await engine.dispose()
