"""Tests for 4-type Quiz Engine, PostGIS Map Grading, Analytics, and Teacher Studio APIs."""

from __future__ import annotations

import csv
import io
import math
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient
from shapely.geometry import Point, Polygon

from app.core.deps import get_current_user_optional
from app.main import create_app
from app.models.quiz import Option, Question, QuizAnswer, QuizAssignment, QuizSession
from app.models.user import User
from app.routers.quizzes import _get_quiz_service
from app.routers.teacher import _get_teacher_service
from app.services.quiz_service import QuizService
from app.services.teacher_service import TeacherService, sanitize_csv_cell

# ---------------------------------------------------------------------------
# Helpers & in-memory doubles
# ---------------------------------------------------------------------------

OTTOMAN_STATE_ID = uuid.UUID("11111111-1111-1111-1111-111111111111")
SELJUK_STATE_ID = uuid.UUID("22222222-2222-2222-2222-222222222222")
ISTANBUL_EVENT_ID = uuid.UUID("33333333-3333-3333-3333-333333333333")


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0088
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _make_user(
    *,
    role: str,
    full_name: str,
    email: str,
    user_id: uuid.UUID | None = None,
) -> User:
    now = datetime.now(UTC)
    return User(
        id=user_id or uuid.uuid4(),
        full_name=full_name,
        email=email,
        password_hash="argon2id-stub",
        role=role,
        is_active=True,
        preferred_theme="light",
        created_at=now,
        updated_at=now,
    )


