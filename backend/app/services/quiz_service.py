"""Business logic for 4-type quiz engine, PostGIS map grading, and adaptive analytics."""

from __future__ import annotations

import random
import uuid
from collections import defaultdict
from datetime import UTC, datetime
from typing import Any, Protocol

from fastapi import HTTPException, status

from app.models.quiz import Option, Question, QuizAnswer, QuizAssignment, QuizSession
from app.schemas.quiz import (
    CenturyMasteryItem,
    FocusCoords,
    MasteryLevelLiteral,
    QuizAnalyticsResponse,
    QuizAnswerFeedbackResponse,
    QuizAnswerSubmitRequest,
    QuizOptionPublic,
    QuizQuestionPublic,
    QuizSessionCompleteResponse,
    QuizSessionCreateRequest,
    QuizSessionStartResponse,
)

DEFAULT_CENTURIES: tuple[tuple[int, int], ...] = (
    (1200, 1299),
    (1300, 1399),
    (1400, 1499),
    (1500, 1599),
    (1600, 1699),
)
DEFAULT_MAP_TOLERANCE_KM = 150.0


class QuizRepositoryProtocol(Protocol):
    """Repository interface for quiz engine and adaptive analytics."""

    async def get_assignment_by_join_code(self, join_code: str) -> QuizAssignment | None: ...

    async def list_approved_questions(
        self,
        *,
        year_from: int | None = None,
        year_to: int | None = None,
        state_id: uuid.UUID | None = None,
        difficulty: str | None = None,
        question_types: list[str] | None = None,
        question_ids: list[uuid.UUID] | None = None,
    ) -> list[Question]: ...

    async def get_user_answer_history(self, user_id: uuid.UUID) -> list[dict[str, Any]]: ...

    async def get_user_sessions_summary(self, user_id: uuid.UUID) -> dict[str, int]: ...

    async def create_session(
        self,
        *,
        user_id: uuid.UUID | None,
        assignment_id: uuid.UUID | None,
        filter_json: dict[str, Any],
        total_questions: int,
    ) -> QuizSession: ...

    async def get_session_by_id(self, session_id: uuid.UUID) -> QuizSession | None: ...

    async def get_question_by_id(self, question_id: uuid.UUID) -> Question | None: ...

    async def get_existing_answer(
        self,
        session_id: uuid.UUID,
        question_id: uuid.UUID,
    ) -> QuizAnswer | None: ...

    async def evaluate_map_click(
        self,
        *,
        question_id: uuid.UUID,
        clicked_lat: float,
        clicked_lng: float,
        tolerance_km: float,
    ) -> dict[str, Any] | None: ...

    async def get_question_focus_context(self, question_id: uuid.UUID) -> dict[str, Any]: ...

    async def create_answer_and_update_session(
        self,
        *,
        session: QuizSession,
        question_id: uuid.UUID,
        selected_option_id: uuid.UUID | None,
        submitted_payload_json: dict[str, Any] | None,
        is_correct: bool,
        response_time_ms: int | None,
    ) -> QuizAnswer: ...

    async def complete_session(
        self,
        *,
        session: QuizSession,
        completed_at: datetime,
        duration_seconds: int,
        score_percent: float,
    ) -> QuizSession: ...


def _is_multi_pair_cause_effect(options: list[Option]) -> bool:
    """Return True if a cause_effect_match question has both cause and effect columns."""
    roles = {
        str(opt.metadata_json.get("pair_role"))
        for opt in options
        if isinstance(opt.metadata_json, dict) and opt.metadata_json.get("pair_role")
    }
    return "cause" in roles and "effect" in roles


