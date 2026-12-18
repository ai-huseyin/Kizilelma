# FAZ 08 — Yönetici GIS Stüdyosu, Onay Kuyruğu ve Audit Log API

## Fazın Amacı ve Çıktıları
Yönetici (`admin`) rolüne özel tam kontrol katmanını oluşturmak: öğretmen soru onay/red kuyruğu, kullanıcı rol/aktiflik yönetimi, devlet/hükümdar/olay/rota/StoryMap CRUD uçları, **GeoJSON Sınır Yükleme/Doğrulama/Önizleme API**'si (max 5 MB, `ST_IsValid`/`ST_MakeValid`), toplu JSON/GeoJSON dışa aktarım ve tüm kritik değişiklikleri kaydeden `audit_logs` sistemini kurmak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_08_ADMIN_GIS_STUDYO_ONAY_KUYRUGU_VE_AUDIT_API.md`
- `backend/app/models/audit_log.py`, `border.py`, `question.py`

## Detaylı Atomik To-Do Listesi
- [ ] **8.1 Audit Log Servisi (`app/services/audit_service.py`):** Her admin/moderatör yazma işleminde `actor_user_id`, `action`, `entity_type`, `entity_id`, `diff_json` ve SHA-256 hash'lenmiş `ip_hash` bilgisini `audit_logs` tablosuna yaz.
- [ ] **8.2 Soru Onay Kuyruğu (`GET /api/v1/admin/questions/pending`, `POST .../review`):** Bekleyen soruları listele; `approved` veya `rejected` + `review_note` ile karar ver ve `audit_logs`'a kaydet.
- [ ] **8.3 Kullanıcı Yönetimi (`GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}`):** Rol değiştirme, hesap askıya alma (`is_active`) — kendi kendini devirme/kilitleme engeliyle.
- [ ] **8.4 Varlık CRUD Uçları (`app/routers/admin_entities.py`):** Devletler, hükümdarlar, olaylar, neden-sonuç bağları, rotalar ve StoryMap/adımlar için oluşturma/güncelleme/silme uçları (her işlem `audit_logs` üretir).
- [ ] **8.5 GeoJSON Sınır Yükleme & Doğrulama Stüdyosu (`POST /api/v1/admin/borders/validate`, `POST /api/v1/admin/borders/import`):**
  - Dosya/payload boyut sınırı (max 5 MB), yalnızca `Polygon`/`MultiPolygon` kabulü, koordinat aralığı (`[-180..180, -90..90]`) denetimi.
  - PostGIS `ST_IsValid`, gerekiyorsa `ST_MakeValid` önerisi/uygulaması ve `area_km2` hesaplama.
- [ ] **8.6 Audit Log Görüntüleme & Toplu Dışa Aktarım (`GET /api/v1/admin/audit-logs`, `GET /api/v1/admin/export`):** Sayfalı audit log filtreleme ve veri yedeği dışa aktarımı.
- [ ] **8.7 Testler (`tests/test_admin_gis.py`):** Admin-only 403 RBAC testleri, bozuk/self-intersecting GeoJSON doğrulama testi, 5 MB limit testi, soru onay akışı ve `audit_logs` kayıt testi.

## Güvenlik & Performans Kontrol Noktaları
- [ ] Tüm `/api/v1/admin/*` uçları `require_roles("admin")` ile korunur.
- [ ] GeoJSON yüklemelerinde 5 MB üzeri payload reddedilir (`413 Payload Too Large`).
- [ ] Admin kendi rolünü düşüremez veya kendi hesabını pasifleştiremez.

## Doğrulama Komutları ve Kabul Kriterleri
- `ruff check .` temiz geçer.
- `pytest tests/test_admin_gis.py` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(admin): add question review queue, entity crud, geojson validator studio and audit logs`
