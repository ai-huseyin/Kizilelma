# 00_MASTER_INDEX.md — KronoHarita Sistem Mimarisi ve 14 Fazlı Yol Haritası

**Proje:** KronoHarita — İnteraktif Zaman Çizelgeli Tarih Atlası ve Dinamik Değerlendirme Sistemi  
**Hedef Platformlar:** Web (PWA) + Android (Capacitor APK/AAB)  
**İlk Veri Kapsamı:** 1200–1700 Anadolu, Balkanlar, Yakın Doğu ve Avrupa Çevresi (Tüm dünya ve çağlara genişletilebilir mimari)

---

## 1. Sistem Mimarisi (3 Katmanlı)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        İSTEMCİ KATMANI (Tek Kod Tabanı)                 │
│  React 18 + TS (strict) + Vite + Tailwind + Leaflet (Canvas) + Zustand  │
│  ┌─────────────────────────┐      ┌──────────────────────────────────┐  │
│  │   Web / PWA (Workbox)   │      │  Android APK/AAB (Capacitor.js)  │  │
│  │   IndexedDB Offline     │      │  Safe Area + Back-Stack + Prefs  │  │
│  └────────────┬────────────┘      └────────────────┬─────────────────┘  │
└───────────────┼────────────────────────────────────┼────────────────────┘
                │ HTTPS / REST JSON + GeoJSON + ETag │
┌───────────────▼────────────────────────────────────▼────────────────────┐
│                        UYGULAMA KATMANI (FastAPI)                       │
│  Async FastAPI + Pydantic v2 + SlowAPI + Argon2id + JWT + RBAC          │
│  Routers ──▶ Services ──▶ Repositories (SQLAlchemy 2.0 + GeoAlchemy2)   │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ asyncpg (Pool)
┌────────────────────────────────────▼────────────────────────────────────┐
│                        VERİ KATMANI (PostgreSQL 16)                     │
│  PostGIS (SRID 4326, GIST) + B-Tree (valid_from/to) + pg_trgm (GIN)     │
│  11 Çekirdek Tablo + 7 Genişletme Tablosu (Alembic Migrations)          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Tam Veritabanı Şeması (18 Tablo)

Tüm tablolarda `created_at` (`TIMESTAMPTZ DEFAULT now()`) ve uygun olanlarda `updated_at` bulunur. Geometri sütunları `SRID 4326` (WGS84) kullanır.