def _serialize_public_question(question: Question, rng: random.Random) -> QuizQuestionPublic:
    """Serialize a question for quiz start without leaking answers or target coordinates."""
    public_options: list[QuizOptionPublic] = []

    if question.question_type == "map_click":
        # Never expose target coordinate options or target_geom before answering.
        public_options = []
    elif question.question_type == "chronology":
        shuffled = list(question.options)
        rng.shuffle(shuffled)
        public_options = [
            QuizOptionPublic(id=opt.id, option_text=opt.option_text) for opt in shuffled
        ]
    elif question.question_type == "cause_effect_match":
        is_multi_pair = _is_multi_pair_cause_effect(list(question.options))
        opts = list(question.options)
        rng.shuffle(opts)
        public_options = [
            QuizOptionPublic(
                id=opt.id,
                option_text=opt.option_text,
                pair_role=(
                    str(opt.metadata_json.get("pair_role"))
                    if is_multi_pair
                    and isinstance(opt.metadata_json, dict)
                    and opt.metadata_json.get("pair_role")
                    else None
                ),
            )
            for opt in opts
        ]
    else:
        # mcq
        opts = list(question.options)
        rng.shuffle(opts)
        public_options = [QuizOptionPublic(id=opt.id, option_text=opt.option_text) for opt in opts]

    return QuizQuestionPublic(
        id=question.id,
        prompt_text=question.prompt_text,
        question_type=question.question_type,  # type: ignore[arg-type]
        year_from=question.year_from,
        year_to=question.year_to,
        state_id=question.state_id,
        event_id=question.event_id,
        difficulty=question.difficulty,  # type: ignore[arg-type]
        options=public_options,
    )


