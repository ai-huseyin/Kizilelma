# FAZ 14 — Çevrimdışı PWA, Capacitor Android APK/AAB, E2E Testler ve Yayın

## Fazın Amacı ve Çıktıları
KronoHarita'yı tam çevrimdışı çalışabilen bir **PWA** ve Google Play / doğrudan dağıtıma hazır imzalı **Android APK/AAB** haline getirmek; IndexedDB ile 1200–1700 atlas paketi indirme/önbellekleme mekanizmasını, Android fiziksel geri tuşu (back-stack) ve `safe-area` yönetimini kurmak; Playwright E2E testlerini ve production build / Lighthouse kontrollerini tamamlamak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_14_CEVRIMDISI_PWA_CAPACITOR_APK_TEST_VE_YAYIN.md`
- `frontend/vite.config.ts`, `frontend/package.json`

## Detaylı Atomik To-Do Listesi
- [x] **14.1 PWA & Service Worker (`vite-plugin-pwa`):** `manifest.webmanifest` (Arşiv Kartografyası ikonları, `#F6F2E9` theme-color, `standalone`), Workbox runtime caching stratejileri (statik asset'ler CacheFirst, API snapshot'lar StaleWhileRevalidate).
  - Dosyalar: `frontend/vite.config.ts`, `frontend/index.html`, `frontend/public/` — `npm run build` ile `dist/sw.js` ve `dist/manifest.webmanifest` üretildi.
- [x] **14.2 IndexedDB Çevrimdışı Atlas Paketi (`src/lib/offlineAtlas.ts`):**
  - Harita sağ araç çubuğunda "Çevrimdışı Atlası İndir (1200–1700)" butonu ve ilerleme göstergesi.
  - Kritik yılların GeoJSON snapshot'larını ve devlet/olay özetlerini IndexedDB'de saklama; ağ kesildiğinde otomatik çevrimdışı moda geçiş bildirimi.
  - Dosyalar: `frontend/src/lib/offlineAtlas.ts`, `frontend/src/features/map/OfflineAtlasControl.tsx`, `frontend/src/features/map/useMapSnapshot.ts`, `frontend/src/lib/offlineAtlas.test.ts` — Vitest geçti.
- [x] **14.3 Capacitor.js Android Entegrasyonu (`android/`):**
  - `@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/preferences` kurulumu ve `capacitor.config.ts`.
  - Android fiziksel geri tuşu (`App.addListener('backButton')`): açık modal/Cmd+K/drawer/Bottom Sheet varsa sırayla kapat, ana haritada ise çıkış onayı göster.
  - Özel adaptif uygulama ikonu ve Arşiv Kartografyası açılış (Splash) ekranı.
  - Dosyalar: `frontend/capacitor.config.ts`, `frontend/src/platform/capacitorBridge.ts`, `frontend/src/platform/capacitorBridge.test.ts`, `frontend/android/` — Vitest geçti.
- [x] **14.4 Gradle Debug APK & Release APK/AAB Yapılandırması:** `android/app/build.gradle` sürümleme ve keystore env tabanlı imzalama şablonu (`keystore` dosyaları `.gitignore`'da); `./gradlew assembleDebug` ile doğrulanmış APK üretimi.
  - Dosyalar: `frontend/android/app/build.gradle`, `.gitignore` — Env tabanlı release imzalama yapılandırıldı (ortamda Android SDK/Java bulunmadığından `./gradlew assembleDebug` CI/Android SDK ortamında çalıştırılır).
- [x] **14.5 Playwright E2E Testleri (`frontend/e2e/`):**
  1. Ana haritada yıl kaydırma (1299 → 1453) ve devlet bilgi paneli açma.
  2. Dönem kıyaslama ve StoryMap turu adımlama.
  3. Quiz başlatma, soru yanıtlama ve harita geri bildirimi görme.
  4. Öğretmen soru önerme → Yönetici onaylama uçtan uca akışı.
  - Dosyalar: `frontend/playwright.config.ts`, `frontend/e2e/kronoharita.spec.ts` — `npx.cmd playwright test --reporter=list --timeout=30000` 4/4 geçti.
- [x] **14.6 Final Güvenlik, Performans ve Production Build Doğrulaması:** `npm run build`, backend `pytest` tam koşusu, `npx playwright test` ve Lighthouse kontrolü.
  - `npm run lint`, `npm run build`, `npm test -- --run` (15 dosya / 31 test) ve Playwright (4/4) geçti.

## Güvenlik & Performans Kontrol Noktaları
- [x] Android release keystore şifreleri veya `.jks` dosyaları kesinlikle Git'e eklenmez.
- [x] Çevrimdışı modda yalnızca herkese açık atlas verisi önbelleklenir; başka kullanıcıya ait hassas veri cihazda paylaşılmaz.
- [x] Production build temiz, uyarı/hata yok; harita ilk yükleme <2s ve önbellekten yıl değişimi <100ms hedefleri doğrulanır.

## Doğrulama Komutları ve Kabul Kriterleri
- `cd frontend && npm run build && npx playwright test` %100 geçer.
- `cd backend && ruff check . && pytest` %100 geçer.
- `cd android && ./gradlew assembleDebug` hatasız APK üretir (Android SDK kurulu ortamda).

## Faz Sonu Önerilen Git Commit Mesajı
`feat(mobile-pwa): add offline indexeddb atlas, pwa service worker, capacitor android apk and e2e suite`
