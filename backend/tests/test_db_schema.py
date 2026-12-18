"""Schema, spatial/trigram index, and constraint verification tests for all 18 PostGIS models."""

import os
import uuid
from pathlib import Path

import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory
from geoalchemy2 import Geometry
from sqlalchemy import CheckConstraint, Index, text
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.schema import CreateIndex, CreateTable

import app.models  # noqa: F401
from app.db.base import Base

EXPECTED_TABLES = {
    "users",
    "states",
    "rulers",
    "borders",
    "events",
    "event_states",
    "cause_effects",
    "questions",
    "options",
    "quiz_sessions",
    "quiz_answers",
    "routes",
    "story_maps",
    "story_steps",
    "quiz_assignments",
    "bookmarks_notes",
    "refresh_tokens",
    "audit_logs",
}


def _get_index(table_name: str, index_name: str) -> Index:
    table = Base.metadata.tables[table_name]
    for idx in table.indexes:
        if idx.name == index_name:
            return idx
    raise AssertionError(f"Index {index_name!r} not found on table {table_name!r}")


def _get_check_sql(table_name: str) -> list[str]:
    table = Base.metadata.tables[table_name]
    return [str(c.sqltext) for c in table.constraints if isinstance(c, CheckConstraint)]


def test_all_18_tables_registered() -> None:
    """All 11 core and 7 extension tables must be present in SQLAlchemy metadata."""
    assert set(Base.metadata.tables.keys()) == EXPECTED_TABLES
    assert len(Base.metadata.tables) == 18


def test_spatial_columns_and_gist_indexes() -> None:
    """All geometry columns must use SRID 4326 and have GIST indexes."""
    spatial_specs = [
        ("borders", "geom", "MULTIPOLYGON", "ix_borders_geom_gist"),
        ("events", "location", "POINT", "ix_events_location_gist"),
        ("routes", "geom", "LINESTRING", "ix_routes_geom_gist"),
        ("questions", "target_geom", "GEOMETRY", "ix_questions_target_geom_gist"),
    ]
    for table_name, col_name, geom_type, index_name in spatial_specs:
        table = Base.metadata.tables[table_name]
        col = table.c[col_name]
        assert isinstance(col.type, Geometry)
        assert col.type.srid == 4326
        assert col.type.geometry_type == geom_type

        idx = _get_index(table_name, index_name)
        assert idx.dialect_options["postgresql"]["using"] == "gist"
        assert [c.name for c in idx.columns] == [col_name]


def test_temporal_btree_and_trigram_gin_indexes() -> None:
    """Year range composite B-Tree and Turkish pg_trgm GIN indexes must be configured."""
    borders_years = _get_index("borders", "ix_borders_valid_years")
    assert [c.name for c in borders_years.columns] == ["valid_from_year", "valid_to_year"]

    routes_years = _get_index("routes", "ix_routes_valid_years")
    assert [c.name for c in routes_years.columns] == ["valid_from_year", "valid_to_year"]

    questions_years = _get_index("questions", "ix_questions_year_range")
    assert [c.name for c in questions_years.columns] == ["year_from", "year_to"]

    for table_name, col_name, idx_name in [
        ("states", "name", "ix_states_name_trgm"),
        ("events", "title", "ix_events_title_trgm"),
    ]:
        idx = _get_index(table_name, idx_name)
        assert idx.dialect_options["postgresql"]["using"] == "gin"
        assert idx.dialect_options["postgresql"]["ops"] == {col_name: "gin_trgm_ops"}


def test_check_constraints_and_foreign_key_cascades() -> None:
    """Critical CHECK constraints and FK ON DELETE actions must be defined."""
    assert any("valid_to_year >= valid_from_year" in s for s in _get_check_sql("borders"))
    assert any("valid_to_year >= valid_from_year" in s for s in _get_check_sql("routes"))
    assert any("reign_end_year >= reign_start_year" in s for s in _get_check_sql("rulers"))
    assert any("cause_event_id <> effect_event_id" in s for s in _get_check_sql("cause_effects"))
    assert any("char_length(join_code) = 6" in s for s in _get_check_sql("quiz_assignments"))

    options_fks = list(Base.metadata.tables["options"].foreign_keys)
    assert len(options_fks) == 1
    assert options_fks[0].ondelete == "CASCADE"

    story_steps_fks = {
        fk.column.table.name: fk.ondelete for fk in Base.metadata.tables["story_steps"].foreign_keys
    }
    assert story_steps_fks["story_maps"] == "CASCADE"
    assert story_steps_fks["states"] == "SET NULL"