def _century_bucket(year: int) -> tuple[int, int]:
    start = (year // 100) * 100
    return (start, start + 99)


def _classify_mastery(accuracy_percent: float) -> MasteryLevelLiteral:
    if accuracy_percent < 60.0:
        return "weak"
    if accuracy_percent < 80.0:
        return "developing"
    return "mastered"


def _compute_century_stats(history: list[dict[str, Any]]) -> list[CenturyMasteryItem]:
    """Aggregate accuracy per century from user answer history."""
    totals: dict[tuple[int, int], list[int]] = defaultdict(lambda: [0, 0])
    for bucket in DEFAULT_CENTURIES:
        totals[bucket] = [0, 0]

    for row in history:
        bucket = _century_bucket(int(row["year_from"]))
        totals[bucket][0] += 1
        if row["is_correct"]:
            totals[bucket][1] += 1

    items: list[CenturyMasteryItem] = []
    for start, end in sorted(totals.keys()):
        total_answered, correct_count = totals[(start, end)]
        accuracy = (
            round((correct_count / total_answered) * 100.0, 2) if total_answered > 0 else 0.0
        )
        items.append(
            CenturyMasteryItem(
                century_label=f"{start}-{end}",
                year_from=start,
                year_to=end,
                total_answered=total_answered,
                correct_count=correct_count,
                accuracy_percent=accuracy,
                mastery_level=_classify_mastery(accuracy),
            )
        )
    return items


def _latest_wrong_question_ids(history: list[dict[str, Any]]) -> list[uuid.UUID]:
    """Return distinct approved question IDs whose most recent user attempt was incorrect."""
    latest_by_question: dict[uuid.UUID, tuple[bool, str]] = {}
    for row in history:
        q_id = row["question_id"]
        if isinstance(q_id, str):
            q_id = uuid.UUID(q_id)
        latest_by_question[q_id] = (bool(row["is_correct"]), str(row.get("question_status", "")))
    return [
        q_id
        for q_id, (was_correct, q_status) in latest_by_question.items()
        if not was_correct and q_status == "approved"
    ]


class QuizService:
    """Service orchestrating quiz creation, 4-type grading, completion, and analytics."""

    def __init__(self, repo: QuizRepositoryProtocol) -> None:
        self._repo = repo

    async def start_session(
        self,
        *,
        payload: QuizSessionCreateRequest,
        current_user_id: uuid.UUID | None,
    ) -> QuizSessionStartResponse:
        """Create a new quiz session from approved questions or a teacher assignment."""
        assignment: QuizAssignment | None = None
        selected_questions: list[Question] = []

        if payload.join_code is not None:
            assignment = await self._repo.get_assignment_by_join_code(payload.join_code)
            if assignment is None or not assignment.is_active:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Katılım kodu geçersiz veya ödev aktif değil.",
                )
            now = datetime.now(UTC)
            if assignment.expires_at is not None:
                expires = assignment.expires_at
                if expires.tzinfo is None:
                    expires = expires.replace(tzinfo=UTC)
                if expires < now:
                    raise HTTPException(
                        status_code=status.HTTP_410_GONE,
                        detail="Bu sınıf ödevinin teslim süresi dolmuştur.",
                    )

            if assignment.question_ids_json:
                q_ids = [uuid.UUID(str(qid)) for qid in assignment.question_ids_json]
                pool = await self._repo.list_approved_questions(question_ids=q_ids)
                by_id = {q.id: q for q in pool}
                selected_questions = [by_id[qid] for qid in q_ids if qid in by_id]
            else:
                f = assignment.filter_json or {}
                state_id = uuid.UUID(str(f["state_id"])) if f.get("state_id") else None
                pool = await self._repo.list_approved_questions(
                    year_from=f.get("year_from"),
                    year_to=f.get("year_to"),
                    state_id=state_id,
                    difficulty=f.get("difficulty"),
                    question_types=f.get("question_types"),
                )
                count = int(f.get("count", payload.count))
                selected_questions = pool[: max(1, min(count, 30))]
        elif payload.mode == "retry_wrong":
            if current_user_id is None:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Yanlışları tekrar çözmek için giriş yapmanız gerekmektedir.",
                )
            history = await self._repo.get_user_answer_history(current_user_id)
            wrong_ids = _latest_wrong_question_ids(history)
            if not wrong_ids:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Tekrar çözülecek yanlış yanıtlanmış soru bulunamadı.",
                )
            pool = await self._repo.list_approved_questions(
                year_from=payload.year_from,
                year_to=payload.year_to,
                state_id=payload.state_id,
                difficulty=payload.difficulty,
                question_types=payload.question_types,
                question_ids=wrong_ids,
            )
            selected_questions = pool[: payload.count]
        elif payload.mode == "weak_areas":
            if current_user_id is None:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=(
                        "Zayıf dönemlere göre sınav başlatmak için giriş yapmanız gerekmektedir."
                    ),
                )
            history = await self._repo.get_user_answer_history(current_user_id)
            centuries = _compute_century_stats(history)
            weak_buckets = {
                (c.year_from, c.year_to)
                for c in centuries
                if c.total_answered > 0 and c.accuracy_percent < 70.0
            }
            pool = await self._repo.list_approved_questions(
                year_from=payload.year_from,
                year_to=payload.year_to,
                state_id=payload.state_id,
                difficulty=payload.difficulty,
                question_types=payload.question_types,
            )
            weak_pool = [q for q in pool if _century_bucket(q.year_from) in weak_buckets]
            other_pool = [q for q in pool if _century_bucket(q.year_from) not in weak_buckets]
            selected_questions = (weak_pool + other_pool)[: payload.count]
        else:
            pool = await self._repo.list_approved_questions(
                year_from=payload.year_from,
                year_to=payload.year_to,
                state_id=payload.state_id,
                difficulty=payload.difficulty,
                question_types=payload.question_types,
            )
            selected_questions = pool[: payload.count]

        if not selected_questions:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Seçilen filtrelere uygun onaylı soru bulunamadı.",
            )

        filter_snapshot: dict[str, Any] = {
            "mode": payload.mode,
            "year_from": payload.year_from,
            "year_to": payload.year_to,
            "state_id": str(payload.state_id) if payload.state_id else None,
            "difficulty": payload.difficulty,
            "question_types": payload.question_types,
            "join_code": payload.join_code,
            "question_ids": [str(q.id) for q in selected_questions],
        }
        session = await self._repo.create_session(
            user_id=current_user_id,
            assignment_id=assignment.id if assignment else None,
            filter_json=filter_snapshot,
            total_questions=len(selected_questions),
        )

        rng = random.Random(str(session.id))
        public_questions = [_serialize_public_question(q, rng) for q in selected_questions]

        return QuizSessionStartResponse(
            session_id=session.id,
            mode=payload.mode,
            assignment_id=assignment.id if assignment else None,
            assignment_title=assignment.title if assignment else None,
            total_questions=len(public_questions),
            questions=public_questions,
            created_at=session.created_at,
        )

    def _assert_session_access(
        self,
        session: QuizSession | None,
        current_user_id: uuid.UUID | None,
    ) -> QuizSession:
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Sınav oturumu bulunamadı.",
            )
        if session.user_id is not None and session.user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bu sınav oturumuna erişim yetkiniz bulunmamaktadır.",
            )
        return session

    async def submit_answer(
        self,
        *,
        session_id: uuid.UUID,
        payload: QuizAnswerSubmitRequest,
        current_user_id: uuid.UUID | None,
    ) -> QuizAnswerFeedbackResponse:
        """Grade a single answer across all 4 question types and return map focus context."""
        session = self._assert_session_access(
            await self._repo.get_session_by_id(session_id),
            current_user_id,
        )
        if session.completed_at is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Bu sınav oturumu zaten tamamlanmıştır.",
            )

        session_q_ids = (session.filter_json or {}).get("question_ids")
        if session_q_ids and str(payload.question_id) not in session_q_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Bu soru mevcut sınav oturumuna ait değildir.",
            )

        existing = await self._repo.get_existing_answer(session_id, payload.question_id)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu soru bu oturumda zaten yanıtlanmıştır.",
            )

        question = await self._repo.get_question_by_id(payload.question_id)
        if question is None or question.status != "approved":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Onaylı soru bulunamadı.",
            )

        is_correct = False
        option_feedback: str | None = None
        distance_km: float | None = None
        tolerance_km: float | None = None
        focus_coords: FocusCoords | None = None
        focus_year: int = question.year_from
        submitted_payload: dict[str, Any] = {}
        selected_option_id: uuid.UUID | None = None
        correct_option_ids: list[uuid.UUID] = []

        options_by_id = {opt.id: opt for opt in question.options}

        if question.question_type == "mcq":
            if payload.selected_option_id is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Çoktan seçmeli sorularda selected_option_id zorunludur.",
                )
            chosen = options_by_id.get(payload.selected_option_id)
            if chosen is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Seçilen şık bu soruya ait değil.",
                )
            selected_option_id = chosen.id
            is_correct = bool(chosen.is_correct)
            option_feedback = chosen.feedback_text
            correct_option_ids = [opt.id for opt in question.options if opt.is_correct]
            submitted_payload = {"selected_option_id": str(chosen.id)}

        elif question.question_type == "map_click":
            if payload.clicked_lat is None or payload.clicked_lng is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Harita tıklama sorusunda clicked_lat ve clicked_lng zorunludur.",
                )
            tolerance_km = DEFAULT_MAP_TOLERANCE_KM
            for opt in question.options:
                if isinstance(opt.metadata_json, dict) and opt.metadata_json.get("tolerance_km"):
                    tolerance_km = float(opt.metadata_json["tolerance_km"])
                    if opt.feedback_text:
                        option_feedback = opt.feedback_text
                    break

            geo_result = await self._repo.evaluate_map_click(
                question_id=question.id,
                clicked_lat=payload.clicked_lat,
                clicked_lng=payload.clicked_lng,
                tolerance_km=tolerance_km,
            )
            if geo_result is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Bu harita sorusu için hedef geometri tanımlı değil.",
                )
            is_correct = bool(geo_result["is_correct"])
            distance_km = float(geo_result["distance_km"])
            focus_coords = FocusCoords(
                lat=float(geo_result["target_lat"]),
                lng=float(geo_result["target_lng"]),
            )
            if geo_result.get("event_year") is not None:
                focus_year = int(geo_result["event_year"])
            submitted_payload = {
                "clicked_lat": payload.clicked_lat,
                "clicked_lng": payload.clicked_lng,
                "distance_km": distance_km,
                "tolerance_km": tolerance_km,
            }

        elif question.question_type == "chronology":
            if not payload.ordered_option_ids:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Kronoloji sorusunda ordered_option_ids dizisi zorunludur.",
                )
            expected_options = sorted(question.options, key=lambda o: (o.sort_order, str(o.id)))
            expected_ids = [opt.id for opt in expected_options]
            if len(payload.ordered_option_ids) != len(expected_ids) or set(
                payload.ordered_option_ids
            ) != set(expected_ids):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Gönderilen sıralama dizisi sorunun tüm öğelerini eksiksiz içermelidir.",
                )
            is_correct = payload.ordered_option_ids == expected_ids
            correct_option_ids = expected_ids
            submitted_payload = {
                "ordered_option_ids": [str(oid) for oid in payload.ordered_option_ids]
            }

        elif question.question_type == "cause_effect_match":
            if _is_multi_pair_cause_effect(list(question.options)):
                if not payload.matched_pairs:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail="Eşleştirme sorusunda matched_pairs alanı zorunludur.",
                    )
                cause_opts = [
                    opt
                    for opt in question.options
                    if isinstance(opt.metadata_json, dict)
                    and opt.metadata_json.get("pair_role") == "cause"
                ]
                effect_opts = [
                    opt
                    for opt in question.options
                    if isinstance(opt.metadata_json, dict)
                    and opt.metadata_json.get("pair_role") == "effect"
                ]
                cause_ids = {opt.id for opt in cause_opts}
                effect_ids = {opt.id for opt in effect_opts}
                if len(payload.matched_pairs) != len(cause_ids):
                    is_correct = False
                else:
                    seen_causes: set[uuid.UUID] = set()
                    seen_effects: set[uuid.UUID] = set()
                    all_matched = True
                    for pair in payload.matched_pairs:
                        if (
                            pair.cause_option_id not in cause_ids
                            or pair.effect_option_id not in effect_ids
                            or pair.cause_option_id in seen_causes
                            or pair.effect_option_id in seen_effects
                        ):
                            all_matched = False
                            break
                        seen_causes.add(pair.cause_option_id)
                        seen_effects.add(pair.effect_option_id)
                        c_opt = options_by_id[pair.cause_option_id]
                        e_opt = options_by_id[pair.effect_option_id]
                        c_key = (c_opt.metadata_json or {}).get("pair_key", c_opt.sort_order)
                        e_key = (e_opt.metadata_json or {}).get("pair_key", e_opt.sort_order)
                        if c_key != e_key:
                            all_matched = False
                            break
                    is_correct = all_matched
                correct_option_ids = [opt.id for opt in cause_opts + effect_opts]
                submitted_payload = {
                    "matched_pairs": [
                        {
                            "cause_option_id": str(p.cause_option_id),
                            "effect_option_id": str(p.effect_option_id),
                        }
                        for p in payload.matched_pairs
                    ]
                }
            else:
                if payload.selected_option_id is None:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail="Neden-sonuç sorusunda selected_option_id zorunludur.",
                    )
                chosen = options_by_id.get(payload.selected_option_id)
                if chosen is None:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail="Seçilen neden-sonuç seçeneği bu soruya ait değil.",
                    )
                selected_option_id = chosen.id
                is_correct = bool(chosen.is_correct)
                option_feedback = chosen.feedback_text
                correct_option_ids = [opt.id for opt in question.options if opt.is_correct]
                submitted_payload = {"selected_option_id": str(chosen.id)}

        if focus_coords is None:
            ctx = await self._repo.get_question_focus_context(question.id)
            if ctx["focus_lat"] is not None and ctx["focus_lng"] is not None:
                focus_coords = FocusCoords(lat=ctx["focus_lat"], lng=ctx["focus_lng"])
            if ctx["event_year"] is not None:
                focus_year = int(ctx["event_year"])

        answer = await self._repo.create_answer_and_update_session(
            session=session,
            question_id=question.id,
            selected_option_id=selected_option_id,
            submitted_payload_json=submitted_payload,
            is_correct=is_correct,
            response_time_ms=payload.response_time_ms,
        )

        return QuizAnswerFeedbackResponse(
            answer_id=answer.id,
            session_id=session.id,
            question_id=question.id,
            question_type=question.question_type,  # type: ignore[arg-type]
            is_correct=is_correct,
            explanation=question.explanation,
            option_feedback=option_feedback,
            distance_km=distance_km,
            tolerance_km=tolerance_km,
            focus_coords=focus_coords,
            focus_year=focus_year,
            state_id=question.state_id,
            event_id=question.event_id,
            correct_option_ids=correct_option_ids,
        )

    async def complete_session(
        self,
        *,
        session_id: uuid.UUID,
        current_user_id: uuid.UUID | None,
    ) -> QuizSessionCompleteResponse:
        """Finalize a quiz session and compute total score and elapsed duration."""
        session = self._assert_session_access(
            await self._repo.get_session_by_id(session_id),
            current_user_id,
        )
        answered_count = len(session.answers)
        if session.completed_at is not None:
            return QuizSessionCompleteResponse(
                session_id=session.id,
                total_questions=session.total_questions,
                answered_count=answered_count,
                correct_count=session.correct_count,
                score_percent=session.score_percent,
                duration_seconds=session.duration_seconds or 0,
                completed_at=session.completed_at,
            )

        now = datetime.now(UTC)
        created = session.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=UTC)
        duration_seconds = max(0, int((now - created).total_seconds()))
        score_percent = (
            round((session.correct_count / session.total_questions) * 100.0, 2)
            if session.total_questions > 0
            else 0.0
        )

        completed = await self._repo.complete_session(
            session=session,
            completed_at=now,
            duration_seconds=duration_seconds,
            score_percent=score_percent,
        )
        return QuizSessionCompleteResponse(
            session_id=completed.id,
            total_questions=completed.total_questions,
            answered_count=answered_count,
            correct_count=completed.correct_count,
            score_percent=completed.score_percent,
            duration_seconds=completed.duration_seconds or 0,
            completed_at=completed.completed_at or now,
        )

    async def get_my_analytics(self, *, current_user_id: uuid.UUID) -> QuizAnalyticsResponse:
        """Return century-level mastery and weak-period recommendations for the user."""
        summary = await self._repo.get_user_sessions_summary(current_user_id)
        history = await self._repo.get_user_answer_history(current_user_id)
        centuries = _compute_century_stats(history)
        weak_centuries = sorted(
            [c for c in centuries if c.total_answered > 0 and c.accuracy_percent < 70.0],
            key=lambda c: c.accuracy_percent,
        )
        total_answered = len(history)
        total_correct = sum(1 for row in history if row["is_correct"])
        overall_accuracy = (
            round((total_correct / total_answered) * 100.0, 2) if total_answered > 0 else 0.0
        )
        retry_wrong_count = len(_latest_wrong_question_ids(history))

        return QuizAnalyticsResponse(
            total_sessions=summary["total_sessions"],
            completed_sessions=summary["completed_sessions"],
            total_answered=total_answered,
            total_correct=total_correct,
            overall_accuracy_percent=overall_accuracy,
            retry_wrong_count=retry_wrong_count,
            centuries=centuries,
            weak_centuries=weak_centuries,
        )