### A) 11 Zorunlu Çekirdek Tablo
| # | Tablo | Temel Sütunlar & Kısıtlar | İndeksler |
| :--- | :--- | :--- | :--- |
| 1 | `users` | `id (UUID PK)`, `full_name`, `email (UNIQUE)`, `password_hash`, `role (visitor\|registered\|teacher\|admin)`, `is_active`, `preferred_theme (light\|dark)`, `last_login_at` | `email`, `role` |
| 2 | `states` | `id (UUID PK)`, `name`, `slug (UNIQUE)`, `short_summary`, `full_description`, `capital_name`, `founding_year`, `dissolution_year`, `color_hex`, `region_tag` | `slug`, `pg_trgm(name)` |
| 3 | `rulers` | `id (UUID PK)`, `state_id (FK states)`, `name`, `title`, `reign_start_year`, `reign_end_year`, `biography_summary`, `portrait_note`, `CHECK (reign_end_year >= reign_start_year)` | `(state_id, reign_start_year, reign_end_year)` |
| 4 | `borders` | `id (UUID PK)`, `state_id (FK states)`, `valid_from_year`, `valid_to_year`, `geom (MultiPolygon, 4326)`, `area_km2`, `source_note`, `CHECK (valid_to_year >= valid_from_year)` | `GIST(geom)`, `(valid_from_year, valid_to_year)` |
| 5 | `events` | `id (UUID PK)`, `title`, `slug (UNIQUE)`, `event_year`, `event_date_label`, `event_type (battle\|treaty\|foundation\|reform\|discovery\|crisis)`, `summary`, `detail_md`, `location (Point, 4326)`, `importance_level (1..5)` | `GIST(location)`, `event_year`, `event_type`, `pg_trgm(title)` |
| 6 | `event_states` | `event_id (FK events)`, `state_id (FK states)`, `involvement_role (belligerent\|victor\|signatory\|affected)`, `PK(event_id, state_id)` | `state_id` |
| 7 | `cause_effects` | `id (UUID PK)`, `cause_event_id (FK events)`, `effect_event_id (FK events)`, `relation_type (direct\|structural\|trigger\|consequence)`, `explanation`, `strength (1..5)`, `CHECK (cause_event_id <> effect_event_id)` | `cause_event_id`, `effect_event_id` |
| 8 | `questions` | `id (UUID PK)`, `prompt_text`, `question_type (mcq\|map_click\|chronology\|cause_effect_match)`, `year_from`, `year_to`, `state_id (FK nullable)`, `event_id (FK nullable)`, `target_geom (Geometry nullable, 4326)`, `difficulty (easy\|medium\|hard)`, `explanation`, `status (pending\|approved\|rejected)`, `review_note`, `created_by (FK users)`, `approved_by (FK users nullable)` | `status`, `(year_from, year_to)`, `question_type`, `GIST(target_geom)` |
| 9 | `options` | `id (UUID PK)`, `question_id (FK questions ON DELETE CASCADE)`, `option_text`, `sort_order`, `is_correct`, `feedback_text`, `metadata_json (JSONB)` | `question_id` |
| 10 | `quiz_sessions` | `id (UUID PK)`, `user_id (FK users nullable)`, `assignment_id (FK quiz_assignments nullable)`, `filter_json (JSONB)`, `total_questions`, `correct_count`, `score_percent`, `duration_seconds`, `completed_at` | `user_id`, `assignment_id`, `completed_at` |
| 11 | `quiz_answers` | `id (UUID PK)`, `session_id (FK quiz_sessions ON DELETE CASCADE)`, `question_id (FK questions)`, `selected_option_id (FK options nullable)`, `submitted_payload_json (JSONB)`, `is_correct`, `response_time_ms` | `session_id`, `question_id` |

### B) 7 Profesyonel Genişletme Tablosu
| # | Tablo | Temel Sütunlar & Amaç | İndeksler |
| :--- | :--- | :--- | :--- |
| 12 | `routes` | `id`, `name`, `route_type (trade\|campaign\|migration\|maritime)`, `valid_from_year`, `valid_to_year`, `state_id (nullable)`, `summary`, `geom (LineString, 4326)`, `color_hex` | `GIST(geom)`, `(valid_from_year, valid_to_year)` |
| 13 | `story_maps` | `id`, `title`, `slug (UNIQUE)`, `subtitle`, `era_label`, `estimated_minutes`, `is_published`, `created_by (FK users)` | `slug`, `is_published` |
| 14 | `story_steps` | `id`, `story_map_id (FK story_maps ON DELETE CASCADE)`, `step_order`, `target_year`, `title`, `narration_md`, `focus_state_id (nullable)`, `focus_event_id (nullable)`, `camera_bbox_json (JSONB)` | `(story_map_id, step_order)` |
| 15 | `quiz_assignments` | `id`, `teacher_id (FK users)`, `title`, `join_code (UNIQUE 6-char)`, `filter_json (JSONB)`, `question_ids_json (JSONB)`, `expires_at`, `is_active` | `join_code`, `teacher_id` |
| 16 | `bookmarks_notes` | `id`, `user_id (FK users ON DELETE CASCADE)`, `target_type (state\|event\|year\|story)`, `target_id (nullable)`, `target_year (nullable)`, `title`, `note_md` | `(user_id, target_type)` |
| 17 | `refresh_tokens` | `id`, `user_id (FK users ON DELETE CASCADE)`, `token_hash (UNIQUE)`, `device_info`, `expires_at`, `revoked_at` | `user_id`, `token_hash` |
| 18 | `audit_logs` | `id`, `actor_user_id (FK users nullable)`, `action`, `entity_type`, `entity_id`, `diff_json (JSONB)`, `ip_hash`, `created_at` | `(entity_type, entity_id)`, `created_at` |