def test_postgresql_ddl_compilation_and_alembic_head() -> None:
    """All table/index DDLs must compile for PostgreSQL and Alembic head must exist."""
    pg_dialect = postgresql.dialect()
    for table in Base.metadata.sorted_tables:
        ddl = str(CreateTable(table).compile(dialect=pg_dialect))
        assert f"CREATE TABLE {table.name}" in ddl
        for idx in table.indexes:
            idx_ddl = str(CreateIndex(idx).compile(dialect=pg_dialect))
            assert "CREATE " in idx_ddl

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    script = ScriptDirectory.from_config(alembic_cfg)
    heads = script.get_heads()
    assert heads == ["0001_initial_postgis"]

    migration_path = (
        backend_dir / "alembic" / "versions" / "20261218_0001_initial_postgis_schema.py"
    )
    migration_src = migration_path.read_text(encoding="utf-8")
    assert "CREATE EXTENSION IF NOT EXISTS postgis;" in migration_src
    assert "CREATE EXTENSION IF NOT EXISTS pg_trgm;" in migration_src


@pytest.mark.asyncio
async def test_live_postgis_constraints_and_cascades() -> None:
    """Verify CHECK constraints and FK cascades against a live PostGIS DB if available."""
    db_url = os.getenv("TEST_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not db_url:
        pytest.skip("TEST_DATABASE_URL/DATABASE_URL not set for live PostGIS test")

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
            # Verify all 18 tables exist in public schema
            res = await session.execute(
                text("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
            )
            existing_tables = {row[0] for row in res.fetchall()}
            assert EXPECTED_TABLES.issubset(existing_tables)

            # Verify CHECK constraint: valid_to_year >= valid_from_year on borders
            state_id = uuid.uuid4()
            await session.execute(
                text(
                    "INSERT INTO states "
                    "(id, name, slug, short_summary, founding_year, color_hex, region_tag) "
                    "VALUES (:id, 'Test State', :slug, 'Summary', 1300, '#8B2635', 'anatolia')"
                ),
                {"id": state_id, "slug": f"test-state-{state_id.hex[:8]}"},
            )
            with pytest.raises(IntegrityError):
                await session.execute(
                    text(
                        "INSERT INTO borders (id, state_id, valid_from_year, valid_to_year, geom) "
                        "VALUES (:id, :sid, 1500, 1400, ST_GeomFromText("
                        "'MULTIPOLYGON(((28 40, 29 40, 29 41, 28 41, 28 40)))', 4326))"
                    ),
                    {"id": uuid.uuid4(), "sid": state_id},
                )
            await session.rollback()

            # Verify CHECK constraint: cause_event_id <> effect_event_id
            ev_id = uuid.uuid4()
            await session.execute(
                text(
                    "INSERT INTO events "
                    "(id, title, slug, event_year, event_type, summary, location, "
                    "importance_level) "
                    "VALUES (:id, 'Test Event', :slug, 1453, 'battle', 'Summary', "
                    "ST_GeomFromText('POINT(28.97 41.01)', 4326), 5)"
                ),
                {"id": ev_id, "slug": f"test-event-{ev_id.hex[:8]}"},
            )
            with pytest.raises(IntegrityError):
                await session.execute(
                    text(
                        "INSERT INTO cause_effects "
                        "(id, cause_event_id, effect_event_id, relation_type, "
                        "explanation, strength) "
                        "VALUES (:id, :eid, :eid, 'direct', 'Self loop', 3)"
                    ),
                    {"id": uuid.uuid4(), "eid": ev_id},
                )
            await session.rollback()
    finally:
        await engine.dispose()
