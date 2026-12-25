# FAZ 11 — Neden–Sonuç Matrisi, StoryMaps ve Çalışma Defteri UI

## Fazın Amacı ve Çıktıları
Üç temel keşif ve çalışma ekranını geliştirmek: (1) Filtrelenebilir **Neden–Sonuç Matrisi ve İlişki Zinciri** ekranı (her düğümden haritadaki konuma ve yıla tek tıkla atlama), (2) Tam ekran haritayla senkronize editoryal **Anlatımlı Tarih Turları (StoryMaps)** oynatıcısı, (3) Kayıtlı kullanıcılar için **Çalışma Defteri (Bookmarks & Notes)** yönetim sayfası.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_11_NEDEN_SONUC_MATRISI_STORYMAPS_VE_DEFTER_UI.md`
- `frontend/src/stores/mapStore.ts`, `frontend/src/lib/api.ts`

## Detaylı Atomik To-Do Listesi
- [x] **11.1 Neden–Sonuç Matrisi & Zincir Ekranı (`src/features/cause-effect/CauseEffectPage.tsx`):**
  - Dönem, devlet ve olay türü filtreleri; 3 sütunlu yapılandırılmış görünüm (Nedenler / Siyasi-Tarihsel Bağlam / Sonuçlar) + seçili olay için etkileşimli SVG ilişki zinciri.
  - Her olay düğümünde "Haritada Gör (Yıl)" butonu ile `/` haritasına ilgili `year` + `event` odağıyla atlama.
  - *Not:* `CauseEffectPage.tsx`, `api.ts` (`causeEffectsApi`), `types/api.ts` ve `App.tsx` güncellendi.
- [x] **11.2 StoryMaps Tur Listesi ve Senkronize Oynatıcı (`src/features/storymaps/`):**
  - Tur kartları (süre, dönem etiketi) ve oynatıcı görünümü: sol/alt tarafta editoryal Serif anlatım kartı (`Cormorant Garamond`), arka/yan tarafta senkronize Leaflet haritası.
  - Adım değiştiğinde harita otomatik olarak `target_year` verisini yükler, `camera_bbox_json` veya olay/devlet sınırına yumuşakça (`flyToBounds`) odaklanır.
  - *Not:* `StoryMapsPage.tsx`, `StoryMapCanvas.tsx` ve `storyMapsApi` eklendi.
- [x] **11.3 Çalışma Defteri UI (`src/features/notebook/NotebookPage.tsx`):**
  - Devlet/olay/yıl/StoryMap yer imlerini filtreleme, Markdown not düzenleme (`DOMPurify` önizlemeli), silme ve doğrudan ilgili harita yılına/devlete geri dönme.
  - Devlet/Olay bilgi panelindeki "Deftere Kaydet" butonunu bu API'ye bağlama.
  - *Not:* `NotebookPage.tsx`, `notebookApi` CRUD uçları ve `EntityDetailPanel.tsx` önbellek yenileme eklendi.
- [x] **11.4 Testler (`Vitest`):** Neden–sonuç filtreleme, StoryMap adım geçişi ve Çalışma Defteri CRUD mock testleri.
  - *Not:* `CauseEffectPage.test.tsx`, `StoryMapsPage.test.tsx`, `NotebookPage.test.tsx` (9 dosya, 22 test geçti).

## Güvenlik & Performans Kontrol Noktaları
- [x] StoryMap ve Çalışma Defteri Markdown içerikleri `DOMPurify` ile temizlenir.
- [x] Sayfalar `React.lazy` ile yüklenir; harita ilk açılış bundle'ını şişirmez.

## Doğrulama Komutları ve Kabul Kriterleri
- `cd frontend && npm run lint && npx tsc --noEmit && npm run test -- --run` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(narrative-ui): add cause-effect matrix, synchronized storymaps player and study notebook ui`
