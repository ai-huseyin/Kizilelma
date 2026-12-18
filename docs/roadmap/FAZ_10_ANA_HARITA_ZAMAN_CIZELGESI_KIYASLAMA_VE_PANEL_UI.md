# FAZ 10 — Ana Harita, Zaman Çizelgesi, Dönem Kıyaslama ve Devlet Bilgi Paneli UI

## Fazın Amacı ve Çıktıları
KronoHarita'nın kalbi olan **Map-First Ana Ekranını** inşa etmek: Leaflet `L.canvas()` renderer ile yüksek performanslı tarihsel sınır/olay/rota çizimi, renk körlüğü dostu palet anahtarı, minimal pusula/ölçek dokunuşu, klavye kısayollu (`Space`, `←/→`, `Esc`) 1200–1700 **İnteraktif Zaman Çizelgesi** (1x/2x/5x oynatma + kritik tarih işaretçileri), sürüklenebilir perdeli **Dönem Kıyaslama Modu** ve web'de sağ drawer / mobilde 3 kademeli sürüklenebilir **Bottom Sheet Devlet Bilgi Paneli** geliştirmek.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_10_ANA_HARITA_ZAMAN_CIZELGESI_KIYASLAMA_VE_PANEL_UI.md`
- `frontend/src/stores/`, `frontend/src/components/ui/`

## Detaylı Atomik To-Do Listesi
- [ ] **10.1 Harita Durum Store'u (`src/stores/mapStore.ts`):** `year` (1200–1700), `compareYear` (nullable), `isPlaying`, `playbackSpeed` (1|2|5), `layers` (`borders`, `events`, `routes`, `labels`), `colorBlindMode`, `selectedStateSlug`, `selectedEventSlug`.
- [ ] **10.2 Leaflet Canvas Harita Motoru (`src/features/map/AtlasMap.tsx`):**
  - Özel kartografik altlık (parşömen/gece gözlemevi uyumlu tile/renk filtresi), `L.canvas()` vektör katmanı, `AbortController` + `debounce` ile `/api/v1/map/snapshot` çekimi ve komşu kritik yılların arka planda `prefetch` edilmesi.
  - Sınır hover vurgusu, olay ikonları (önem derecesine göre), rota çizgileri, minimal pusula gülü & ölçek çubuğu.
- [ ] **10.3 İnteraktif Zaman Çizelgesi (`src/features/map/TimelineBar.tsx`):**
  - `JetBrains Mono` `tabular-nums` yıl göstergesi, Oynat/Duraklat, hız (`1x/2x/5x`), yıl kaydırıcısı, tıklanabilir kritik tarih işaretçileri (1243, 1299, 1402, 1453, 1517, 1526, 1571, 1683, 1699) ve klavye kısayolları (`Space`, `←/→`).
- [ ] **10.4 Dönem Kıyaslama Perdesi (`src/features/map/CompareOverlay.tsx`):** İkinci yıl seçildiğinde ekranı ortadan bölen sürüklenebilir dikey perde (`clip-path` / Leaflet dual pane) + alan değişimi özet rozeti.
- [ ] **10.5 Sağ Katman Kontrolü & Devlet/Olay Bilgi Paneli (`src/features/map/EntityDetailPanel.tsx`):**
  - Web'de sağdan açılan editoryal drawer; mobilde dokunmatik 3 kademeli (kapalı / özet / tam) **Bottom Sheet**.
  - Seçili yıldaki aktif hükümdar, kronolojik hükümdar şeridi, başkent, ilişkili olaylar, "Deftere Kaydet" ve "Bu Devletten/Dönemden Quiz Başlat" aksiyonları.
- [ ] **10.6 Testler:** Zaman çizelgesi oynatma/kısayolları, prefetch mantığı ve drawer/sheet render testleri (`Vitest`).

## Güvenlik & Performans Kontrol Noktaları
- [ ] Zaman çizelgesi sürüklenirken eski HTTP istekleri `AbortController` ile iptal edilir; önbellekten yıl değişimi <100ms sürer.
- [ ] Tüm Markdown açıklamalar `DOMPurify` ile sanitize edilir.
- [ ] `L.canvas()` kullanımı ile çoklu poligonlarda akıcı 60fps yakınlaştırma/kaydırma sağlanır.

## Doğrulama Komutları ve Kabul Kriterleri
- `cd frontend && npm run lint && npx tsc --noEmit && npm run test -- --run` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(map-ui): build leaflet canvas atlas, interactive timeline, compare curtain and state drawer/sheet`