class InMemoryQuizTeacherStore:
    """Shared in-memory store backing both FakeQuizRepository and FakeTeacherRepository."""

    def __init__(self) -> None:
        now = datetime.now(UTC)
        self.admin_id = uuid.UUID("99999999-9999-9999-9999-999999999999")
        self.questions: dict[uuid.UUID, Question] = {}
        self.question_geoms: dict[uuid.UUID, Any] = {}
        self.question_event_years: dict[uuid.UUID, int] = {}
        self.assignments: dict[uuid.UUID, QuizAssignment] = {}
        self.sessions: dict[uuid.UUID, QuizSession] = {}
        self.answers: list[QuizAnswer] = []
        self.users: dict[uuid.UUID, User] = {}

        # 1) Approved MCQ (13th century: 1243)
        q_mcq_id = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1")
        q_mcq = Question(
            id=q_mcq_id,
            prompt_text="1243 Kösedağ Muharebesi'ni hangi güç kazanmıştır?",
            question_type="mcq",
            year_from=1243,
            year_to=1250,
            state_id=SELJUK_STATE_ID,
            event_id=None,
            difficulty="easy",
            explanation="Baycu Noyan komutasındaki İlhanlı/Moğol ordusu galip gelmiştir.",
            status="approved",
            created_by=self.admin_id,
            approved_by=self.admin_id,
            created_at=now,
            updated_at=now,
        )
        q_mcq.options = [
            Option(
                id=uuid.UUID("aaaa0001-0000-0000-0000-000000000001"),
                question_id=q_mcq_id,
                option_text="İlhanlı / Moğol Kuvvetleri",
                sort_order=1,
                is_correct=True,
                feedback_text="Doğru yanıt!",
                metadata_json=None,
                created_at=now,
                updated_at=now,
            ),
            Option(
                id=uuid.UUID("aaaa0001-0000-0000-0000-000000000002"),
                question_id=q_mcq_id,
                option_text="Venedik Cumhuriyeti",
                sort_order=2,
                is_correct=False,
                feedback_text="Venedik bir deniz gücüdür.",
                metadata_json=None,
                created_at=now,
                updated_at=now,
            ),
        ]
        self.questions[q_mcq_id] = q_mcq
        self.q_mcq = q_mcq

        # 2) Approved MAP_CLICK (Point: Istanbul 1453, tolerance 120 km)
        q_map_id = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2")
        q_map = Question(
            id=q_map_id,
            prompt_text="1453'te fethedilen İstanbul'u haritada işaretleyin.",
            question_type="map_click",
            year_from=1450,
            year_to=1460,
            state_id=OTTOMAN_STATE_ID,
            event_id=ISTANBUL_EVENT_ID,
            difficulty="easy",
            explanation="İstanbul Boğazı'nın Marmara'ya açıldığı noktadadır.",
            status="approved",
            created_by=self.admin_id,
            approved_by=self.admin_id,
            created_at=now,
            updated_at=now,
        )
        q_map.options = [
            Option(
                id=uuid.UUID("aaaa0002-0000-0000-0000-000000000001"),
                question_id=q_map_id,
                option_text="İstanbul (41.01, 28.97)",
                sort_order=1,
                is_correct=True,
                feedback_text="Boğaziçi ve Haliç girişi.",
                metadata_json={"tolerance_km": 120, "lat": 41.01, "lng": 28.97},
                created_at=now,
                updated_at=now,
            )
        ]
        self.questions[q_map_id] = q_map
        self.question_geoms[q_map_id] = Point(28.97, 41.01)
        self.question_event_years[q_map_id] = 1453
        self.q_map = q_map

        # 2b) Approved MAP_CLICK (Polygon: Anatolia box)
        q_poly_id = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa6")
        q_poly = Question(
            id=q_poly_id,
            prompt_text="Anadolu Beylikleri merkez bölgesini haritada tıklayın.",
            question_type="map_click",
            year_from=1300,
            year_to=1350,
            state_id=OTTOMAN_STATE_ID,
            event_id=None,
            difficulty="medium",
            explanation="İç Anadolu poligonu.",
            status="approved",
            created_by=self.admin_id,
            approved_by=self.admin_id,
            created_at=now,
            updated_at=now,
        )
        q_poly.options = [
            Option(
                id=uuid.UUID("aaaa0006-0000-0000-0000-000000000001"),
                question_id=q_poly_id,
                option_text="İç Anadolu Poligonu",
                sort_order=1,
                is_correct=True,
                feedback_text="Poligon içi doğru.",
                metadata_json={"tolerance_km": 50},
                created_at=now,
                updated_at=now,
            )
        ]
        self.questions[q_poly_id] = q_poly
        self.question_geoms[q_poly_id] = Polygon(
            [(30.0, 38.0), (35.0, 38.0), (35.0, 41.0), (30.0, 41.0)]
        )
        self.q_poly = q_poly

        # 3) Approved CHRONOLOGY (14th-15th century)
        q_chr_id = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3")
        q_chr = Question(
            id=q_chr_id,
            prompt_text="Osmanlı olaylarını kronolojik sıralayın:",
            question_type="chronology",
            year_from=1299,
            year_to=1453,
            state_id=OTTOMAN_STATE_ID,
            event_id=None,
            difficulty="medium",
            explanation="1299 -> 1326 -> 1453",
            status="approved",
            created_by=self.admin_id,
            approved_by=self.admin_id,
            created_at=now,
            updated_at=now,
        )
        q_chr.options = [
            Option(
                id=uuid.UUID("aaaa0003-0000-0000-0000-000000000001"),
                question_id=q_chr_id,
                option_text="Söğüt Kuruluş",
                sort_order=1,
                is_correct=True,
                feedback_text="1299",
                metadata_json={"year": 1299, "correct_position": 1},
                created_at=now,
                updated_at=now,
            ),
            Option(
                id=uuid.UUID("aaaa0003-0000-0000-0000-000000000002"),
                question_id=q_chr_id,
                option_text="Bursa'nın Fethi",
                sort_order=2,
                is_correct=True,
                feedback_text="1326",
                metadata_json={"year": 1326, "correct_position": 2},
                created_at=now,
                updated_at=now,
            ),
            Option(
                id=uuid.UUID("aaaa0003-0000-0000-0000-000000000003"),
                question_id=q_chr_id,
                option_text="İstanbul'un Fethi",
                sort_order=3,
                is_correct=True,
                feedback_text="1453",
                metadata_json={"year": 1453, "correct_position": 3},
                created_at=now,
                updated_at=now,
            ),
        ]
        self.questions[q_chr_id] = q_chr
        self.q_chr = q_chr

        # 4a) Approved CAUSE_EFFECT_MATCH (single-choice like seeded data, 16th century)
        q_ce_single_id = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4")
        q_ce_single = Question(
            id=q_ce_single_id,
            prompt_text="1516 Mercidabık Zaferi'nin doğrudan sonucu nedir?",
            question_type="cause_effect_match",
            year_from=1516,
            year_to=1518,
            state_id=OTTOMAN_STATE_ID,
            event_id=None,
            difficulty="medium",
            explanation="Suriye'nin alınması 1517 Ridaniye seferinin yolunu açtı.",
            status="approved",
            created_by=self.admin_id,
            approved_by=self.admin_id,
            created_at=now,
            updated_at=now,
        )
        q_ce_single.options = [
            Option(
                id=uuid.UUID("aaaa0004-0000-0000-0000-000000000001"),
                question_id=q_ce_single_id,
                option_text="1517 Ridaniye ve Mısır'ın Fethi",
                sort_order=1,
                is_correct=True,
                feedback_text="Doğru neden-sonuç bağı!",
                metadata_json={"pair_role": "effect"},
                created_at=now,
                updated_at=now,
            ),
            Option(
                id=uuid.UUID("aaaa0004-0000-0000-0000-000000000002"),
                question_id=q_ce_single_id,
                option_text="Karlofça Antlaşması",
                sort_order=2,
                is_correct=False,
                feedback_text="Karlofça 1699'dadır.",
                metadata_json=None,
                created_at=now,
                updated_at=now,
            ),
        ]
        self.questions[q_ce_single_id] = q_ce_single
        self.q_ce_single = q_ce_single

        # 4b) Approved CAUSE_EFFECT_MATCH (multi-pair mode, 17th century)
        q_ce_pair_id = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa5")
        q_ce_pair = Question(
            id=q_ce_pair_id,
            prompt_text="Aşağıdaki neden-sonuç çiftlerini eşleştirin:",
            question_type="cause_effect_match",
            year_from=1683,
            year_to=1699,
            state_id=OTTOMAN_STATE_ID,
            event_id=None,
            difficulty="hard",
            explanation="II. Viyana -> Karlofça; Çaldıran -> Doğu güvenliği.",
            status="approved",
            created_by=self.admin_id,
            approved_by=self.admin_id,
            created_at=now,
            updated_at=now,
        )
        q_ce_pair.options = [
            Option(
                id=uuid.UUID("aaaa0005-0000-0000-0000-000000000001"),
                question_id=q_ce_pair_id,
                option_text="II. Viyana Bozgunu",
                sort_order=1,
                is_correct=True,
                feedback_text=None,
                metadata_json={"pair_role": "cause", "pair_key": "p1"},
                created_at=now,
                updated_at=now,
            ),
            Option(
                id=uuid.UUID("aaaa0005-0000-0000-0000-000000000002"),
                question_id=q_ce_pair_id,
                option_text="1699 Karlofça Antlaşması",
                sort_order=1,
                is_correct=True,
                feedback_text=None,
                metadata_json={"pair_role": "effect", "pair_key": "p1"},
                created_at=now,
                updated_at=now,
            ),
            Option(
                id=uuid.UUID("aaaa0005-0000-0000-0000-000000000003"),
                question_id=q_ce_pair_id,
                option_text="1514 Çaldıran Zaferi",
                sort_order=2,
                is_correct=True,
                feedback_text=None,
                metadata_json={"pair_role": "cause", "pair_key": "p2"},
                created_at=now,
                updated_at=now,
            ),
            Option(
                id=uuid.UUID("aaaa0005-0000-0000-0000-000000000004"),
                question_id=q_ce_pair_id,
                option_text="Doğu Anadolu'nun Güvenceye Alınması",
                sort_order=2,
                is_correct=True,
                feedback_text=None,
                metadata_json={"pair_role": "effect", "pair_key": "p2"},
                created_at=now,
                updated_at=now,
            ),
        ]
        self.questions[q_ce_pair_id] = q_ce_pair
        self.q_ce_pair = q_ce_pair

        # 5) PENDING question — MUST NEVER appear in quiz sessions!
        q_pending_id = uuid.UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1")
        q_pending = Question(
            id=q_pending_id,
            prompt_text="Onay bekleyen soru kesinlikle sınavda çıkmamalıdır.",
            question_type="mcq",
            year_from=1453,
            year_to=1453,
            state_id=OTTOMAN_STATE_ID,
            event_id=None,
            difficulty="easy",
            explanation="Beklemede.",
            status="pending",
            created_by=self.admin_id,
            approved_by=None,
            created_at=now,
            updated_at=now,
        )
        q_pending.options = [
            Option(
                id=uuid.UUID("bbbb0001-0000-0000-0000-000000000001"),
                question_id=q_pending_id,
                option_text="Seçenek A",
                sort_order=1,
                is_correct=True,
                created_at=now,
                updated_at=now,
            )
        ]
        self.questions[q_pending_id] = q_pending


