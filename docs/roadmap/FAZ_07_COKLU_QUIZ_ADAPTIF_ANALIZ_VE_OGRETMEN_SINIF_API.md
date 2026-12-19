# FAZ 07 — Çoklu Quiz Motoru, Adaptif Analiz ve Öğretmen Sınıf API

## Fazın Amacı ve Çıktıları
4 soru formatını (`mcq`, `map_click`, `chronology`, `cause_effect_match`) destekleyen dinamik sınav motorunu, PostGIS `ST_Distance` tabanlı harita tıklama değerlendirmesini, misafir + kayıtlı kullanıcı oturumlarını, yüzyıl bazlı ustalık/zayıf dönem analizini ("Yanlışları Tekrar Çöz" dahil) ve öğretmenlerin soru önerip katılım kodlu (`join_code`) sınıf ödevi oluşturabileceği + CSV rapor alabileceği API'yi kurmak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_07_COKLU_QUIZ_ADAPTIF_ANALIZ_VE_OGRETMEN_SINIF_API.md`
- `backend/app/models/question.py`, `quiz_session.py`, `quiz_assignment.py`

## Detaylı Atomik To-Do Listesi
- [x] **7.1 Quiz Oluşturma & Başlatma (`POST /api/v1/quizzes/sessions`):**
  - Filtreler: `year_from`, `year_to`, `state_id`, `difficulty`, `question_types`, `count` (1–30), `mode` (`standard | weak_areas | retry_wrong`), veya `join_code` (öğretmen ödevi).
  - Yalnızca `status='approved'` sorulardan seçim yap; `is_correct` bilgisini istemciye GÖNDERME.
  - *Not:* `backend/app/schemas/quiz.py`, `backend/app/repositories/quiz_repository.py`, `backend/app/services/quiz_service.py`, `backend/app/routers/quizzes.py` oluşturuldu; onaylı soru filtresi ve sıfır cevap sızıntısı doğrulandı.
- [x] **7.2 Çok Formatlı Yanıt Değerlendirme (`POST /api/v1/quizzes/sessions/{id}/answer`):**
  - `mcq`: `selected_option_id` kontrolü.
  - `map_click`: İstemcinin gönderdiği `(lat, lng)` noktasının `target_geom` poligonunun içinde (`ST_Contains`) veya olay noktasına tolerans mesafesi içinde (`ST_DWithin` / Haversine km) olup olmadığını PostGIS ile hesapla.
  - `chronology`: Gönderilen sıralama dizisinin `sort_order` ile birebir eşleşmesini kontrol et.
  - `cause_effect_match`: Eşleştirme çiftlerini doğrula.
  - Anında `is_correct`, `explanation`, odaklanılacak `focus_coords` / `focus_year` / `state_id` bilgisini döndür.
  - *Not:* 4 soru formatı (tek seçimli ve çoklu çiftli `cause_effect_match` dahil) ve PostGIS `ST_Contains`/`ST_DWithin`/`ST_Distance` değerlendirmesi uygulandı.
- [x] **7.3 Oturum Tamamlama & Analiz (`POST .../complete`, `GET /api/v1/quizzes/analytics/me`):**
  - Skor ve süre hesapla; kayıtlı kullanıcı için yüzyıl bazlı (`1200-1299`, ..., `1600-1699`) doğruluk oranı ve önerilen zayıf dönemleri döndür.
  - *Not:* Oturum tamamlama skor/süre hesabı, yüzyıl bazlı ustalık/zayıf dönem analizi ve `retry_wrong` / `weak_areas` modları eklendi.
- [x] **7.4 Öğretmen Soru Önerme & Ödev Atölyesi (`app/routers/teacher.py` — `teacher` veya `admin`):**
  - `POST /api/v1/teacher/questions`: Yeni soru öner (`status='pending'` zorunlu).
  - `GET /api/v1/teacher/questions`: Kendi önerdiği soruları ve onay/red notlarını listele.
  - `POST /api/v1/teacher/assignments`: 6 haneli benzersiz `join_code` üreten sınıf ödevi oluştur.
  - `GET /api/v1/teacher/assignments/{id}/report` & `.../export.csv`: Sadece ödev sahibi öğretmene (`assignment.teacher_id == current_user.id`) sınıf başarı raporu ve CSV dışa aktarma (CSV injection korumalı).
  - *Not:* `backend/app/schemas/teacher.py`, `backend/app/repositories/teacher_repository.py`, `backend/app/services/teacher_service.py`, `backend/app/routers/teacher.py` ve `app/main.py` entegrasyonu tamamlandı.
- [x] **7.5 Testler (`tests/test_quiz_teacher.py`):** 4 soru tipinin puanlanması, `map_click` PostGIS tolerans testi, cevap sızdırmama kontrolü, öğretmen IDOR ve CSV injection koruması testleri.
  - *Not:* `pytest tests/test_quiz_teacher.py` (6/6 passed), tüm backend paketi (37 passed, 2 skipped) ve `ruff check .` hatasız geçti.

## Güvenlik & Performans Kontrol Noktaları
- [x] Sınav başlatma yanıtında `is_correct` veya doğru cevap koordinatları asla önceden sızdırılmaz.
- [x] CSV export'ta `=`, `+`, `-`, `@` ile başlayan hücreler kaçış karakteriyle (`'`) korunur (CSV Formula Injection engeli).
- [x] Quiz endpoint'lerinde `slowapi` rate limiting aktif.

## Doğrulama Komutları ve Kabul Kriterleri
- `ruff check .` temiz geçer.
- `pytest tests/test_quiz_teacher.py` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(quiz): implement 4-type quiz engine, postgis map grading, analytics and teacher studio api`
