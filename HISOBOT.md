# Yutupchi = Nurautoklentga (to'liq nusxa)

**Commit:** `6a53cad` · **Branch:** `arena/6a049a54-yutupchi`

---

## Nima qilindi

`Nurautoklentga` reposining **barcha 219 ta fayli** `Yutupchi` ga ko'chirildi.
42 ta fayl almashtirildi, qolgani bir xil edi. Endi ikkala repo tarkibi bir xil.

Eski `Yutupchi` hujjatlari (GITHUB_ULASH, YANGI_CHAT_PROMPT, KOCHIRISH_HISOBOTI,
patches/) o'chirildi — ular endi keraksiz.

---

## Saqlab qolingan 4 ta tuzatish

Bularsiz sayt **ishlamaydi**, shuning uchun `Nurautoklentga` nusxasi ustiga qaytarildi:

### 1. Proxy POST tanasi — `frontend/src/app/backend/[...path]/route.ts`

`Nurautoklentga` da `socket` oddiy obyekt (`{ remoteAddress }`) — `readable` xossasi yo'q.

```js
// on-finished/index.js — body-parser birinchi shu bilan tekshiradi
return Boolean(msg.upgrade || !socket || !socket.readable || (msg.complete && !msg.readable))
```

`socket.readable === undefined` → `!socket.readable === true` → body-parser «so'rov tugagan»
deb **tanani o'qimaydi**. Natijada proxy orqali ketgan **barcha POST** (skript, rasm, ovoz,
sozlamalar, radar) tanasiz ketadi.

**Yechim:** haqiqiy `net.Socket` ga o'xshash `fakeSocket()` (`readable: true, writable: true,
on/once/...`) va `complete: false`.

### 2. `ws` bundle ichida — `frontend/scripts/build-backend.mjs`

`Nurautoklentga` da `"ws"` `external` ro'yxatida. `isomorphic-ws` (edge-tts orqali)
`require('ws')` qiladi — external bo'lsa Vercel'da `Cannot find module 'ws'` bilan
**butun API yiqiladi**.

**Yechim:** `ws` external ro'yxatidan olib tashlandi (sof JS, bundle bo'ladi).

### 3. Kalitsiz AI — `backend/src/modules/ai/ai-keys.ts` + 6 controller

`GeminiClient.generate()` da 4 pog'onali zaxira bor:
Gemini → Groq → `FREE_AI_URL` → **Pollinations (kalitsiz)**.

Lekin controller'lar AI'ni chaqirishdan **oldin** to'sib qo'yardi:

```ts
if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) {
  res.status(500).json({ message: "AI kaliti yo'q…" });   // 4-pog'onaga yetib bormaydi
}
```

**Yechim:** `hasTextAiKey()` markaziy funksiyasi (`FREE_AI_URL` + `FREE_TEXT_FALLBACK`
hisobga olinadi) va 6 ta controllerda qo'llanildi. Wizard + transkript ustalaridagi
alohida to'siqlar ham olib tashlandi.

### 4. Google login butunlay olib tashlandi

`Nurautoklentga` da Google login **saqlanib qolgan** (faqat sozlanmagan bo'lsa 503).
Talab: login umuman bo'lmasin, sayt to'g'ridan-to'g'ri kirsin.

| Joy | O'zgarish |
|---|---|
| `auth.routes.ts` | `/auth/google` va `/auth/google/callback` → **410 Gone** |
| `dashboard/layout.tsx` | `/login` ga qaytarish olib tashlandi |
| `login/page.tsx` | Google tugmasi o'chirildi, faqat «Kirish» |
| `AuthContext.tsx` | `login()` Google'ga emas, mehmon sessiyasiga o'tadi |

> YouTube kanalini **ulash** (`youtube.oauth.ts`, `GOOGLE_CLIENT_ID`) saqlanadi —
> bu login emas, ruxsat berish.

---

## Sinov natijalari

```
backend  tsc --noEmit  → xatosiz
backend  npm run build → OK
frontend tsc --noEmit  → xatosiz
frontend npm run build → Compiled successfully
```

Sahifalar (`next start`, 4800-port) — hammasi **200**:
`/dashboard`, `/radar`, `/insights`, `/scenes`, `/montage`, `/voices`,
`/settings`, `/youtube`, `/image`, `/upload`, `/login`

API (proxy orqali):

| So'rov | Natija |
|---|---|
| `POST /backend/youtube/radar` | **200** ✅ |
| `POST /backend/youtube/analyze-channel` (kalitsiz) | **400** «kanal ulanmagan» ✅ (500 emas) |
| `GET /backend/auth/google` | **410** ✅ |
| `PUT /backend/settings` | **200** ✅ |
| `GET /backend/capabilities` | `aiText=true googleLogin=false guestMode=true` ✅ |

---

## Jonli manzil

`https://nurautoklentga.vercel.app` — Vercel loyiha `prj_3ksPAM7U742iflMdE2w8gztDd61k`,
rootDirectory `frontend`, commit `6a53cad`.