class FakeQuizRepository:
    """In-memory QuizRepository using Shapely/Haversine to mirror PostGIS spatial checks."""

    def __init__(self, store: InMemoryQuizTeacherStore) -> None:
        self._store = store

    async def get_assignment_by_join_code(self, join_code: str) -> QuizAssignment | None:
        for assignment in self._store.assignments.values():
            if assignment.join_code == join_code:
                return assignment
        return None

    async def list_approved_questions(
        self,
        *,
        year_from: int | None = None,
        year_to: int | None = None,
        state_id: uuid.UUID | None = None,
        difficulty: str | None = None,
        question_types: list[str] | None = None,
        question_ids: list[uuid.UUID] | None = None,
    ) -> list[Question]:
        results: list[Question] = []
        for q in self._store.questions.values():
            if q.status != "approved":
                continue
            if year_from is not None and q.year_to < year_from:
                continue
            if year_to is not None and q.year_from > year_to:
                continue
            if state_id is not None and q.state_id != state_id:
                continue
            if difficulty is not None and q.difficulty != difficulty:
                continue
            if question_types and q.question_type not in question_types:
                continue
            if question_ids is not None and q.id not in question_ids:
                continue
            results.append(q)
        results.sort(key=lambda item: (item.year_from, item.created_at))
        return results

    async def get_user_answer_history(self, user_id: uuid.UUID) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        for ans in self._store.answers:
            session = self._store.sessions.get(ans.session_id)
            if session is None or session.user_id != user_id:
                continue
            q = self._store.questions[ans.question_id]
            rows.append(
                {
                    "answer_id": ans.id,
                    "session_id": ans.session_id,
                    "question_id": ans.question_id,
                    "is_correct": ans.is_correct,
                    "created_at": ans.created_at,
                    "year_from": q.year_from,
                    "year_to": q.year_to,
                    "question_status": q.status,
                }
            )
        rows.sort(key=lambda r: r["created_at"])
        return rows

    async def get_user_sessions_summary(self, user_id: uuid.UUID) -> dict[str, int]:
        user_sessions = [s for s in self._store.sessions.values() if s.user_id == user_id]
        return {
            "total_sessions": len(user_sessions),
            "completed_sessions": sum(1 for s in user_sessions if s.completed_at is not None),
        }

    async def create_session(
        self,
        *,
        user_id: uuid.UUID | None,
        assignment_id: uuid.UUID | None,
        filter_json: dict[str, Any],
        total_questions: int,
    ) -> QuizSession:
        now = datetime.now(UTC)
        session = QuizSession(
            id=uuid.uuid4(),
            user_id=user_id,
            assignment_id=assignment_id,
            filter_json=filter_json,
            total_questions=total_questions,
            correct_count=0,
            score_percent=0.0,
            duration_seconds=None,
            completed_at=None,
            created_at=now,
            updated_at=now,
        )
        session.answers = []
        self._store.sessions[session.id] = session
        return session

    async def get_session_by_id(self, session_id: uuid.UUID) -> QuizSession | None:
        return self._store.sessions.get(session_id)

    async def get_question_by_id(self, question_id: uuid.UUID) -> Question | None:
        return self._store.questions.get(question_id)

    async def get_existing_answer(
        self,
        session_id: uuid.UUID,
        question_id: uuid.UUID,
    ) -> QuizAnswer | None:
        for ans in self._store.answers:
            if ans.session_id == session_id and ans.question_id == question_id:
                return ans
        return None

    async def evaluate_map_click(
        self,
        *,
        question_id: uuid.UUID,
        clicked_lat: float,
        clicked_lng: float,
        tolerance_km: float,
    ) -> dict[str, Any] | None:
        geom = self._store.question_geoms.get(question_id)
        if geom is None:
            return None
        click_pt = Point(clicked_lng, clicked_lat)
        is_contained = bool(geom.contains(click_pt))
        centroid = geom.centroid
        if is_contained:
            distance_km = 0.0
        elif isinstance(geom, Point):
            distance_km = round(_haversine_km(clicked_lat, clicked_lng, geom.y, geom.x), 2)
        else:
            # Approximate boundary distance for polygon test double
            nearest_dist_deg = geom.distance(click_pt)
            distance_km = round(nearest_dist_deg * 111.0, 2)
        within_tolerance = distance_km <= tolerance_km
        return {
            "is_correct": is_contained or within_tolerance,
            "is_contained": is_contained,
            "within_tolerance": within_tolerance,
            "distance_km": distance_km,
            "target_lat": float(centroid.y),
            "target_lng": float(centroid.x),
            "event_year": self._store.question_event_years.get(question_id),
        }

    async def get_question_focus_context(self, question_id: uuid.UUID) -> dict[str, Any]:
        geom = self._store.question_geoms.get(question_id)
        centroid = geom.centroid if geom is not None else None
        return {
            "focus_lat": float(centroid.y) if centroid is not None else None,
            "focus_lng": float(centroid.x) if centroid is not None else None,
            "event_year": self._store.question_event_years.get(question_id),
        }

    async def create_answer_and_update_session(
        self,
        *,
        session: QuizSession,
        question_id: uuid.UUID,
        selected_option_id: uuid.UUID | None,
        submitted_payload_json: dict[str, Any] | None,
        is_correct: bool,
        response_time_ms: int | None,
    ) -> QuizAnswer:
        answer = QuizAnswer(
            id=uuid.uuid4(),
            session_id=session.id,
            question_id=question_id,
            selected_option_id=selected_option_id,
            submitted_payload_json=submitted_payload_json,
            is_correct=is_correct,
            response_time_ms=response_time_ms,
            created_at=datetime.now(UTC),
        )
        self._store.answers.append(answer)
        session.answers.append(answer)
        if is_correct:
            session.correct_count += 1
        if session.total_questions > 0:
            session.score_percent = round(
                (session.correct_count / session.total_questions) * 100.0,
                2,
            )
        return answer

    async def complete_session(
        self,
        *,
        session: QuizSession,
        completed_at: datetime,
        duration_seconds: int,
        score_percent: float,
    ) -> QuizSession:
        session.completed_at = completed_at
        session.duration_seconds = duration_seconds
        session.score_percent = score_percent
        return session


