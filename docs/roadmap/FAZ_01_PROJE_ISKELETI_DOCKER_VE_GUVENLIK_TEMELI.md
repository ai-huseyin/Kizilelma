# FAZ 01 — Proje İskeleti, Docker Altyapısı ve Güvenlik Temeli

## Fazın Amacı ve Çıktıları
Tek komutla ayağa kalkabilen Docker/Compose geliştirme ortamını (`postgis/postgis:16-3.4`, `backend`, `frontend`), sıkı `.gitignore` ve `.env.example` yapılandırmasını, FastAPI temel sağlık/güvenlik başlıkları iskeletini, Vite + React + TypeScript (`strict: true`) iskeletini, Ruff/ESLint/Prettier kalite kapılarını ve GitHub Actions CI taslağını kurmak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_01_PROJE_ISKELETI_DOCKER_VE_GUVENLIK_TEMELI.md`

## Detaylı Atomik To-Do Listesi
- [x] **1.1 Güvenli `.gitignore` ve `.env.example` Oluşturma:** `.env`, `.venv/`, `node_modules/`, `dist/`, `android/app/build/`, `*.jks`, `*.keystore`, `__pycache__/`, `.pytest_cache/` kayıtlarını ekle; tüm gerekli ortam değişkenlerini (DB, JWT secret placeholder, CORS origins) `.env.example` içinde belgeleyip örnek değerler ver.
  - Değişen dosyalar: `.gitignore`, `.env.example`. Doğrulama: `git status -uall --short` ile `.venv`, `node_modules`, `.env` ve önbellek dizinlerinin izlenmediği doğrulandı.
- [x] **1.2 Backend İskeleti (`backend/`):** `pyproject.toml` (Python 3.11+, FastAPI, Uvicorn, Pydantic v2, pydantic-settings, Ruff, Pytest, httpx), `app/main.py`, `app/core/config.py`, `app/core/security_headers.py` (CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) ve `/api/v1/health` (DB ping hazırlıklı) endpoint'ini oluştur.
  - Değişen dosyalar: `backend/pyproject.toml`, `backend/app/main.py`, `backend/app/core/config.py`, `backend/app/core/security_headers.py`, `backend/app/api/v1/health.py`. Doğrulama: `ruff check .` hatasız geçti.
- [x] **1.3 Frontend İskeleti (`frontend/`):** Vite + React 18 + TypeScript (`strict: true`, `noImplicitAny: true`) kurulumu, `eslint.config.js` (`@typescript-eslint/no-explicit-any: error`), `.prettierrc`, `vitest.config.ts` ve temel `/src/main.tsx`, `/src/App.tsx` oluştur.
  - Değişen dosyalar: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/eslint.config.js`, `frontend/.prettierrc`, `frontend/vitest.config.ts`, `frontend/vite.config.ts`, `frontend/index.html`, `frontend/src/main.tsx`, `frontend/src/App.tsx`. Doğrulama: `npm run lint` ve `npx tsc --noEmit` hatasız geçti.
- [x] **1.4 Docker & Compose Orkestrasyonu:** `backend/Dockerfile`, `frontend/Dockerfile` ve kök dizinde `docker-compose.yml` (`db` PostGIS 16 + healthcheck, `backend` hot-reload, `frontend` Vite dev) oluştur.
  - Değişen dosyalar: `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`. Doğrulama: `docker compose config -q` çıkış kodu `0` ile geçti.
- [x] **1.5 CI Şablonu:** `.github/workflows/ci.yml` içine backend (`ruff check`, `pytest`) ve frontend (`eslint`, `tsc --noEmit`, `vitest run`) adımlarını tanımla.
  - Değişen dosyalar: `.github/workflows/ci.yml`.
- [x] **1.6 Duman Testi (Smoke Test):** Backend health endpoint'i için ilk `pytest` testini (`tests/test_health.py`) ve frontend için ilk `Vitest` testini yaz.
  - Değişen dosyalar: `backend/tests/test_health.py`, `frontend/src/test/setup.ts`, `frontend/src/App.test.tsx`. Doğrulama: `pytest` (1/1) ve `vitest --run` (1/1) %100 geçti.

## Güvenlik & Performans Kontrol Noktaları
- [x] `.env` veya gerçek secret anahtarları Git izlemesine girmedi (`git status` ile doğrulandı).
- [x] FastAPI middleware tüm yanıtlara `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` ekliyor; CORS yalnızca tanımlı origin'lere açık.
- [x] TypeScript `strict: true` ve `no-explicit-any` aktif.

## Doğrulama Komutları ve Kabul Kriterleri
- `docker compose config` hatasız geçer.
- `cd backend && ruff check . && pytest` %100 geçer.
- `cd frontend && npm run lint && npx tsc --noEmit && npm run test -- --run` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`chore(infra): initialize monorepo skeleton, docker-compose postgis, ci and security baseline`
