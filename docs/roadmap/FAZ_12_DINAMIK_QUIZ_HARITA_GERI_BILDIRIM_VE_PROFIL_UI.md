# FAZ 12 — Dinamik Quiz Stüdyosu, Harita Geri Bildirimi ve Profil UI

## Fazın Amacı ve Çıktıları
4 soru formatını (`mcq`, `map_click`, `chronology`, `cause_effect_match`) destekleyen **Dinamik Quiz Stüdyosu**, yanıt anında yan/arka plandaki haritayı ilgili devlet veya olay noktasına odaklayan **Anlık Harita Geri Bildirimi**, yüzyıl bazlı ustalık kırılımı ve "Yanlışları Tekrar Çöz" akışını sunan sonuç ekranı ile kayıtlı kullanıcıların **Profil, Sınav Geçmişi ve Yazdırılabilir Çalışma Özeti** sayfasını oluşturmak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_12_DINAMIK_QUIZ_HARITA_GERI_BILDIRIM_VE_PROFIL_UI.md`
- `frontend/src/lib/api.ts`, `frontend/src/features/map/AtlasMap.tsx`

## Detaylı Atomik To-Do Listesi
- [x] **12.1 Quiz Oluşturucu Ekranı (`src/features/quiz/QuizSetupPage.tsx`):**
  - Yıl aralığı (1200–1700), devlet seçimi, zorluk, soru sayısı, soru tipleri, "Zayıf Olduğum Dönemler" modu (kayıtlı kullanıcı) ve **Öğretmen Katılım Kodu** (6 haneli) girişi.
  - Devlet/Olay bilgi panelinden `?state=...&year_from=...` query parametreleriyle ön-doldurulmuş başlatma desteği.
  > Not: `QuizSetupPage.tsx` ile yıl/devlet/zorluk/tip/mod filtreleri, 6 haneli katılım kodu ve `?state=...&year=...` ön-doldurma desteği eklendi.
- [x] **12.2 Çok Formatlı Soru Çözüm & Harita Geri Bildirim Ekranı (`src/features/quiz/QuizSessionPage.tsx`):**
  - `mcq`: Şık kartları (klavye `1-4` kısayolu destekli).
  - `map_click`: İnteraktif Leaflet haritası üzerinde konum işaretleme ve gönderme.
  - `chronology`: Yukarı/aşağı veya sürükle-bırak ile kronolojik sıralama (klavye erişilebilir).
  - `cause_effect_match`: Neden–sonuç çiftlerini eşleştirme.
  - Yanıt verildiği anda: Zeytin yeşili (`#3D6B4F`) / Kiremit (`#A63A3A`) geri bildirimi, tarihsel açıklama ve entegre haritanın doğru devlet/olay noktasına + yılına yumuşak kamera odaklanması.
  > Not: `QuizSessionPage.tsx` ve `QuizFeedbackMap.tsx` ile 4 soru formatı, klavye kısayolları ve canlı Leaflet Canvas harita odaklanması tamamlandı.
- [x] **12.3 Sonuç & Analiz Ekranı (`src/features/quiz/QuizResultPage.tsx`):** Skor, süre, yüzyıl bazlı doğruluk dağılımı, "Yanlışları Tekrar Çöz" butonu ve yanlış soruyu tek tıkla Çalışma Defteri'ne aktarma.
  > Not: `QuizResultPage.tsx` ve `QuizStudioPage.tsx` ile skor/süre özeti, yüzyıl kırılımı, tekrar çözme ve tek tıkla Çalışma Defterine aktarım eklendi.
- [x] **12.4 Profil, Ustalık Göstergeleri ve Yazdırılabilir Özet (`src/features/profile/ProfilePage.tsx`):**
  - Yüzyıl bazlı ustalık çubukları, geçmiş sınavlar tablosu, mütevazı akademik kilometre taşları (emoji yok, Lucide ikonlu), tema tercihi ve `@media print` kurallı "Yazdırılabilir Çalışma Özeti (PDF)".
  > Not: `ProfilePage.tsx`, `tokens.css` (`@media print`) ve `AppShell.tsx` (`/profil` bağlantısı) ile yüzyıl ustalık çubukları, kilometre taşları ve yazdırılabilir özet tamamlandı.
- [x] **12.5 Testler (`Vitest`):** 4 soru tipinin UI etkileşimleri, harita geri bildirim odağı ve sonuç kırılımı testleri.
  > Not: `QuizStudioPage.test.tsx` ve `ProfilePage.test.tsx` eklendi; `eslint`, `tsc --noEmit`, `vitest --run` (11 dosya, 25 test) ve `vite build` %100 geçti.

## Güvenlik & Performans Kontrol Noktaları
- [x] İstemci tarafında doğru cevap tutulmaz; her soru yanıtı `/answer` endpoint'inden doğrulanır.
- [x] Kronoloji ve eşleştirme bileşenleri hem fare/dokunmatik hem klavye ile kullanılabilir (WCAG 2.1 AA).

## Doğrulama Komutları ve Kabul Kriterleri
- `cd frontend && npm run lint && npx tsc --noEmit && npm run test -- --run` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(quiz-ui): implement 4-type quiz studio, live map feedback, analytics and printable profile`