class FakeTeacherRepository:
    """In-memory TeacherRepository sharing state with FakeQuizRepository."""

    def __init__(self, store: InMemoryQuizTeacherStore) -> None:
        self._store = store

    async def create_pending_question(
        self,
        *,
        created_by: uuid.UUID,
        prompt_text: str,
        question_type: str,
        year_from: int,
        year_to: int,
        state_id: uuid.UUID | None,
        event_id: uuid.UUID | None,
        target_lat: float | None,
        target_lng: float | None,
        difficulty: str,
        explanation: str | None,
        options_data: list[dict[str, Any]],
    ) -> Question:
        now = datetime.now(UTC)
        q_id = uuid.uuid4()
        q = Question(
            id=q_id,
            prompt_text=prompt_text,
            question_type=question_type,
            year_from=year_from,
            year_to=year_to,
            state_id=state_id,
            event_id=event_id,
            difficulty=difficulty,
            explanation=explanation,
            status="pending",
            review_note=None,
            created_by=created_by,
            approved_by=None,
            created_at=now,
            updated_at=now,
        )
        q.options = [
            Option(
                id=uuid.uuid4(),
                question_id=q_id,
                option_text=opt["option_text"],
                sort_order=opt["sort_order"],
                is_correct=opt["is_correct"],
                feedback_text=opt.get("feedback_text"),
                metadata_json=opt.get("metadata_json"),
                created_at=now,
                updated_at=now,
            )
            for opt in options_data
        ]
        self._store.questions[q_id] = q
        if target_lat is not None and target_lng is not None:
            self._store.question_geoms[q_id] = Point(target_lng, target_lat)
        return q

    async def list_questions_by_creator(
        self,
        *,
        teacher_id: uuid.UUID,
        status_filter: str | None = None,
    ) -> list[Question]:
        items = [
            q
            for q in self._store.questions.values()
            if q.created_by == teacher_id
            and (status_filter is None or q.status == status_filter)
        ]
        items.sort(key=lambda q: q.created_at, reverse=True)
        return items

    async def join_code_exists(self, join_code: str) -> bool:
        return any(a.join_code == join_code for a in self._store.assignments.values())

    async def create_assignment(
        self,
        *,
        teacher_id: uuid.UUID,
        title: str,
        join_code: str,
        filter_json: dict[str, Any] | None,
        question_ids_json: list[str] | None,
        expires_at: datetime | None,
    ) -> QuizAssignment:
        now = datetime.now(UTC)
        assignment = QuizAssignment(
            id=uuid.uuid4(),
            teacher_id=teacher_id,
            title=title,
            join_code=join_code,
            filter_json=filter_json,
            question_ids_json=question_ids_json,
            expires_at=expires_at,
            is_active=True,
            created_at=now,
            updated_at=now,
        )
        self._store.assignments[assignment.id] = assignment
        return assignment

    async def list_assignments_by_teacher(self, teacher_id: uuid.UUID) -> list[QuizAssignment]:
        items = [a for a in self._store.assignments.values() if a.teacher_id == teacher_id]
        items.sort(key=lambda a: a.created_at, reverse=True)
        return items

    async def get_assignment_by_id(self, assignment_id: uuid.UUID) -> QuizAssignment | None:
        return self._store.assignments.get(assignment_id)

    async def get_assignment_attempts(self, assignment_id: uuid.UUID) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        for s in self._store.sessions.values():
            if s.assignment_id != assignment_id:
                continue
            user = self._store.users.get(s.user_id) if s.user_id else None
            rows.append(
                {
                    "session_id": s.id,
                    "total_questions": s.total_questions,
                    "correct_count": s.correct_count,
                    "score_percent": s.score_percent,
                    "duration_seconds": s.duration_seconds,
                    "completed_at": s.completed_at,
                    "created_at": s.created_at,
                    "student_name": user.full_name if user else None,
                    "student_email": user.email if user else None,
                }
            )
        return rows


