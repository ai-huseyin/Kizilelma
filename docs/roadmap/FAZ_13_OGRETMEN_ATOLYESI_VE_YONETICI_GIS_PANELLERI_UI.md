# FAZ 13 — Öğretmen Atölyesi ve Yönetici GIS / Onay / Audit Panelleri UI

## Fazın Amacı ve Çıktıları
Öğretmen (`teacher`) ve Yönetici (`admin`) rolleri için profesyonel üretim araçlarını oluşturmak: (1) Öğretmen için harita koordinatı seçicili **Soru Önerme Stüdyosu**, onay takibi, katılım kodlu sınıf ödevi oluşturma ve CSV rapor indirme; (2) Yönetici için önizlemeli **Soru Onay Kuyruğu**, kullanıcı rol yönetimi, varlık CRUD formları, **Leaflet Tabanlı GeoJSON Sınır Yükleme/Doğrulama/Önizleme Stüdyosu** ve `audit_logs` inceleme tablosu.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_13_OGRETMEN_ATOLYESI_VE_YONETICI_GIS_PANELLERI_UI.md`
- `frontend/src/lib/api.ts`, `frontend/src/components/ui/`

## Detaylı Atomik To-Do Listesi
- [x] **13.1 Öğretmen Atölyesi (`src/features/teacher/TeacherStudioPage.tsx`):**
  - 4 tipli soru oluşturma formu (`map_click` için harita üzerinden tıklayıp koordinat/poligon seçme dahil).
  - Önerilen sorular listesi ve durum rozetleri (`Beklemede / Onaylandı / Reddedildi` + yönetici notu).
  - Sınıf ödevi oluşturma (`join_code` tek tıkla kopyalama), öğrenci başarı tablosu ve "CSV İndir" butonu.
  - *Not:* `TeacherStudioPage.tsx` ve `CoordinatePickerMap.tsx` oluşturuldu.
- [x] **13.2 Yönetici Soru Onay Kuyruğu (`src/features/admin/QuestionReviewTab.tsx`):** Bekleyen soruları gerçek quiz kartı gibi önizleme, harita koordinatını görme, onaylama veya gerekçeli reddetme.
  - *Not:* `QuestionReviewTab.tsx` ile quiz önizlemesi, onaylama ve gerekçeli reddetme akışı eklendi.
- [x] **13.3 Yönetici GeoJSON Sınır Stüdyosu (`src/features/admin/GeoJsonStudioTab.tsx`):**
  - Sürükle-bırak `.geojson` yükleme (client-side 5 MB kontrolü), `/api/v1/admin/borders/validate` ile `ST_IsValid` kontrolü, Leaflet üzerinde canlı sınır önizlemesi ve veritabanına kaydetme.
  - *Not:* `GeoJsonStudioTab.tsx` ile 5 MB istemci kontrolü, `ST_MakeValid` seçeneği ve Leaflet önizlemesi eklendi.
- [x] **13.4 Yönetici Varlık CRUD, Kullanıcılar ve Audit Logs (`src/features/admin/`):**
  - Devlet, hükümdar, olay, rota ve StoryMap CRUD sekmeleri.
  - Kullanıcı rol (`visitor/registered/teacher/admin`) ve aktiflik yönetimi.
  - `audit_logs` filtreli denetim günlüğü tablosu (aktör, aksiyon, varlık, zaman, diff özeti).
  - *Not:* `AdminStudioPage.tsx`, `EntityCrudTab.tsx`, `UsersTab.tsx` ve `AuditLogsTab.tsx` eklendi.
- [x] **13.5 Testler (`Vitest`):** Öğretmen soru formu doğrulaması, GeoJSON 5 MB limit uyarısı ve admin onay kuyruğu mock testleri.
  - *Not:* `TeacherStudioPage.test.tsx` ve `AdminStudioPage.test.tsx` eklendi; `App.tsx` lazy route'ları bağlandı.

## Güvenlik & Performans Kontrol Noktaları
- [x] Öğretmen ve Yönetici modülleri `React.lazy` ile ayrı chunk'larda yüklenir; ziyaretçi/öğrenci tarayıcısına indirilmez.
- [x] GeoJSON dosyaları sunucuya gönderilmeden önce istemcide boyut/JSON format kontrolünden geçer.

## Doğrulama Komutları ve Kabul Kriterleri
- `cd frontend && npm run lint && npx tsc --noEmit && npm run test -- --run` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(panels-ui): build teacher quiz/assignment studio and admin gis/review/audit panels`
