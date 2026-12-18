# FAZ 09 — "Arşiv Kartografyası" Tasarım Sistemi ve Uygulama Kabuğu UI

## Fazın Amacı ve Çıktıları
Anti-AI tasarım manifestosuna %100 sadık **Arşiv Kartografyası & Editoryal Atlas** tasarım sistemini kurmak: Parşömen & Mürekkep (aydınlık) ve Gece Gözlemevi (karanlık) tema token'ları, Türkçe tam destekli Google/yerel font yüklemesi (`Cormorant Garamond`, `Plus Jakarta Sans`, `JetBrains Mono` + `tabular-nums`), temel atomik bileşenler, `ErrorBoundary`, `Cmd+K` küresel arama paleti, API istemcisi (JWT + refresh interceptor) ve masaüstü/mobil (`safe-area-inset` + alt navigasyon) duyarlı uygulama kabuğunu oluşturmak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_09_ARSIV_KARTOGRAFYASI_TASARIM_SISTEMI_VE_KABUK_UI.md`
- `frontend/src/App.tsx`, `frontend/package.json`

## Detaylı Atomik To-Do Listesi
- [ ] **9.1 Tasarım Tokenları & Tipografi (`src/styles/tokens.css`, `tailwind.config.ts`):** Aydınlık/karanlık CSS değişkenleri (`--bg-canvas`, `--bg-surface`, `--accent-crimson`, `--accent-brass`, `--accent-navy`, `--accent-olive`), `tabular-nums`, `focus-visible` ve `prefers-reduced-motion` kurallarını tanımla.
- [ ] **9.2 Atomik UI Bileşenleri (`src/components/ui/`):** `Button`, `Badge`, `Card`, `Skeleton`, `EmptyState`, `Tabs`, `Toast`, `ErrorBoundary` — yalnızca Lucide `1.5px` stroke ikonlar, sıfır emoji, sıfır neon gradyan.
- [ ] **9.3 API İstemcisi ve Auth Store (`src/lib/api.ts`, `src/stores/authStore.ts`):** TanStack Query istemcisi, `401` durumunda otomatik `/auth/refresh` kuyruğu, Web (`HttpOnly` cookie) ve Capacitor (`Preferences` adaptörü) uyumlu platform soyutlaması.
- [ ] **9.4 Responsive Kabuk & Navigasyon (`src/components/layout/AppShell.tsx`):**
  - Masaüstünde ince yüzer üst bar (Atlas, Neden–Sonuç, StoryMaps, Quiz, Defter, Rol Paneli + Tema + `Cmd+K` tetikleyici).
  - Mobilde/APK'da tek elle erişilebilir alt navigasyon barı + `env(safe-area-inset-*)` uyumu.
- [ ] **9.5 Küresel Arama Modalı (`Cmd+K`):** `/api/v1/search` ile debounce'lu arama, klavye ok tuşlarıyla gezinme, devlet/olay/StoryMap sonucuna tek tıkla atlama.
- [ ] **9.6 Auth Sayfaları (`/giris`, `/kayit`) & Korunan Rotalar (`RoleGuard`):** Temiz, editoryal giriş/kayıt formları ve rol bazlı rota koruması + `React.lazy` sayfa bölme.
- [ ] **9.7 Bileşen & Erişilebilirlik Testleri:** Tema değiştirme, `Cmd+K` açma/kapama ve `RoleGuard` için `Vitest` + Testing Library testleri.

## Güvenlik & Performans Kontrol Noktaları
- [ ] Web sürümünde JWT Access Token yalnızca memory'de tutulur; `localStorage`'a token yazılmaz.
- [ ] Tüm rota sayfaları `React.lazy` + `Suspense` ile bölünür.
- [ ] `any` tipi sıfır; `tsc --noEmit` ve `eslint` hatasız geçer.

## Doğrulama Komutları ve Kabul Kriterleri
- `cd frontend && npm run lint && npx tsc --noEmit && npm run test -- --run` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(ui-shell): build archival cartography design system, themes, cmd+k search and app shell`