def _build_test_app(
    store: InMemoryQuizTeacherStore,
    current_user_holder: dict[str, User | None],
):
    app = create_app()
    quiz_service = QuizService(FakeQuizRepository(store))
    teacher_service = TeacherService(FakeTeacherRepository(store))

    async def _override_user() -> User | None:
        return current_user_holder["user"]

    app.dependency_overrides[_get_quiz_service] = lambda: quiz_service
    app.dependency_overrides[_get_teacher_service] = lambda: teacher_service
    app.dependency_overrides[get_current_user_optional] = _override_user
    return app


# ---------------------------------------------------------------------------
# 7.1 & Security: Start Session & Zero Answer Leakage
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_quiz_start_excludes_pending_and_leaks_zero_answers() -> None:
    store = InMemoryQuizTeacherStore()
    holder: dict[str, User | None] = {"user": None}  # Guest / visitor
    app = _build_test_app(store, holder)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post("/api/v1/quizzes/sessions", json={"count": 20})

    assert resp.status_code == 201
    data = resp.json()
    assert data["total_questions"] == 6  # Only 6 approved questions, pending excluded!
    returned_ids = {q["id"] for q in data["questions"]}
    assert "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1" not in returned_ids

    raw_text = resp.text
    for forbidden_key in (
        "is_correct",
        "feedback_text",
        "explanation",
        "target_geom",
        "tolerance_km",
        "sort_order",
        "correct_position",
        "41.01",
        "28.97",
    ):
        assert forbidden_key not in raw_text, f"Sızdırılan alan tespit edildi: {forbidden_key}"

    by_id = {q["id"]: q for q in data["questions"]}
    # map_click must have empty options
    assert by_id[str(store.q_map.id)]["options"] == []
    assert by_id[str(store.q_poly.id)]["options"] == []
    # single-choice cause_effect_match must NOT leak pair_role on only the correct option
    for opt in by_id[str(store.q_ce_single.id)]["options"]:
        assert opt["pair_role"] is None
    # multi-pair cause_effect_match exposes cause/effect roles
    roles = {opt["pair_role"] for opt in by_id[str(store.q_ce_pair.id)]["options"]}
    assert roles == {"cause", "effect"}


