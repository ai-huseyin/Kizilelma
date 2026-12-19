# FAZ 06 — Neden–Sonuç Grafı, StoryMaps ve Çalışma Defteri API

## Fazın Amacı ve Çıktıları
Tarihsel olaylar arasındaki yapısal/tetikleyici ilişkileri sunan **Neden–Sonuç Matrisi ve Zincir API**'sini, haritayla senkronize anlatımlı tarih turları için **StoryMaps API**'sini ve kayıtlı kullanıcıların yer imi/not tutabileceği **Çalışma Defteri (Bookmarks & Notes) API**'sini (sıkı IDOR korumasıyla) geliştirmek.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_06_NEDEN_SONUC_STORYMAPS_VE_CALISMA_DEFTERI_API.md`
- `backend/app/models/cause_effect.py`, `story_map.py`, `bookmark_note.py`

## Detaylı Atomik To-Do Listesi
- [x] **6.1 Neden–Sonuç Matrisi API (`app/routers/cause_effects.py`):**
  - `GET /api/v1/cause-effects`: `year_from`, `year_to`, `state_id`, `event_type`, `relation_type` filtreleriyle olay düğümleri ve neden-sonuç kenarlarını döndür.
  - `GET /api/v1/cause-effects/chain/{event_id}`: Seçili olayın geriye dönük nedenlerini (depth<=2) ve ileriye dönük sonuçlarını (depth<=2) zincir/graf yapısında döndür.
  - *Not:* `backend/app/schemas/cause_effect.py`, `repositories/cause_effect_repository.py`, `services/cause_effect_service.py` ve `routers/cause_effects.py` eklendi; `visited` seti ile döngü korumalı BFS zinciri uygulandı.
- [x] **6.2 StoryMaps API (`app/routers/story_maps.py`):**
  - `GET /api/v1/story-maps`: Yayında (`is_published=true`) olan anlatımlı turları listele.
  - `GET /api/v1/story-maps/{slug}`: Tur detayını ve `step_order` sırasıyla tüm adımları (`target_year`, `narration_md`, `focus_state_id`, `focus_event_id`, `camera_bbox_json`) döndür.
  - *Not:* `backend/app/schemas/story_map.py`, `repositories/story_map_repository.py`, `services/story_map_service.py` ve `routers/story_maps.py` eklendi; `narration_md` `nh3` ile sanitize edildi ve taslaklar gizlendi.
- [x] **6.3 Çalışma Defteri API (`app/routers/notebook.py` — `registered+`):**
  - `GET /api/v1/notebook`: Kullanıcının kendi yer imleri ve notlarını (`target_type` filtreli) listele.
  - `POST /api/v1/notebook`: Yeni yer imi/not ekle (`nh3` ile `note_md` XSS sanitizasyonu).
  - `PATCH /api/v1/notebook/{id}` & `DELETE /api/v1/notebook/{id}`: Yalnızca `record.user_id == current_user.id` ise izin ver (IDOR engelleme, aksi halde `403`/`404`).
  - *Not:* `backend/app/schemas/notebook.py`, `repositories/notebook_repository.py`, `services/notebook_service.py`, `routers/notebook.py` ve `nh3` destekli `core/sanitize.py` eklendi; `registered+` RBAC ve sıkı sahiplik kontrolü uygulandı.
- [x] **6.4 Testler (`tests/test_narrative_notebook.py`):** Neden-sonuç zinciri derinlik testi, yayınlanmamış StoryMap gizliliği, Çalışma Defteri CRUD ve farklı kullanıcı IDOR engelleme testleri.
  - *Not:* `backend/tests/test_narrative_notebook.py` eklendi; `ruff check .` temiz, `pytest tests/test_narrative_notebook.py` 5/5 (tüm suite 31 passed, 2 skipped) geçti.

## Güvenlik & Performans Kontrol Noktaları
- [x] `note_md` ve `narration_md` alanları `nh3` ile sanitize edilir.
- [x] Çalışma defteri uçlarında nesne sahipliği (`user_id == current_user.id`) kesinlikle doğrulanır (IDOR testli).
- [x] Neden-sonuç zinciri sorgularında döngü (cycle) koruması (`visited` seti) bulunur.

## Doğrulama Komutları ve Kabul Kriterleri
- `ruff check .` temiz geçer.
- `pytest tests/test_narrative_notebook.py` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(narrative): add cause-effect graph, storymaps and idor-protected notebook apis`