---

## 3. Tasarım Token Özeti ("Arşiv Kartografyası")

| Token | Aydınlık (Parşömen & Mürekkep) | Karanlık (Gece Gözlemevi) | Kullanım |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F6F2E9` | `#121417` | Ana sayfa / harita altlığı |
| `--bg-surface` | `#ECE5D6` | `#1A1D22` | Yan paneller, zaman çizelgesi |
| `--bg-elevated` | `#FBF9F4` | `#22262D` | Kartlar, modal ve drawer |
| `--text-primary` | `#1C1917` | `#EAE4D7` | Ana metin ve başlıklar |
| `--text-secondary` | `#57534E` | `#A39E93` | İkincil açıklamalar |
| `--accent-crimson` | `#8B2635` | `#B84A58` | Ana aksiyon, Kızılelma vurgusu |
| `--accent-brass` | `#9A6B2F` | `#C89B54` | Zaman çizelgesi, aktif dönem |
| `--accent-navy` | `#244C66` | `#5B8BA8` | Bilgi, harita odak, bağlantı |
| `--accent-olive` | `#3D6B4F` | `#4E8A65` | Doğru yanıt, onaylandı |
| `--border-hairline` | `rgba(28,25,23,0.12)` | `rgba(234,228,215,0.12)` | 1px ince ayırıcılar |

**Font Aileleri:** `Cormorant Garamond` (Serif başlık/devlet), `Plus Jakarta Sans` (UI), `JetBrains Mono` (`tabular-nums` yıllar/koordinatlar).

---

## 4. 14 Fazlı İlerleme Takibi