# ---------------------------------------------------------------------------
# 7.2: All 4 Question Types Grading + PostGIS Map Tolerance
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_four_question_types_grading_and_map_tolerance() -> None:
    store = InMemoryQuizTeacherStore()
    holder: dict[str, User | None] = {"user": None}
    app = _build_test_app(store, holder)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        start_resp = await client.post("/api/v1/quizzes/sessions", json={"count": 10})
        assert start_resp.status_code == 201
        session_id = start_resp.json()["session_id"]

        # 1) MCQ — correct
        mcq_resp = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_mcq.id),
                "selected_option_id": str(store.q_mcq.options[0].id),
                "response_time_ms": 2100,
            },
        )
        assert mcq_resp.status_code == 200
        mcq_data = mcq_resp.json()
        assert mcq_data["is_correct"] is True
        assert mcq_data["focus_year"] == 1243
        assert mcq_data["state_id"] == str(SELJUK_STATE_ID)
        assert "İlhanlı" in mcq_data["explanation"]

        # Duplicate answer -> 409
        dup_resp = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_mcq.id),
                "selected_option_id": str(store.q_mcq.options[0].id),
            },
        )
        assert dup_resp.status_code == 409

        # 2a) MAP_CLICK (Point within 120 km tolerance: ~35 km from Istanbul)
        map_ok = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_map.id),
                "clicked_lat": 41.20,
                "clicked_lng": 29.25,
            },
        )
        assert map_ok.status_code == 200
        map_ok_data = map_ok.json()
        assert map_ok_data["is_correct"] is True
        assert map_ok_data["distance_km"] < 120.0
        assert map_ok_data["tolerance_km"] == 120.0
        assert map_ok_data["focus_year"] == 1453
        assert map_ok_data["focus_coords"] == {"lat": 41.01, "lng": 28.97}

        # 2b) MAP_CLICK (Polygon containment: point inside (30..35, 38..41))
        poly_ok = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_poly.id),
                "clicked_lat": 39.5,
                "clicked_lng": 32.5,
            },
        )
        assert poly_ok.status_code == 200
        assert poly_ok.json()["is_correct"] is True
        assert poly_ok.json()["distance_km"] == 0.0

        # 3) CHRONOLOGY — exact order match
        chr_ok = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_chr.id),
                "ordered_option_ids": [str(opt.id) for opt in store.q_chr.options],
            },
        )
        assert chr_ok.status_code == 200
        assert chr_ok.json()["is_correct"] is True

        # 4a) CAUSE_EFFECT_MATCH (single-choice) — wrong option
        ce_single_wrong = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_ce_single.id),
                "selected_option_id": str(store.q_ce_single.options[1].id),
            },
        )
        assert ce_single_wrong.status_code == 200
        assert ce_single_wrong.json()["is_correct"] is False
        expected_ce_id = str(store.q_ce_single.options[0].id)
        assert ce_single_wrong.json()["correct_option_ids"] == [expected_ce_id]

        # 4b) CAUSE_EFFECT_MATCH (multi-pair) — exact pair match
        ce_pair_ok = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_ce_pair.id),
                "matched_pairs": [
                    {
                        "cause_option_id": str(store.q_ce_pair.options[0].id),
                        "effect_option_id": str(store.q_ce_pair.options[1].id),
                    },
                    {
                        "cause_option_id": str(store.q_ce_pair.options[2].id),
                        "effect_option_id": str(store.q_ce_pair.options[3].id),
                    },
                ],
            },
        )
        assert ce_pair_ok.status_code == 200
        assert ce_pair_ok.json()["is_correct"] is True

        # Complete session
        complete_resp = await client.post(f"/api/v1/quizzes/sessions/{session_id}/complete")
        assert complete_resp.status_code == 200
        comp = complete_resp.json()
        assert comp["total_questions"] == 6
        assert comp["answered_count"] == 6
        assert comp["correct_count"] == 5
        assert comp["score_percent"] == 83.33
        assert comp["completed_at"] is not None


