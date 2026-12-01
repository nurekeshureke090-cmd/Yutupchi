# Qaysi repo nima? (muhim)

## Ikki repo bor

| Repo | Nima | Sayt shundan quriladimi |
| --- | --- | --- |
| `nurekeshureke090-cmd/Yutupchi` | Bizning ishlar (PR #1, 40 commit) | ❌ yo'q |
| `nurekeshureke090-cmd/Nurautoklentga` | Vercel shu yerga bog'langan, `main` | ✅ **HA** |

Vercel loyihasi: `nurautoklentga` (`prj_3ksPAM7U742iflMdE2w8gztDd61k`),
`rootDirectory=frontend`, production branch `main`.

## `Nurautoklentga` hozirgi holati (2026-12-01 tekshiruv)

BOR ✅
- `radar`, `retention`, `UploadReviewModal` — Claude'ning yangi ishlari
- `scenes / montage / voices / insights` sahifalari
- AI: kalitlar hovuzi (`GEMINI_API_KEYS`), `FREE_AI_URL` presetlari,
  `generateImageFree` (Pollinations), `pollinationsText`
- `guestLogin` 404 fix (GUEST_MODE qattiq sharti olib tashlangan)
- Rasm rate-limit (`fetchImageWithRateLimit`, `retryDelayMs`)

YO'Q ❌ (sayt shularsiz ishlamaydi)
- **`ws` bundle fix** — `"ws"` hali `external` ro'yxatida
- **`/backend/diag`** — diagnostika endpointi
- **Login olib tashlanishi** — Google login hali bor, `/login` ga qaytariladi

## Tayyor patch

`patches/nurautoklentga-ws-login-fix.patch` — 6 fayl:

| Fayl | O'zgarish |
| --- | --- |
| `frontend/scripts/build-backend.mjs` | `"ws"` external'dan chiqarildi |
| `backend/src/modules/auth/auth.routes.ts` | `/auth/google` → 410, passport olib tashlandi |
| `backend/src/modules/auth/guest-mode.ts` | `isGoogleLoginEnabled()` → doim false |
| `frontend/src/app/login/page.tsx` | Google tugmasi olib tashlandi, avtomatik kirish |
| `frontend/src/app/dashboard/layout.tsx` | `/login` ga qaytarish olib tashlandi |
| `frontend/src/context/AuthContext.tsx` | `login()` mehmon sessiyasini ochadi |

Claude'ning `radar/retention/upload-review` ishlariga **tegilmagan** — sinovda
`/dashboard/radar` 200 qaytardi.

## Qanday qo'llash (ruxsat bergandan keyin)

```bash
git clone https://github.com/nurekeshureke090-cmd/Nurautoklentga.git
cd Nurautoklentga
git am /path/to/patches/nurautoklentga-ws-login-fix.patch
git push origin main
```

Vercel avtomatik deploy qiladi (yoki Vercel'da Redeploy bosing).

## Nega hozir qo'lda qo'llanmayapti

Arena'dagi GitHub ulanishi `Yutupchi` ga yozadi, `Nurautoklentga` ga **yo'q**:

```
remote: Permission to nurekeshureke090-cmd/Nurautoklentga.git denied (403)
Resource not accessible by integration
```

Yechim: Arena'da GitHub'ni qayta ulash va ruxsat berishda **`Nurautoklentga`**
repo'sini ham belgilash.
