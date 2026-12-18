# AGENT_RULES.md — KronoHarita Mühendislik, Tasarım ve Bağlam Anayasası

Bu dosya, KronoHarita projesinin tüm fazlarında **kesin olarak** uyulması gereken mimari kısıtları, kod standartlarını, Anti-AI tasarım ilkelerini, güvenlik kurallarını ve bağlam/token bütçesi protokolünü tanımlar.

---

## 1. Token Dostu 14 Fazlı Çalışma Protokolü
1. **Bağlam Bütçesi (Context Budget):** Her faz oturumunda yalnızca şu 3 kaynak okunur:
   - `AGENT_RULES.md`
   - `docs/roadmap/00_MASTER_INDEX.md`
   - İlgili tek faz dosyası (`docs/roadmap/FAZ_XX_*.md`)
   - **ASLA bağlama alma:** Diğer faz dosyaları, `node_modules/`, `dist/`, `.venv/`, `android/build/`, `.git/`, büyük `.geojson` veri dosyaları.
2. **Atomik To-Do ve Checkpoint:**
   - Her alt görev tamamlandığında ilgili faz dosyasında `- [ ]` → `- [x]` yapılır ve altına en fazla 3 satırla değişen dosyalar + test/doğrulama sonucu not düşülür.
   - Bir fazdaki tüm alt görevler ve doğrulama kriterleri tamamlandığında `docs/roadmap/00_MASTER_INDEX.md` içindeki ilgili faz kutucuğu da `- [ ]` → `- [x]` olarak işaretlenir.
3. **Faz Sonu Durma Kuralı:**
   - Her faz tamamlandığında doğrulama komutları çalıştırılır, kısa özet + çıktı sunulur ve bir sonraki faza geçmeden kullanıcı onayı beklenir.
4. **Minimal Diff İlkesi:**
   - Mevcut bir dosyayı güncellerken tüm dosyayı baştan yazma; yalnızca değişen fonksiyon, tip veya bileşeni hedefle.
5. **Türkçe & UTF-8:**
   - Tüm arayüz metinleri, hata mesajları (kullanıcıya dönük), dokümantasyon ve tarih içerikleri düzgün Türkçe karakterlerle (`ç, ğ, ı, İ, ö, ş, ü`) yazılır.

---

## 2. Mimari ve Teknoloji Kısıtları