@pytest.mark.asyncio
async def test_map_click_outside_tolerance_fails() -> None:
    store = InMemoryQuizTeacherStore()
    holder: dict[str, User | None] = {"user": None}
    app = _build_test_app(store, holder)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        start_resp = await client.post(
            "/api/v1/quizzes/sessions",
            json={"question_types": ["map_click"], "count": 5},
        )
        session_id = start_resp.json()["session_id"]

        # Click in Vienna (~1270 km from Istanbul) -> False
        resp = await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_map.id),
                "clicked_lat": 48.20,
                "clicked_lng": 16.37,
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["is_correct"] is False
        assert body["distance_km"] > 1000.0
        assert body["focus_coords"] == {"lat": 41.01, "lng": 28.97}


# ---------------------------------------------------------------------------
# 7.3: Adaptive Analytics, Weak Areas & Retry Wrong
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_analytics_weak_centuries_and_retry_wrong() -> None:
    store = InMemoryQuizTeacherStore()
    student = _make_user(role="registered", full_name="Ayşe Yılmaz", email="ayse@example.com")
    store.users[student.id] = student
    holder: dict[str, User | None] = {"user": None}
    app = _build_test_app(store, holder)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Guest cannot access analytics or retry_wrong
        assert (await client.get("/api/v1/quizzes/analytics/me")).status_code == 401
        assert (
            await client.post("/api/v1/quizzes/sessions", json={"mode": "retry_wrong"})
        ).status_code == 401

        # Authenticate as registered student
        holder["user"] = student
        s_resp = await client.post("/api/v1/quizzes/sessions", json={"count": 10})
        session_id = s_resp.json()["session_id"]

        # Answer 1200-1299 MCQ WRONG, 1400-1499 MAP_CLICK CORRECT
        await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_mcq.id),
                "selected_option_id": str(store.q_mcq.options[1].id),  # wrong
            },
        )
        await client.post(
            f"/api/v1/quizzes/sessions/{session_id}/answer",
            json={
                "question_id": str(store.q_map.id),
                "clicked_lat": 41.01,
                "clicked_lng": 28.97,  # exact hit
            },
        )
        await client.post(f"/api/v1/quizzes/sessions/{session_id}/complete")

        # Check century analytics
        an_resp = await client.get("/api/v1/quizzes/analytics/me")
        assert an_resp.status_code == 200
        an = an_resp.json()
        assert an["total_sessions"] == 1
        assert an["completed_sessions"] == 1
        assert an["total_answered"] == 2
        assert an["total_correct"] == 1
        assert an["overall_accuracy_percent"] == 50.0
        assert an["retry_wrong_count"] == 1

        weak_labels = [c["century_label"] for c in an["weak_centuries"]]
        assert "1200-1299" in weak_labels
        assert "1400-1499" not in weak_labels

        # Start retry_wrong session -> should return ONLY the wrongly answered MCQ
        retry_resp = await client.post(
            "/api/v1/quizzes/sessions",
            json={"mode": "retry_wrong", "count": 5},
        )
        assert retry_resp.status_code == 201
        retry_data = retry_resp.json()
        assert retry_data["total_questions"] == 1
        assert retry_data["questions"][0]["id"] == str(store.q_mcq.id)

        # Start weak_areas session -> should put 1200-1299 question first
        weak_resp = await client.post(
            "/api/v1/quizzes/sessions",
            json={"mode": "weak_areas", "count": 3},
        )
        assert weak_resp.status_code == 201
        assert weak_resp.json()["questions"][0]["id"] == str(store.q_mcq.id)


