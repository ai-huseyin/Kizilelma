# FAZ 05 — Mekansal Harita, Dönem Kıyaslama ve Hızlı Arama API

## Fazın Amacı ve Çıktıları
Harita ekranının yüksek performanslı çekirdeğini oluşturmak: `zoom` seviyesine göre `ST_SimplifyPreserveTopology` ile optimize edilmiş GeoJSON sınır ve rota servisleri, `ETag` + `Cache-Control` + sunucu içi TTL önbellekleme, iki yıl arası **Dönem Kıyaslama** fark/özet API'si, olay ve devlet detay uçları ve `pg_trgm` destekli Türkçe uyumlu küresel arama (`Cmd+K`) API'sini geliştirmek.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_05_MEKANSAL_HARITA_KIYASLAMA_VE_ARAMA_API.md`
- `backend/app/models/state.py`, `border.py`, `event.py`, `route.py`, `ruler.py`

## Detaylı Atomik To-Do Listesi
- [ ] **5.1 Harita Snapshot API (`GET /api/v1/map/snapshot`):** `year` (zorunlu), `zoom` (varsayılan 5), `bbox` (opsiyonel), `include_routes` parametreleriyle; o yılda aktif sınırları (`ST_SimplifyPreserveTopology` toleransı zoom'a bağlı: `z<=4 -> 0.08`, `z<=6 -> 0.03`, `z>6 -> 0.008`), o yıla yakın olayları (`window` parametresi) ve aktif rotaları tek GeoJSON `FeatureCollection` paketinde döndür.
- [ ] **5.2 ETag ve Önbellekleme:** Snapshot yanıtlarına deterministik `ETag` (`year:zoom:include_routes:data_version`) ve `Cache-Control: public, max-age=300` ekle; `If-None-Match` eşleşirse `304 Not Modified` döndür. Gzip middleware aktif et.
- [ ] **5.3 Dönem Kıyaslama API (`GET /api/v1/map/compare`):** `year_a` ve `year_b` (ve `zoom`) parametreleriyle iki tarihin sınır GeoJSON katmanlarını + devlet bazlı alan değişimi (`area_km2` farkı, yeni kurulan/yıkılan devletler) özetini döndür.
- [ ] **5.4 Devlet ve Olay Detay API:**
  - `GET /api/v1/states/{slug}` (veya `id`): Devlet bilgileri, `year` parametresine göre o yıldaki aktif hükümdar, tüm hükümdar kronolojisi ve ilişkili olaylar.
  - `GET /api/v1/events/{slug}`: Olay detayı (sanitized detail_md), katılımcı devletler (`event_states`) ve doğrudan neden/sonuç bağlantıları.
- [ ] **5.5 Küresel Arama API (`GET /api/v1/search`):** `q` (min 2 karakter) ile `pg_trgm` `similarity()` + `ILIKE` kullanarak devletler, hükümdarlar, olaylar ve StoryMap'ler arasında ağırlıklı sıralı hızlı arama (`slowapi` 60/dk rate limit).
- [ ] **5.6 Kritik Tarih İşaretçileri (`GET /api/v1/timeline/markers`):** Zaman çizelgesi üzerindeki önemli kırılım yıllarını ve kısa etiketlerini döndür.
- [ ] **5.7 Testler (`tests/test_map_search_api.py`):** Yıl bazlı sınır doğruluğu, `ETag` 304 yanıtı, zoom basitleştirme, kıyaslama farkı ve Türkçe karakterli `pg_trgm` arama testleri.

## Güvenlik & Performans Kontrol Noktaları
- [ ] Tüm yıl ve bbox parametreleri Pydantic ile aralık/format doğrulamasından geçer.
- [ ] `zoom` basitleştirmesi sayesinde 1200–1700 tam snapshot GeoJSON boyutu makul sınırda (<250 KB) tutulur.
- [ ] Arama endpoint'i `slowapi` ile rate limit altındadır ve SQL injection'a kapalıdır.

## Doğrulama Komutları ve Kabul Kriterleri
- `ruff check .` temiz geçer.
- `pytest tests/test_map_search_api.py` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(map-api): add zoom-adaptive geojson snapshot, etag caching, compare and pg_trgm search`
