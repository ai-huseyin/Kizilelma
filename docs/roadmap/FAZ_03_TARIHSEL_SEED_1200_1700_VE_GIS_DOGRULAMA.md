# FAZ 03 — Tarihsel Seed Verisi (1200–1700) ve GIS Doğrulama

## Fazın Amacı ve Çıktıları
1200–1700 yılları arasında Anadolu, Balkanlar, Yakın Doğu ve Avrupa çevresini kapsayan, tarihsel tutarlılığa sahip başlangıç veri setini (`seed`) idempotent Python scriptleri ve GeoJSON kaynakları ile yüklemek; tüm geometrileri PostGIS `ST_IsValid` ile doğrulamak ve kritik yıllar (1243, 1299, 1402, 1453, 1517, 1526, 1571, 1683, 1699) için harita/olay/neden-sonuç/rota/StoryMap/soru verilerini hazır hale getirmek.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_03_TARIHSEL_SEED_1200_1700_VE_GIS_DOGRULAMA.md`
- `backend/app/models/` (sadece ilgili model imzaları)

## Detaylı Atomik To-Do Listesi
- [x] **3.1 Kullanıcı Seed'i:** Geliştirme/demo ortamı için 4 rolden örnek hesaplar (Admin, Öğretmen, Kayıtlı Öğrenci) Argon2id hash ile idempotent oluştur (yalnızca `SEED_DEMO_USERS=true` iken).
  - `backend/app/core/security.py`, `backend/app/core/config.py`, `backend/app/seeds/run_seed.py`: `pwdlib[argon2]` ile Argon2id hashleme ve `SEED_DEMO_USERS` + üretim koruması eklendi.
- [x] **3.2 Devletler ve Hükümdarlar (1200–1700):** Anadolu Selçuklu, Bizans İmparatorluğu, Osmanlı Beyliği/İmparatorluğu, Memlük Sultanlığı, İlhanlılar, Safevi Devleti, Venedik Cumhuriyeti, Macaristan Krallığı, Kutsal Roma / Habsburg Monarşisi ve ilgili dönem hükümdarlarını yükle.
  - `backend/app/seeds/data/states_rulers.py`: 9 tarihsel devlet ve 18 dönem hükümdarı tanımlandı.
- [x] **3.3 Tarihsel Sınırlar (`borders` GeoJSON):** Kritik dönem kırılımlarına göre (1200–1243, 1243–1299, 1300–1402, 1402–1453, 1453–1517, 1517–1566, 1566–1683, 1683–1700) gerçekçi basitleştirilmiş GeoJSON çokgenleri oluştur, `ST_IsValid` / `ST_MakeValid` kontrolünden geçirip `area_km2` hesaplat.
  - `backend/app/seeds/data/borders.geojson`, `backend/app/seeds/run_seed.py`: 19 dönem dilimli MultiPolygon sınır ve `ST_MakeValid` + `ST_Area(geom::geography)` hesabı eklendi.
- [x] **3.4 Olaylar (`events`), İlişkiler (`event_states`) ve Neden-Sonuç (`cause_effects`):** Kösedağ (1243), Söğüt/Kuruluş (1299), Ankara (1402), İstanbul'un Fethi (1453), Mercidabık/Ridaniye (1516–1517), Mohaç (1526), İnebahtı (1571), II. Viyana (1683), Karlofça (1699) dahil en az 18 olay ve aralarındaki neden-sonuç zincirlerini yükle.
  - `backend/app/seeds/data/events_causes.py`: 18 tarihsel olay, `event_states` bağları ve 13 `cause_effects` zinciri eklendi.
- [x] **3.5 Rotalar (`routes`) ve StoryMaps (`story_maps`, `story_steps`):** İpek Yolu Anadolu kolu, Baharat/Doğu Akdeniz deniz ticaret yolu, 1453 ve 1526 sefer rotaları ile 3 adet çok adımlı StoryMap turu (ör. "Beylikten Cihan Devletine: 1299–1453") yükle.
  - `backend/app/seeds/data/routes_stories.py`: 4 LineString rota ve 3 yayınlanmış çok adımlı StoryMap turu eklendi.
- [x] **3.6 Çok Formatlı Soru Bankası (`questions` & `options`):** 4 soru tipinden (`mcq`, `map_click`, `chronology`, `cause_effect_match`) en az 24 onaylı (`approved`) soru yükle.
  - `backend/app/seeds/data/questions_bank.py`: Her tipten 6'şar adet olmak üzere 24 onaylı soru ve seçenekleri eklendi.
- [x] **3.7 İdempotent CLI & GIS Doğrulama Testi:** `python -m app.seeds.run_seed` komutunu iki kez üst üste çalıştırarak çift kayıt oluşmadığını ve tüm geometrilerin geçerli (`ST_IsValid = true`) olduğunu test et.
  - `backend/tests/test_seed_gis.py`: Shapely/dataset/Argon2id testleri ve canlı PostGIS idempotency + `ST_IsValid` testi eklendi (`12 passed, 2 skipped`, `ruff check .` temiz).

## Güvenlik & Performans Kontrol Noktaları
- [x] Demo şifreler sadece `.env` veya seed config üzerinden okunur, üretimde varsayılan zayıf şifre bırakılmaz.
- [x] Tüm `borders.geom` ve `routes.geom` kayıtları `ST_IsValid(geom) = true` şartını sağlar.

## Doğrulama Komutları ve Kabul Kriterleri
- `python -m app.seeds.run_seed` (2 kez çalıştırılır, hata yok, satır sayıları sabit).
- `pytest tests/test_seed_gis.py` geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(seed): add idempotent 1200-1700 historical dataset, borders, routes, storymaps and questions`