# ---------------------------------------------------------------------------
# 7.4: Teacher Studio, RBAC, IDOR & CSV Formula Injection Protection
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_teacher_studio_rbac_idor_and_csv_injection_protection() -> None:
    store = InMemoryQuizTeacherStore()
    teacher_a = _make_user(role="teacher", full_name="Mehmet Hoca", email="mehmet@okul.edu.tr")
    teacher_b = _make_user(role="teacher", full_name="Zeynep Hoca", email="zeynep@okul.edu.tr")
    # Student with malicious CSV injection payload in full_name!
    malicious_student = _make_user(
        role="registered",
        full_name="=CMD|' /C calc'!A0",
        email="+attacker@example.com",
    )
    store.users[teacher_a.id] = teacher_a
    store.users[teacher_b.id] = teacher_b
    store.users[malicious_student.id] = malicious_student

    holder: dict[str, User | None] = {"user": malicious_student}
    app = _build_test_app(store, holder)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Registered student gets 403 on teacher endpoints
        forbidden = await client.get("/api/v1/teacher/questions")
        assert forbidden.status_code == 403

        # Switch to Teacher A: propose a question (status MUST be forced to 'pending')
        holder["user"] = teacher_a
        prop_resp = await client.post(
            "/api/v1/teacher/questions",
            json={
                "prompt_text": (
                    "1389 I. Kosova Muharebesi'nde şehit düşen padişah kimdir? "
                    "<script>alert(1)</script>"
                ),
                "question_type": "mcq",
                "year_from": 1389,
                "year_to": 1389,
                "difficulty": "easy",
                "explanation": "I. Murad savaş meydanında şehit düşmüştür.",
                "options": [
                    {"option_text": "I. Murad", "sort_order": 1, "is_correct": True},
                    {"option_text": "II. Mehmed", "sort_order": 2, "is_correct": False},
                ],
            },
        )
        assert prop_resp.status_code == 201
        q_data = prop_resp.json()
        assert q_data["status"] == "pending"
        assert "<script>" not in q_data["prompt_text"]

        # List Teacher A's own questions
        list_q = await client.get("/api/v1/teacher/questions")
        assert list_q.status_code == 200
        assert list_q.json()["total"] == 1

        # Create classroom assignment with dangerous title starting with '-' for CSV escaping test
        assign_resp = await client.post(
            "/api/v1/teacher/assignments",
            json={
                "title": "-1+1 15. Yuzyil Sinavi",
                "question_ids": [str(store.q_mcq.id)],
                "expires_at": (datetime.now(UTC) + timedelta(days=7)).isoformat(),
            },
        )
        assert assign_resp.status_code == 201
        assignment = assign_resp.json()
        assignment_id = assignment["id"]
        join_code = assignment["join_code"]
        assert len(join_code) == 6
        assert join_code.isalnum() and join_code == join_code.upper()

        # Malicious student joins via join_code and completes the assignment
        holder["user"] = malicious_student
        join_resp = await client.post(
            "/api/v1/quizzes/sessions",
            json={"join_code": join_code},
        )
        assert join_resp.status_code == 201
        assert join_resp.json()["assignment_id"] == assignment_id
        s_id = join_resp.json()["session_id"]

        await client.post(
            f"/api/v1/quizzes/sessions/{s_id}/answer",
            json={
                "question_id": str(store.q_mcq.id),
                "selected_option_id": str(store.q_mcq.options[0].id),
            },
        )
        await client.post(f"/api/v1/quizzes/sessions/{s_id}/complete")

        # IDOR CHECK: Teacher B MUST get 403 on Teacher A's assignment report & CSV export!
        holder["user"] = teacher_b
        idor_report = await client.get(f"/api/v1/teacher/assignments/{assignment_id}/report")
        assert idor_report.status_code == 403
        idor_csv = await client.get(f"/api/v1/teacher/assignments/{assignment_id}/export.csv")
        assert idor_csv.status_code == 403

        # Teacher A accesses report -> 200
        holder["user"] = teacher_a
        rep_resp = await client.get(f"/api/v1/teacher/assignments/{assignment_id}/report")
        assert rep_resp.status_code == 200
        rep = rep_resp.json()
        assert rep["total_attempts"] == 1
        assert rep["completed_attempts"] == 1
        assert rep["average_score_percent"] == 100.0

        # Teacher A exports CSV -> 200 and ALL formula cells are escaped with leading "'"
        csv_resp = await client.get(f"/api/v1/teacher/assignments/{assignment_id}/export.csv")
        assert csv_resp.status_code == 200
        assert "text/csv" in csv_resp.headers["content-type"]
        rows = list(csv.reader(io.StringIO(csv_resp.text)))
        assert len(rows) == 2
        data_row = rows[1]
        assert data_row[0].startswith("'-1+1")
        assert data_row[2].startswith("'=CMD|")
        assert data_row[3].startswith("'+attacker@example.com")


def test_sanitize_csv_cell_neutralizes_all_formula_prefixes() -> None:
    assert sanitize_csv_cell("=SUM(A1:A5)") == "'=SUM(A1:A5)"
    assert sanitize_csv_cell("+1+2") == "'+1+2"
    assert sanitize_csv_cell("-2+3") == "'-2+3"
    assert sanitize_csv_cell("@HYPERLINK(\"http://evil\")") == "'@HYPERLINK(\"http://evil\")"
    assert sanitize_csv_cell("  =1+1") == "'  =1+1"
    assert sanitize_csv_cell("Normal Ogrenci") == "Normal Ogrenci"
    assert sanitize_csv_cell(None) == ""
