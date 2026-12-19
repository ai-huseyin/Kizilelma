"""Tests for Cause-Effect Matrix/Chain, StoryMaps, and IDOR-protected Study Notebook APIs."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any, Literal

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.deps import get_current_user_optional
from app.main import create_app
from app.models.story import BookmarkNote
from app.models.user import User
from app.routers.cause_effects import _get_cause_effect_service
from app.routers.notebook import _get_notebook_service
from app.routers.story_maps import _get_story_map_service
from app.services.cause_effect_service import CauseEffectService
from app.services.notebook_service import NotebookService
from app.services.story_map_service import StoryMapService

# ---------------------------------------------------------------------------
# In-memory test doubles
# ---------------------------------------------------------------------------

STATE_OTTOMAN_ID = "11111111-1111-1111-1111-111111111111"
STATE_BYZANTINE_ID = "22222222-2222-2222-2222-222222222222"


class FakeCauseEffectRepository:
    """In-memory repository for cause-effect graph filtering, depth, and cycle tests."""

    def __init__(self, *, with_cycle: bool = False) -> None:
        # 5-event linear chain: E1 (1243) -> E2 (1299) -> E3 (1453) -> E4 (1492) -> E5 (1517)
        # Plus a 3-hop ancestor E0 (1204) -> E1 (1243) to verify depth<=2 boundary!
        self.events: dict[str, dict[str, Any]] = {
            "00000000-0000-0000-0000-000000000000": {
                "id": "00000000-0000-0000-0000-000000000000",
                "title": "IV. Haçlı Seferi",
                "slug": "dorduncu-hacli-seferi-1204",
                "event_year": 1204,
                "event_date_label": "1204",
                "event_type": "crisis",
                "summary": "Konstantinopolis'in yağmalanması.",
                "importance_level": 4,
                "state_ids": [STATE_BYZANTINE_ID],
            },
            "00000000-0000-0000-0000-000000000001": {
                "id": "00000000-0000-0000-0000-000000000001",
                "title": "Kösedağ Muharebesi",
                "slug": "kosedag-muharebesi-1243",
                "event_year": 1243,
                "event_date_label": "3 Temmuz 1243",
                "event_type": "battle",
                "summary": "Anadolu'da beylikler döneminin önünü açan savaş.",
                "importance_level": 5,
                "state_ids": [STATE_OTTOMAN_ID],
            },
            "00000000-0000-0000-0000-000000000002": {
                "id": "00000000-0000-0000-0000-000000000002",
                "title": "Osmanlı Beyliği'nin Kuruluşu",
                "slug": "osmanli-kurulus-1299",
                "event_year": 1299,
                "event_date_label": "1299",
                "event_type": "foundation",
                "summary": "Söğüt merkezli beyliğin bağımsızlığını ilanı.",
                "importance_level": 5,
                "state_ids": [STATE_OTTOMAN_ID],
            },
            "00000000-0000-0000-0000-000000000003": {
                "id": "00000000-0000-0000-0000-000000000003",
                "title": "İstanbul'un Fethi",
                "slug": "istanbulun-fethi-1453",
                "event_year": 1453,
                "event_date_label": "29 Mayıs 1453",
                "event_type": "battle",
                "summary": "Fatih Sultan Mehmed'in İstanbul'u fethi.",
                "importance_level": 5,
                "state_ids": [STATE_OTTOMAN_ID, STATE_BYZANTINE_ID],
            },
            "00000000-0000-0000-0000-000000000004": {
                "id": "00000000-0000-0000-0000-000000000004",
                "title": "Coğrafi Keşiflerin Hızlanması",
                "slug": "cografi-kesifler-1492",
                "event_year": 1492,
                "event_date_label": "1492",
                "event_type": "discovery",
                "summary": "Avrupa'nın yeni deniz ticaret yolları araması.",
                "importance_level": 5,
                "state_ids": [STATE_OTTOMAN_ID],
            },
            "00000000-0000-0000-0000-000000000005": {
                "id": "00000000-0000-0000-0000-000000000005",
                "title": "Mercidabık ve Ridaniye Seferleri",
                "slug": "ridaniye-1517",
                "event_year": 1517,
                "event_date_label": "1517",
                "event_type": "battle",
                "summary": "Baharat Yolu ve Mısır'ın Osmanlı kontrolüne geçmesi.",
                "importance_level": 4,
                "state_ids": [STATE_OTTOMAN_ID],
            },
            "00000000-0000-0000-0000-000000000006": {
                "id": "00000000-0000-0000-0000-000000000006",
                "title": "Karlofça Antlaşması",
                "slug": "karlofca-1699",
                "event_year": 1699,
                "event_date_label": "26 Ocak 1699",
                "event_type": "treaty",
                "summary": "Osmanlı'nın ilk büyük toprak kaybı antlaşması.",
                "importance_level": 5,
                "state_ids": [STATE_OTTOMAN_ID],
            },
        }
        self.edges: list[dict[str, Any]] = [
            {
                "id": "e0-e1",
                "cause_event_id": "00000000-0000-0000-0000-000000000000",
                "effect_event_id": "00000000-0000-0000-0000-000000000001",
                "relation_type": "structural",
                "explanation": "Bölgesel güç dengelerinin zayıflaması.",
                "strength": 3,
            },
            {
                "id": "e1-e2",
                "cause_event_id": "00000000-0000-0000-0000-000000000001",
                "effect_event_id": "00000000-0000-0000-0000-000000000002",
                "relation_type": "structural",
                "explanation": "Selçuklu otoritesinin sarsılmasıyla uç beylikleri bağımsızlaştı.",
                "strength": 5,
            },
            {
                "id": "e2-e3",
                "cause_event_id": "00000000-0000-0000-0000-000000000002",
                "effect_event_id": "00000000-0000-0000-0000-000000000003",
                "relation_type": "direct",
                "explanation": "Balkanlar ve Anadolu'da güçlenen devlet başkenti hedefledi.",
                "strength": 5,
            },
            {
                "id": "e3-e4",
                "cause_event_id": "00000000-0000-0000-0000-000000000003",
                "effect_event_id": "00000000-0000-0000-0000-000000000004",
                "relation_type": "trigger",
                "explanation": "Doğu ticaret yollarındaki yeni düzen alternatif arayışı tetikledi.",
                "strength": 4,
            },
            {
                "id": "e4-e5",
                "cause_event_id": "00000000-0000-0000-0000-000000000004",
                "effect_event_id": "00000000-0000-0000-0000-000000000005",
                "relation_type": "consequence",
                "explanation": "Ticaret rekabeti Doğu Akdeniz hakimiyetini stratejik kıldı.",
                "strength": 3,
            },
            {
                "id": "e5-e6",
                "cause_event_id": "00000000-0000-0000-0000-000000000005",
                "effect_event_id": "00000000-0000-0000-0000-000000000006",
                "relation_type": "structural",
                "explanation": "Uzun vadeli mali ve askeri dönüşüm baskıları.",
                "strength": 2,
            },
        ]
        if with_cycle:
            # Introduce a cycle: E4 -> E2 and E3 -> E3-ancestor (E4 -> E3)
            self.edges.append(
                {
                    "id": "cycle-e4-e2",
                    "cause_event_id": "00000000-0000-0000-0000-000000000004",
                    "effect_event_id": "00000000-0000-0000-0000-000000000002",
                    "relation_type": "structural",
                    "explanation": "Döngü koruması testi için geri besleme kenarı.",
                    "strength": 2,
                }
            )
            self.edges.append(
                {
                    "id": "cycle-e4-e3",
                    "cause_event_id": "00000000-0000-0000-0000-000000000004",
                    "effect_event_id": "00000000-0000-0000-0000-000000000003",
                    "relation_type": "consequence",
                    "explanation": "Doğrudan kök düğüme geri dönen kenar.",
                    "strength": 2,
                }
            )

    async def get_filtered_graph(
        self,
        *,
        year_from: int | None = None,
        year_to: int | None = None,
        state_id: uuid.UUID | None = None,
        event_type: str | None = None,
        relation_type: str | None = None,
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        matched_edges: list[dict[str, Any]] = []
        state_str = str(state_id) if state_id else None
        for edge in self.edges:
            if relation_type is not None and edge["relation_type"] != relation_type:
                continue
            c_ev = self.events[edge["cause_event_id"]]
            e_ev = self.events[edge["effect_event_id"]]

            if year_from is not None and year_to is not None:
                if not (
                    year_from <= c_ev["event_year"] <= year_to
                    or year_from <= e_ev["event_year"] <= year_to
                ):
                    continue
            elif year_from is not None:
                if not (c_ev["event_year"] >= year_from or e_ev["event_year"] >= year_from):
                    continue
            elif (
                year_to is not None
                and not (c_ev["event_year"] <= year_to or e_ev["event_year"] <= year_to)
            ):
                continue

            if (
                event_type is not None
                and event_type not in {c_ev["event_type"], e_ev["event_type"]}
            ):
                continue

            if state_str is not None and (
                state_str not in c_ev["state_ids"] and state_str not in e_ev["state_ids"]
            ):
                continue

            matched_edges.append(edge)

        node_ids = {
            eid
            for edge in matched_edges
            for eid in (edge["cause_event_id"], edge["effect_event_id"])
        }
        nodes = sorted(
            [self.events[nid] for nid in node_ids],
            key=lambda n: (n["event_year"], n["title"]),
        )
        return nodes, matched_edges

    async def get_event_by_identifier(self, identifier: str) -> dict[str, Any] | None:
        if identifier in self.events:
            return self.events[identifier]
        for ev in self.events.values():
            if ev["slug"] == identifier:
                return ev
        return None

    async def get_edges_for_events(
        self,
        event_ids: set[str],
        *,
        direction: Literal["causes", "effects"],
    ) -> list[dict[str, Any]]:
        if direction == "causes":
            return [e for e in self.edges if e["effect_event_id"] in event_ids]
        return [e for e in self.edges if e["cause_event_id"] in event_ids]

    async def get_events_by_ids(self, event_ids: set[str]) -> dict[str, dict[str, Any]]:
        return {eid: self.events[eid] for eid in event_ids if eid in self.events}


class FakeStoryMapRepository:
    """In-memory repository containing published and unpublished StoryMaps."""

    def __init__(self) -> None:
        self.stories: list[dict[str, Any]] = [
            {
                "id": "aaaaaaaa-1111-1111-1111-111111111111",
                "title": "Söğüt'ten İstanbul'a Yükseliş",
                "slug": "sogutten-istanbula-yukselis",
                "subtitle": "1299'dan 1453'e Osmanlı'nın kuruluş ve yükseliş yolculuğu.",
                "era_label": "1299–1453",
                "estimated_minutes": 8,
                "is_published": True,
                "steps": [
                    # Deliberately out of order to verify step_order sorting
                    {
                        "id": "step-2",
                        "step_order": 2,
                        "target_year": 1453,
                        "title": "İstanbul'un Fethi",
                        "narration_md": (
                            "<p>Fatih Sultan Mehmed şehri fethetti.</p>"
                            '<script>alert("xss")</script>'
                            '<a href="javascript:evil()" onclick="steal()">Bağlantı</a>'
                        ),
                        "focus_state_id": STATE_OTTOMAN_ID,
                        "focus_event_id": "00000000-0000-0000-0000-000000000003",
                        "camera_bbox_json": {
                            "min_lon": 28.0,
                            "min_lat": 40.5,
                            "max_lon": 29.8,
                            "max_lat": 41.5,
                        },
                    },
                    {
                        "id": "step-1",
                        "step_order": 1,
                        "target_year": 1299,
                        "title": "Söğüt'te Kuruluş",
                        "narration_md": "<strong>Osman Gazi</strong> uç beyliğini kurdu.",
                        "focus_state_id": STATE_OTTOMAN_ID,
                        "focus_event_id": "00000000-0000-0000-0000-000000000002",
                        "camera_bbox_json": {
                            "min_lon": 29.0,
                            "min_lat": 39.5,
                            "max_lon": 31.0,
                            "max_lat": 40.8,
                        },
                    },
                ],
            },
            {
                "id": "bbbbbbbb-2222-2222-2222-222222222222",
                "title": "Taslak Tur — Henüz Yayında Değil",
                "slug": "taslak-yayinlanmamis-tur",
                "subtitle": "İç inceleme aşamasındaki taslak.",
                "era_label": "1500–1600",
                "estimated_minutes": 6,
                "is_published": False,
                "steps": [],
            },
        ]

    async def list_published(self) -> list[dict[str, Any]]:
        return [
            {
                "id": s["id"],
                "title": s["title"],
                "slug": s["slug"],
                "subtitle": s["subtitle"],
                "era_label": s["era_label"],
                "estimated_minutes": s["estimated_minutes"],
                "step_count": len(s["steps"]),
            }
            for s in self.stories
            if s["is_published"]
        ]

    async def get_published_by_slug(self, slug: str) -> dict[str, Any] | None:
        for s in self.stories:
            if s["slug"] == slug and s["is_published"]:
                return s
        return None


class FakeNotebookRepository:
    """In-memory repository for BookmarkNote CRUD and IDOR tests."""

    def __init__(self) -> None:
        self.items: dict[uuid.UUID, BookmarkNote] = {}

    async def list_by_user(
        self,
        *,
        user_id: uuid.UUID,
        target_type: str | None = None,
    ) -> list[BookmarkNote]:
        rows = [rec for rec in self.items.values() if rec.user_id == user_id]
        if target_type is not None:
            rows = [rec for rec in rows if rec.target_type == target_type]
        rows.sort(key=lambda r: (r.updated_at, r.created_at), reverse=True)
        return rows

    async def get_by_id(self, note_id: uuid.UUID) -> BookmarkNote | None:
        return self.items.get(note_id)

    async def create(
        self,
        *,
        user_id: uuid.UUID,
        target_type: str,
        target_id: uuid.UUID | None,
        target_year: int | None,
        title: str,
        note_md: str | None,
    ) -> BookmarkNote:
        now = datetime.now(UTC)
        rec = BookmarkNote(
            id=uuid.uuid4(),
            user_id=user_id,
            target_type=target_type,
            target_id=target_id,
            target_year=target_year,
            title=title,
            note_md=note_md,
            created_at=now,
            updated_at=now,
        )
        self.items[rec.id] = rec
        return rec

    async def update(
        self,
        record: BookmarkNote,
        *,
        title: str | None = None,
        update_title: bool = False,
        note_md: str | None = None,
        update_note_md: bool = False,
        target_year: int | None = None,
        update_target_year: bool = False,
    ) -> BookmarkNote:
        if update_title and title is not None:
            record.title = title
        if update_note_md:
            record.note_md = note_md
        if update_target_year:
            record.target_year = target_year
        record.updated_at = datetime.now(UTC)
        return record

    async def delete(self, record: BookmarkNote) -> None:
        self.items.pop(record.id, None)


def _make_user(role: str, email: str) -> User:
    now = datetime.now(UTC)
    return User(
        id=uuid.uuid4(),
        full_name=f"Kullanıcı {role}",
        email=email,
        password_hash="hashed",
        role=role,
        is_active=True,
        preferred_theme="light",
        created_at=now,
        updated_at=now,
    )


# ---------------------------------------------------------------------------
# Cause-Effect Tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_cause_effects_matrix_filters_and_validation() -> None:
    app = create_app()
    repo = FakeCauseEffectRepository()
    app.dependency_overrides[_get_cause_effect_service] = lambda: CauseEffectService(repo)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        all_resp = await client.get("/api/v1/cause-effects")
        assert all_resp.status_code == 200
        all_data = all_resp.json()
        assert all_data["total_edges"] == 6
        assert all_data["total_nodes"] == 7

        rel_resp = await client.get("/api/v1/cause-effects", params={"relation_type": "trigger"})
        assert rel_resp.status_code == 200
        rel_data = rel_resp.json()
        assert rel_data["total_edges"] == 1
        assert rel_data["edges"][0]["id"] == "e3-e4"

        year_resp = await client.get(
            "/api/v1/cause-effects",
            params={"year_from": 1450, "year_to": 1460, "state_id": STATE_BYZANTINE_ID},
        )
        assert year_resp.status_code == 200
        year_data = year_resp.json()
        edge_ids = {e["id"] for e in year_data["edges"]}
        assert edge_ids == {"e2-e3", "e3-e4"}

        type_resp = await client.get("/api/v1/cause-effects", params={"event_type": "treaty"})
        assert type_resp.status_code == 200
        assert type_resp.json()["total_edges"] == 1

        bad_range = await client.get(
            "/api/v1/cause-effects",
            params={"year_from": 1500, "year_to": 1400},
        )
        assert bad_range.status_code == 422


@pytest.mark.asyncio
async def test_cause_effect_chain_depth_boundary() -> None:
    app = create_app()
    repo = FakeCauseEffectRepository()
    app.dependency_overrides[_get_cause_effect_service] = lambda: CauseEffectService(repo)

    root_id = "00000000-0000-0000-0000-000000000003"  # İstanbul'un Fethi (1453)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp_d2 = await client.get(f"/api/v1/cause-effects/chain/{root_id}", params={"depth": 2})
        assert resp_d2.status_code == 200
        data_d2 = resp_d2.json()
        assert data_d2["root_event_id"] == root_id
        assert data_d2["max_depth"] == 2

        nodes_by_id = {n["id"]: n for n in data_d2["nodes"]}
        # Depth <= 2 includes: E1 (cause d=2), E2 (cause d=1),
        # E3 (root d=0), E4 (effect d=1), E5 (effect d=2).
        # Must EXCLUDE 3-hop events: E0 (1204) and E6 (1699)
        assert set(nodes_by_id.keys()) == {
            "00000000-0000-0000-0000-000000000001",
            "00000000-0000-0000-0000-000000000002",
            "00000000-0000-0000-0000-000000000003",
            "00000000-0000-0000-0000-000000000004",
            "00000000-0000-0000-0000-000000000005",
        }
        assert nodes_by_id["00000000-0000-0000-0000-000000000001"]["depth"] == 2
        assert nodes_by_id["00000000-0000-0000-0000-000000000001"]["direction"] == "cause"
        assert nodes_by_id["00000000-0000-0000-0000-000000000002"]["depth"] == 1
        assert nodes_by_id["00000000-0000-0000-0000-000000000003"]["depth"] == 0
        assert nodes_by_id["00000000-0000-0000-0000-000000000003"]["direction"] == "root"
        assert nodes_by_id["00000000-0000-0000-0000-000000000004"]["depth"] == 1
        assert nodes_by_id["00000000-0000-0000-0000-000000000004"]["direction"] == "effect"
        assert nodes_by_id["00000000-0000-0000-0000-000000000005"]["depth"] == 2

        resp_d1 = await client.get(f"/api/v1/cause-effects/chain/{root_id}", params={"depth": 1})
        assert resp_d1.status_code == 200
        d1_ids = {n["id"] for n in resp_d1.json()["nodes"]}
        assert d1_ids == {
            "00000000-0000-0000-0000-000000000002",
            "00000000-0000-0000-0000-000000000003",
            "00000000-0000-0000-0000-000000000004",
        }

        invalid_depth = await client.get(
            f"/api/v1/cause-effects/chain/{root_id}", params={"depth": 5}
        )
        assert invalid_depth.status_code == 422

        missing = await client.get("/api/v1/cause-effects/chain/olmayan-olay")
        assert missing.status_code == 404


@pytest.mark.asyncio
async def test_cause_effect_chain_cycle_protection() -> None:
    app = create_app()
    repo = FakeCauseEffectRepository(with_cycle=True)
    app.dependency_overrides[_get_cause_effect_service] = lambda: CauseEffectService(repo)

    root_id = "00000000-0000-0000-0000-000000000003"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get(f"/api/v1/cause-effects/chain/{root_id}", params={"depth": 2})
        assert resp.status_code == 200
        data = resp.json()
        node_ids = [n["id"] for n in data["nodes"]]
        # Every node must appear at most once despite cycles E4->E3 and E4->E2
        assert len(node_ids) == len(set(node_ids))
        root_node = next(n for n in data["nodes"] if n["id"] == root_id)
        assert root_node["depth"] == 0
        assert root_node["direction"] == "root"


# ---------------------------------------------------------------------------
# StoryMaps Tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_story_maps_published_only_ordered_and_sanitized() -> None:
    app = create_app()
    repo = FakeStoryMapRepository()
    app.dependency_overrides[_get_story_map_service] = lambda: StoryMapService(repo)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        list_resp = await client.get("/api/v1/story-maps")
        assert list_resp.status_code == 200
        list_data = list_resp.json()
        assert list_data["total"] == 1
        assert list_data["items"][0]["slug"] == "sogutten-istanbula-yukselis"
        assert list_data["items"][0]["step_count"] == 2

        # Unpublished draft must not be accessible
        draft_resp = await client.get("/api/v1/story-maps/taslak-yayinlanmamis-tur")
        assert draft_resp.status_code == 404

        detail_resp = await client.get("/api/v1/story-maps/sogutten-istanbula-yukselis")
        assert detail_resp.status_code == 200
        detail = detail_resp.json()
        steps = detail["steps"]
        assert [s["step_order"] for s in steps] == [1, 2]
        assert steps[0]["target_year"] == 1299
        assert steps[1]["target_year"] == 1453
        assert steps[1]["camera_bbox_json"]["min_lon"] == 28.0

        # Verify nh3 XSS sanitization on narration_md
        narration = steps[1]["narration_md"]
        assert "<script>" not in narration
        assert "alert(" not in narration
        assert "javascript:" not in narration
        assert "onclick" not in narration
        assert "Fatih Sultan Mehmed" in narration


# ---------------------------------------------------------------------------
# Notebook CRUD & IDOR Protection Tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_notebook_rbac_crud_sanitization_and_idor_protection() -> None:
    app = create_app()
    repo = FakeNotebookRepository()
    app.dependency_overrides[_get_notebook_service] = lambda: NotebookService(repo)

    user_a = _make_user("registered", "ayse@example.com")
    user_b = _make_user("registered", "mehmet@example.com")
    visitor_user = _make_user("visitor", "ziyaretci@example.com")
    admin_user = _make_user("admin", "admin@example.com")

    active_user: dict[str, User | None] = {"current": None}
    app.dependency_overrides[get_current_user_optional] = lambda: active_user["current"]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Unauthenticated -> 401
        unauth = await client.get("/api/v1/notebook")
        assert unauth.status_code == 401

        # 2. Visitor role -> 403
        active_user["current"] = visitor_user
        visitor_resp = await client.get("/api/v1/notebook")
        assert visitor_resp.status_code == 403

        # 3. User A creates two notes (one with XSS payload)
        active_user["current"] = user_a
        create_resp = await client.post(
            "/api/v1/notebook",
            json={
                "target_type": "event",
                "target_id": "00000000-0000-0000-0000-000000000003",
                "target_year": 1453,
                "title": "Fetih Notlarım",
                "note_md": (
                    "<p>Önemli tarih</p>"
                    "<script>document.cookie='x'</script>"
                    '<img src=x onerror="alert(1)">'
                    '<a href="javascript:alert(2)">tıkla</a>'
                ),
            },
        )
        assert create_resp.status_code == 201
        created = create_resp.json()
        note_a_id = created["id"]
        assert created["user_id"] == str(user_a.id)
        assert "<script>" not in (created["note_md"] or "")
        assert "onerror" not in (created["note_md"] or "")
        assert "javascript:" not in (created["note_md"] or "")
        assert "Önemli tarih" in (created["note_md"] or "")

        create_year_note = await client.post(
            "/api/v1/notebook",
            json={
                "target_type": "year",
                "target_year": 1299,
                "title": "Kuruluş Yılı",
                "note_md": "Söğüt kronolojisi.",
            },
        )
        assert create_year_note.status_code == 201

        # Filter by target_type
        list_all_a = await client.get("/api/v1/notebook")
        assert list_all_a.status_code == 200
        assert list_all_a.json()["total"] == 2

        list_event_a = await client.get("/api/v1/notebook", params={"target_type": "event"})
        assert list_event_a.status_code == 200
        assert list_event_a.json()["total"] == 1
        assert list_event_a.json()["items"][0]["id"] == note_a_id

        # 4. IDOR checks: User B cannot view, patch, or delete User A's note
        active_user["current"] = user_b
        list_b = await client.get("/api/v1/notebook")
        assert list_b.status_code == 200
        assert list_b.json()["total"] == 0

        idor_patch = await client.patch(
            f"/api/v1/notebook/{note_a_id}",
            json={"title": "Ele Geçirilen Başlık"},
        )
        assert idor_patch.status_code == 403

        idor_delete = await client.delete(f"/api/v1/notebook/{note_a_id}")
        assert idor_delete.status_code == 403

        # Even admin cannot modify/delete another user's private study note
        active_user["current"] = admin_user
        admin_idor_patch = await client.patch(
            f"/api/v1/notebook/{note_a_id}",
            json={"title": "Admin Müdahalesi"},
        )
        assert admin_idor_patch.status_code == 403

        # 5. User A updates and deletes own note
        active_user["current"] = user_a
        patch_resp = await client.patch(
            f"/api/v1/notebook/{note_a_id}",
            json={
                "title": "Fetih Notlarım (Güncel)",
                "note_md": "<strong>Güncel özet</strong><iframe src='https://evil.test'></iframe>",
            },
        )
        assert patch_resp.status_code == 200
        patched = patch_resp.json()
        assert patched["title"] == "Fetih Notlarım (Güncel)"
        assert "<iframe" not in (patched["note_md"] or "")
        assert "Güncel özet" in (patched["note_md"] or "")

        del_resp = await client.delete(f"/api/v1/notebook/{note_a_id}")
        assert del_resp.status_code == 204

        # Non-existent ID -> 404
        missing_del = await client.delete(f"/api/v1/notebook/{note_a_id}")
        assert missing_del.status_code == 404
