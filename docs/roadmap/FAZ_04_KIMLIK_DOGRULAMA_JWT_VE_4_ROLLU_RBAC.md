# FAZ 04 — Kimlik Doğrulama (JWT), Dönen Refresh Token ve 4 Rollü RBAC

## Fazın Amacı ve Çıktıları
Argon2id parola güvenliği, 15 dakikalık JWT Access Token + veritabanı destekli dönen (rotating) Refresh Token (Web'de `HttpOnly; SameSite=Lax; Secure` cookie, Capacitor mobil istemciler için güvenli header/body adaptörü), token tekrar kullanım (reuse) tespiti, 4 rollü RBAC (`visitor`, `registered`, `teacher`, `admin`) dependency katmanı ve SlowAPI brute-force/rate-limit korumasını kurmak.

## Token Bütçesi (Bu Fazda Okunacak Minimum Dosyalar)
- `AGENT_RULES.md`
- `docs/roadmap/00_MASTER_INDEX.md`
- `docs/roadmap/FAZ_04_KIMLIK_DOGRULAMA_JWT_VE_4_ROLLU_RBAC.md`
- `backend/app/models/user.py`, `backend/app/models/refresh_token.py`

## Detaylı Atomik To-Do Listesi
- [ ] **4.1 Parola & Token Yardımcıları (`app/core/security.py`):** `pwdlib[argon2]` ile Argon2id hash/verify, şifre karmaşıklık doğrulayıcısı (min 8 karakter, büyük/küçük/rakam), `pyjwt` ile Access Token üretim/doğrulama ve `secrets.token_urlsafe` + SHA-256 hash ile Refresh Token üretimi.
- [ ] **4.2 Auth Servisi ve Reuse Detection (`app/services/auth_service.py`):** Kayıt (`register`), giriş (`login`), token yenileme (`refresh` — eski token'ı `revoked_at` ile işaretle, eğer zaten iptal edilmiş token tekrar gelirse kullanıcının tüm aktif oturumlarını iptal et), çıkış (`logout`) ve profil/tema güncelleme.
- [ ] **4.3 Auth Router (`app/routers/auth.py`):** `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `GET /api/v1/auth/me`, `PATCH /api/v1/auth/me` (tema tercihi vb.) endpoint'leri; `X-Client-Platform: mobile` başlığına göre cookie veya JSON refresh token adaptasyonu.
- [ ] **4.4 RBAC Dependency Katmanı (`app/core/deps.py`):** `get_current_user_optional` (Ziyaretçi destekli), `get_current_user`, `require_roles(*roles)` bağımlılıkları ve aktif hesap (`is_active`) kontrolü.
- [ ] **4.5 Rate Limiting (`slowapi`):** `/auth/login` (5/dakika), `/auth/register` (3/dakika), `/auth/refresh` (10/dakika) sınırları.
- [ ] **4.6 Güvenlik & RBAC Testleri (`tests/test_auth_rbac.py`):** Kayıt, yanlış şifre kilidi/rate limit, refresh token rotasyonu, iptal edilmiş token reuse detection, 401/403 rol matrisi testleri.

## Güvenlik & Performans Kontrol Noktaları
- [ ] Parolalar asla düz metin veya zayıf hash ile saklanmaz (`Argon2id`).
- [ ] Refresh token veritabanında ham haliyle değil SHA-256 hash olarak saklanır.
- [ ] Herhangi bir yetki yükseltme (kayıtta `role: admin` gönderme) Pydantic şeması tarafından kesinlikle reddedilir.

## Doğrulama Komutları ve Kabul Kriterleri
- `ruff check .` temiz geçer.
- `pytest tests/test_auth_rbac.py` %100 geçer.

## Faz Sonu Önerilen Git Commit Mesajı
`feat(auth): implement argon2id, jwt with rotating refresh tokens, reuse detection and 4-role rbac`