### Backend (`backend/`)
- **Stack:** Python 3.11+, Async FastAPI, Pydantic v2, SQLAlchemy 2.0 (`AsyncSession`), GeoAlchemy2, Alembic, `asyncpg`, `slowapi`, `argon2-cffi` / `pwdlib[argon2]`, `pyjwt`, `nh3` (HTML/Markdown sanitizasyon).
- **Katmanlı Mimari:** `routers/` (HTTP + RBAC + Rate Limit) → `services/` (iş mantığı) → `repositories/` (SQL/PostGIS sorguları) → `models/` (SQLAlchemy ORM) + `schemas/` (Pydantic v2).
- **Yasaklar:**
  - Senkron DB sürücüsü (`psycopg2` runtime'da kullanılmaz; Alembic için gerekirse async env kullanılır).
  - Ham string birleştirmeli SQL (`f"SELECT ... {var}"`) KESİNLİKLE YASAK. %100 parametrik SQLAlchemy/GeoAlchemy2 sorguları.
  - Endpoint içinde doğrudan iş mantığı veya DB oturum yönetimi yazmak yasak; `Depends()` ile enjekte edilir.

### Frontend & Mobil (`frontend/` + `android/`)
- **Stack:** React 18+, TypeScript (`strict: true`), Vite, Tailwind CSS, Leaflet.js (Canvas renderer), Zustand, TanStack Query, React Router v6+, Lucide React (`strokeWidth={1.5}`), `@capacitor/core` + `@capacitor/android`.
- **Yasaklı Pratikler & Kütüphaneler:**
  - `any` tipi KESİNLİKLE YASAK (`unknown` + type guard kullanılır).
  - `eslint-disable`, `@ts-ignore`, `@ts-expect-error` gerekçesiz yasak.
  - Ağır UI kitleri (MUI, AntDesign, Chakra) veya jenerik SaaS şablonları YASAK.
  - `dangerouslySetInnerHTML` ham veriyle YASAK (gerekirse `DOMPurify` ile sanitize edilir).
  - Web'de `localStorage` içine JWT Access/Refresh token yazmak YASAK (Web'de Refresh Token `HttpOnly` cookie, Access Token memory/Zustand; Capacitor APK'da `@capacitor/preferences` / güvenli adaptör kullanılır).

---

## 3. Anti-AI Tasarım Manifestosu ("Arşiv Kartografyası & Editoryal Atlas")

### KESİN YASAKLAR ("AI Slop" Yasağı)
- Mor/mavi neon SaaS gradyanları, parlayan/neon gölgeli butonlar, her karta basılan ağır `backdrop-filter` glassmorphism efektleri **KESİNLİKLE YASAK**.
- Başlık, buton, sekme, menü veya rozetlerde **emoji kullanımı KESİNLİKLE YASAK** (yalnızca `1.5px` stroke'lu Lucide SVG ikonları).
- Yapay "Yapay zeka destekli..." banner'ları, işlevsiz süs butonları, sahte/uydurma istatistik kartları **KESİNLİKLE YASAK**.
- Saf `#000000` siyah ve göz yoran `#FFFFFF` beyaz arka plan kullanımı **YASAK**.

### ZORUNLU GÖRSEL DİL
- **Aydınlık Tema (Varsayılan — Parşömen & Mürekkep):**
  - Yüzeyler: `#F6F2E9` (ana arşiv kağıdı), `#ECE5D6` (ikincil yüzey), `#FBF9F4` (yükseltilmiş kart).
  - Metin: `#1C1917` (demir-mazı mürekkebi), `#57534E` (ikincil), `#78716C` (soluk).
  - Vurgular: `#8B2635` (Kızılelma Kırmızısı — ana aksiyon), `#9A6B2F` (Eskitilmiş Pirinç — zaman çizelgesi/aktif), `#244C66` (Kartografya Laciverti — bilgi/link), `#3D6B4F` (Zeytin Yeşili — doğru yanıt), `#A63A3A` (Hata).
  - Kenarlıklar: `1px solid rgba(28, 25, 23, 0.12)`.
- **Karanlık Tema (Gece Gözlemevi):**
  - Yüzeyler: `#121417` (arduvaz), `#1A1D22` (panel), `#22262D` (yükseltilmiş).
  - Metin: `#EAE4D7` (sıcak fildişi), `#A39E93` (ikincil).
  - Vurgular: `#C89B54` (yumuşatılmış pirinç), `#B84A58` (derin kiremit), `#5B8BA8` (gece mavisi).
- **Tipografi (Türkçe Tam Destekli):**
  - Başlıklar, devlet adları, StoryMap anlatıları: `Cormorant Garamond` / `Newsreader` (Editoryal Serif).
  - Arayüz kontrolleri ve formlar: `Plus Jakarta Sans` / `Inter`.
  - Yıllar, koordinatlar, sayaçlar: `JetBrains Mono` + ZORUNLU `font-variant-numeric: tabular-nums`.
- **Erişilebilirlik & Zanaatkarlık:**
  - WCAG 2.1 AA kontrast, `focus-visible` halkaları, `prefers-reduced-motion` desteği, renk körlüğü dostu harita paleti anahtarı.
  - 4px/8px boşluk ritmi, özel skeleton yükleyiciler, anlamlı empty state'ler, `ErrorBoundary`, `150ms–250ms cubic-bezier` geçişler.

---

## 4. Güvenlik Standartları (Değiştirilemez)
1. Parolalar `Argon2id` ile hash'lenir; şifre politikası (min 8 karakter, büyük/küçük/rakam) + giriş brute-force rate limit uygulanır.
2. JWT Access Token (15 dk) + DB destekli dönen Refresh Token (7 gün, `refresh_tokens` tablosunda SHA-256 hash). Logout veya token tekrar kullanımında (reuse detection) aile/oturum iptal edilir.
3. Her korumalı endpoint'te RBAC (`Visitor`, `Registered`, `Teacher`, `Admin`) + nesne bazlı yetki kontrolü (IDOR engelleme) zorunludur.
4. Güvenlik başlıkları: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy`.
5. Admin GeoJSON yüklemeleri max 5 MB, şema doğrulamalı ve PostGIS `ST_IsValid` / `ST_MakeValid` kontrollü olmalıdır.
6. `.env`, gerçek secret'lar, Android release `.keystore` / `.jks` dosyaları asla Git'e girmez.

---

## 5. Performans ve Kalite Standartları
- PostGIS `GIST` mekansal indeksler + `(valid_from_year, valid_to_year)` bileşik `B-Tree` + `pg_trgm` GIN indeksler.
- Harita API'de `zoom` duyarlı `ST_SimplifyPreserveTopology`, yanıtlarında `ETag` + `Cache-Control` + Gzip/Brotli.
- Frontend'de `debounce` + `AbortController` + komşu kritik yıl `prefetch` + `React.lazy` rota bölme + Leaflet Canvas renderer.
- Her faz sonunda ilgili `pytest`, `vitest`, `ruff`, `eslint` veya `tsc` kontrolleri geçmeden faz kapatılmaz.
