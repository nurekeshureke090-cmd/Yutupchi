# Yangi chat uchun prompt

> Quyidagini **nusxa ko'chirib** yangi chatga qo'ying. Boshidagi repozitoriy
> manzilini o'zgartirmang.

---

```
Repo: https://github.com/nurekeshureke090-cmd/Nurautoklentga
Branch: main
Vercel loyihasi: nurautoklentga (project prj_3ksPAM7U742iflMdE2w8gztDd61k), rootDirectory=frontend

VAZIFA: saytda login BUTUNLAY olib tashlansin va API'dagi "Cannot find module 'ws'"
xatosi tuzatilsin. Foydalanuvchi saytga hech qanday parol/kalit/Google'siz,
to'g'ridan-to'g'ri kirsin.

Hozirgi holat (tekshirilgan):
- /backend/auth/guest -> 200 va token qaytaradi (ishlayapti)
- /backend/capabilities -> googleLogin:false, guestMode:true
- Lekin sayt baribir /login sahifasini ko'rsatadi va login tugmasi ishlamaydi
- Xato: {"error":"proxy_crash","message":"Cannot find module 'ws' Require stack:
  /var/task/frontend/_backend/bundle.cjs"}

Sabab: edge-tts -> isomorphic-ws -> require('ws'). Ammo
frontend/scripts/build-backend.mjs da "ws" `external` ro'yxatida, shuning uchun
bundle uni runtime'da qidiradi va topmaydi.

=== O'ZGARISH 1: ws ni bundle ichiga qo'shish ===
Fayl: frontend/scripts/build-backend.mjs
`const external = [...]` ro'yxatidan "ws" qatorini OLIB TASHLANG (o'chiring).
"ws" — sof JS, native emas, shuning uchun bundle ichida bo'lishi kerak.
Tekshirish: builddan keyin `grep -c 'require("ws")' frontend/_backend/bundle.cjs` = 0

=== O'ZGARISH 2: dashboard /login ga qaytarmasin ===
Fayl: frontend/src/app/dashboard/layout.tsx
Shu blokni o'chiring:
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, isLoading, router]);
O'rniga faqat izoh qoldiring.

=== O'ZGARISH 3: login sahifasi avtomatik kirsin ===
Fayl: frontend/src/app/login/page.tsx
Sahifa ochilishi bilan mehmon sessiyasi avtomatik ochilsin (tugma bosish shart emas):
  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await authApi.guestLogin();
        if (!cancelled && token) {
          setAccessToken(token);
          window.location.replace('/dashboard');
        }
      } catch (error) {
        if (!cancelled) setLoginError(`Avtomatik kirish amalga oshmadi — ${error}`);
      }
    })();
    return () => { cancelled = true; };
  }, [isLoading, isAuthenticated]);
Google tugmasi va Google SVG ni o'chiring — o'rniga oddiy "Kirish →" tugmasi.

=== O'ZGARISH 4 (ixtiyoriy, lekin tavsiya): Google butunlay olib tashlansin ===
- backend/src/modules/auth/auth.routes.ts:
  /auth/google va /auth/google/callback -> 410 Gone JSON, passport olib tashlanadi
- backend/src/modules/auth/guest-mode.ts: isGoogleLoginEnabled() -> har doim false
- frontend/src/context/AuthContext.tsx: login() Google ga yubormasin,
  guestLogin() chaqirib /dashboard ga o'tsin

MUHIM CHEKLOVLAR:
- backend/src/modules/video/video.service.ts GA TEGMANG (xfade/audio tuzatishi bor)
- backend/src/modules/audio/audio.service.ts GA TEGMANG (edge-tts retry bor)
- backend/src/modules/youtube/radar.service.ts, retention.service.ts GA TEGMANG
- frontend/src/app/dashboard/radar/ sahifasiga TEGMANG

SINOV (majburiy):
  cd backend && npx tsc --noEmit && npm run build
  cd frontend && npm run build
  Keyin next start bilan:
    POST /backend/auth/guest   -> 200 + accessToken
    GET  /backend/auth/google  -> 410
    GET  /dashboard            -> 200
    GET  /dashboard/radar      -> 200

DEPLOY: Vercel'da gitProviderOptions.createDeployments = "disabled", shuning uchun
push avtomatik deploy qilmaydi. Deployment'ni alohida yaratish kerak.
Loyiha: nurautoklentga, team_eaosXaIxcZBkC91UGaJW8rOb, production target.
```

---

## Qisqa variant (agar yuqoridagisi uzun bo'lsa)

```
nurekeshureke090-cmd/Nurautoklentga repo'sida:

1. frontend/scripts/build-backend.mjs — `external` ro'yxatidan "ws" ni olib tashlang
   (edge-tts -> isomorphic-ws -> require('ws'), Vercel'da "Cannot find module 'ws'"
   beradi va butun API yiqiladi).
2. Login butunlay olib tashlansin: /login sahifasi ochilishi bilan mehmon sessiyasi
   avtomatik ochilsin, dashboard /login ga qaytarmasin.
   (/backend/auth/guest allaqachon 200 qaytaradi.)

TEGMANG: video.service.ts (xfade), audio.service.ts (edge-tts), radar.service.ts,
retention.service.ts, dashboard/radar/.

Sinov: backend tsc+build, frontend build, /backend/auth/guest = 200,
/dashboard/radar = 200. Keyin production deploy.
```

## Foydali ma'lumot (yangi chatga yopishtirsangiz bo'ladi)

| Narsa | Qiymat |
| --- | --- |
| Repo (sayt) | `nurekeshureke090-cmd/Nurautoklentga` |
| Repo (bizning ishlar) | `nurekeshureke090-cmd/Yutupchi`, PR #1 |
| Vercel project | `prj_3ksPAM7U742iflMdE2w8gztDd61k` |
| Vercel team | `team_eaosXaIxcZBkC91UGaJW8rOb` |
| rootDirectory | `frontend` |
| Production branch | `main` |
| Sayt | https://nurautoklentga.vercel.app |
| Diagnostika | https://nurautoklentga.vercel.app/backend/diag |
| Vercel env | `GUEST_MODE=true`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `DB_DIR=/tmp` |
| Avtomatik deploy | Yoqilmagan — qo'lda yaratish kerak |
