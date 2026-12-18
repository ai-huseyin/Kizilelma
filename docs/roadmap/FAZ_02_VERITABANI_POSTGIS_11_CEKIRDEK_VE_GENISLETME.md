# FAZ 02 — Veritabanı: PostGIS 11 Çekirdek ve 7 Genişletme Tablosu

## Fazın Amacı ve Çıktıları
PostgreSQL 16 + PostGIS (`SRID 4326`) + `pg_trgm` eklentilerini aktif etmek; rapordaki **11 zorunlu çekirdek tabloyu** ve **7 profesyonel genişletme tablosunu** SQLAlchemy 2.0 + GeoAlchemy2 modelleriyle tanımlamak; Alembic migration zincirini, tüm `CHECK` kısıtlarını, `GIST`, bileşik `B-Tree` ve `pg_trgm` indekslerini oluşturmak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_02_VERITABANI_POSTGIS_11_CEKIRDEK_VE_GENISLETME.md`
- `backend/app/core/config.py`

## Detaylı Atomik To-Do Listesi
- [ ] **2.1 Async Veritabanı Motoru:** `backend/app/db/session.py` (`create_async_engine`, `async_sessionmaker`, `get_db` dependency) ve `backend/app/db/base.py` (UUID PK, `TimestampMixin`) oluştur.
- [ ] **2.2 Çekirdek Modeller (1–6):** `users`, `states`, `rulers`, `borders` (`MultiPolygon` 4326), `events` (`Point` 4326), `event_states` modellerini `backend/app/models/` altında tanımla.
- [ ] **2.3 Çekirdek Modeller (7–11):** `cause_effects` (`cause_event_id <> effect_event_id` CHECK), `questions` (`target_geom` Geometry 4326), `options`, `quiz_sessions`, `quiz_answers` modellerini tanımla.
- [ ] **2.4 Genişletme Modelleri (12–18):** `routes` (`LineString` 4326), `story_maps`, `story_steps`, `quiz_assignments` (`join_code` 6-char unique), `bookmarks_notes`, `refresh_tokens`, `audit_logs` modellerini tanımla.
- [ ] **2.5 Alembic Yapılandırması ve İlk Migration:** Async Alembic `env.py` yapılandır; `CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS pg_trgm;` içeren ilk migration'ı üret ve `GIST`, `(valid_from_year, valid_to_year)` B-Tree, `gin_trgm_ops` indekslerini ekle.
- [ ] **2.6 Şema & Kısıt Testleri:** Tablo varlıklarını, FK cascade davranışlarını, `CHECK` kısıtlarını (ör. `valid_to_year >= valid_from_year`, `cause_event_id <> effect_event_id`) doğrulayan entegrasyon testlerini yaz.

## Güvenlik & Performans Kontrol Noktaları
- [ ] Tüm mekansal sütunlarda `GIST` indeksi mevcut (`borders.geom`, `events.location`, `routes.geom`, `questions.target_geom`).
- [ ] Yıl aralığı sorguları için `(valid_from_year, valid_to_year)` bileşik `B-Tree` indeksi mevcut.
- [ ] `states.name` ve `events.title` üzerinde Türkçe arama için `pg_trgm` GIN indeksi mevcut.

## Doğrulama Komutları ve Kabul Kriterleri
- `alembic upgrade head` temiz PostGIS veritabanında hatasız çalışır.
- `pytest tests/test_db_schema.py` tüm 18 tablo ve kısıt testlerinden geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(db): add 18 postgis models, alembic migrations and spatial/trgm indexes`