- [x] **Faz 01:** [FAZ_01_PROJE_ISKELETI_DOCKER_VE_GUVENLIK_TEMELI.md](FAZ_01_PROJE_ISKELETI_DOCKER_VE_GUVENLIK_TEMELI.md) — Monorepo, Docker, FastAPI/Vite iskeleti, CI, `.gitignore`
- [x] **Faz 02:** [FAZ_02_VERITABANI_POSTGIS_11_CEKIRDEK_VE_GENISLETME.md](FAZ_02_VERITABANI_POSTGIS_11_CEKIRDEK_VE_GENISLETME.md) — 18 tablo ORM, Alembic migration, GIST/B-Tree/pg_trgm
- [x] **Faz 03:** [FAZ_03_TARIHSEL_SEED_1200_1700_VE_GIS_DOGRULAMA.md](FAZ_03_TARIHSEL_SEED_1200_1700_VE_GIS_DOGRULAMA.md) — 1200–1700 devlet, sınır, hükümdar, olay, rota, soru seed
- [x] **Faz 04:** [FAZ_04_KIMLIK_DOGRULAMA_JWT_VE_4_ROLLU_RBAC.md](FAZ_04_KIMLIK_DOGRULAMA_JWT_VE_4_ROLLU_RBAC.md) — Argon2id, JWT + rotating refresh, 4 rol RBAC, rate limit
- [x] **Faz 05:** [FAZ_05_MEKANSAL_HARITA_KIYASLAMA_VE_ARAMA_API.md](FAZ_05_MEKANSAL_HARITA_KIYASLAMA_VE_ARAMA_API.md) — Zoom duyarlı GeoJSON, ETag, kıyaslama, pg_trgm arama
- [x] **Faz 06:** [FAZ_06_NEDEN_SONUC_STORYMAPS_VE_CALISMA_DEFTERI_API.md](FAZ_06_NEDEN_SONUC_STORYMAPS_VE_CALISMA_DEFTERI_API.md) — Neden-sonuç grafı, StoryMaps ve Çalışma Defteri CRUD
- [ ] **Faz 07:** [FAZ_07_COKLU_QUIZ_ADAPTIF_ANALIZ_VE_OGRETMEN_SINIF_API.md](FAZ_07_COKLU_QUIZ_ADAPTIF_ANALIZ_VE_OGRETMEN_SINIF_API.md) — 4 tipli quiz motoru, adaptif analiz, öğretmen ödev & CSV
- [ ] **Faz 08:** [FAZ_08_ADMIN_GIS_STUDYO_ONAY_KUYRUGU_VE_AUDIT_API.md](FAZ_08_ADMIN_GIS_STUDYO_ONAY_KUYRUGU_VE_AUDIT_API.md) — Onay kuyruğu, GeoJSON doğrulama stüdyosu, `audit_logs`
- [ ] **Faz 09:** [FAZ_09_ARSIV_KARTOGRAFYASI_TASARIM_SISTEMI_VE_KABUK_UI.md](FAZ_09_ARSIV_KARTOGRAFYASI_TASARIM_SISTEMI_VE_KABUK_UI.md) — Tasarım tokenları, tema, tipografi, responsive + mobil kabuk
- [ ] **Faz 10:** [FAZ_10_ANA_HARITA_ZAMAN_CIZELGESI_KIYASLAMA_VE_PANEL_UI.md](FAZ_10_ANA_HARITA_ZAMAN_CIZELGESI_KIYASLAMA_VE_PANEL_UI.md) — Leaflet Canvas, zaman çizelgesi, kıyaslama perdesi, drawer/sheet
- [ ] **Faz 11:** [FAZ_11_NEDEN_SONUC_MATRISI_STORYMAPS_VE_DEFTER_UI.md](FAZ_11_NEDEN_SONUC_MATRISI_STORYMAPS_VE_DEFTER_UI.md) — Neden-sonuç matrisi, StoryMaps oynatıcı, çalışma defteri UI
- [ ] **Faz 12:** [FAZ_12_DINAMIK_QUIZ_HARITA_GERI_BILDIRIM_VE_PROFIL_UI.md](FAZ_12_DINAMIK_QUIZ_HARITA_GERI_BILDIRIM_VE_PROFIL_UI.md) — 4 tipli quiz stüdyosu, harita geri bildirimi, profil & PDF özet
- [ ] **Faz 13:** [FAZ_13_OGRETMEN_ATOLYESI_VE_YONETICI_GIS_PANELLERI_UI.md](FAZ_13_OGRETMEN_ATOLYESI_VE_YONETICI_GIS_PANELLERI_UI.md) — Öğretmen soru/ödev atölyesi, Yönetici GIS/onay/audit UI
- [ ] **Faz 14:** [FAZ_14_CEVRIMDISI_PWA_CAPACITOR_APK_TEST_VE_YAYIN.md](FAZ_14_CEVRIMDISI_PWA_CAPACITOR_APK_TEST_VE_YAYIN.md) — PWA Service Worker, IndexedDB, Capacitor Android APK/AAB, E2E

---

## 5. Mimari Karar Günlüğü (ADR)
- **ADR-001:** Harita vektör katmanları için SVG yerine Leaflet `L.canvas()` renderer kullanılarak çoklu poligon performansının korunması.
- **ADR-002:** Web ve Android APK için tek React kod tabanı + `platform/authStorage` adaptörü (Web'de HttpOnly cookie, mobilde Capacitor Preferences).
- **ADR-003:** Tarihsel sınır basitleştirmesinin PostGIS `ST_SimplifyPreserveTopology` ile sunucu tarafında zoom seviyesine göre yapılması ve `ETag` ile önbelleklenmesi.
