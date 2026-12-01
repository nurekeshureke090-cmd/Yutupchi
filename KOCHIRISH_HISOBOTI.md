# Nurautoklentga → Yutupchi ko'chirish hisoboti

**Sana:** 2025-12-01
**Branch:** `arena/6a049a54-yutupchi`
**Commit:** `8abeb2e`

---

## 1. Nima ko'chirildi

Claude `Nurautoklentga` da qilgan ishlar ichidan **`Yutupchi` da yo'q** bo'lganlari olindi.
Bor bo'lganlariga tegmadik (nusxa ko'chirmadik).

| Fayl | Holati | Izoh |
|---|---|---|
| `backend/src/modules/youtube/radar.service.ts` | **yangi** | Nisha radari — raqobatchi kanallarni tekshirib, mavzu/verdict/ideya beradi |
| `backend/src/modules/youtube/retention.service.ts` | **yangi** | Ushlab qolish (retention) tahlili |
| `frontend/src/app/dashboard/radar/page.tsx` | **yangi** | Radar sahifasi |
| `frontend/src/components/dashboard/UploadReviewModal.tsx` | **yangi** | Yuklashdan oldin ko'rik oynasi |
| `backend/.../youtube.routes.ts` | tahrir | `POST /youtube/radar` qo'shildi |
| `backend/.../youtube.controller.ts` | tahrir | `nicheRadar` handleri |
| `frontend/.../Sidebar.tsx` | tahrir | «Nisha radari» menyusi + Radar ikonkasi |
| `frontend/src/lib/api.ts` | tahrir | `api.radar()` |
| `frontend/src/types/index.ts` | tahrir | `RadarVideo`, `RadarTopic`, `RadarResult` |

### Yo'l-yo'lakay tuzatilgan 3 ta tip xatosi

Claude'ning kodi `Nurautoklentga` da ishlaydi, lekin `Yutupchi` ga ko'chganda 3 joyda
`tsc` yiqildi. Sabab — `Yutupchi` da bu funksiyalar boshqacha e'lon qilingan edi:

1. `backend/src/modules/ai/gemini.client.ts` — `pollinationsText` **eksport qilinmagan** edi → `export async function` qildik.
2. `backend/src/modules/youtube/youtube-insights.service.ts` — `apiGet` **`private`** edi → ochdik.
3. `frontend/src/types/index.ts` — `RadarTopic` / `RadarVideo` interfeyslari yo'q edi → to'liq qo'shdik.

---

## 2. Topilgan va tuzatilgan jonli xato (eng muhimi)

### Alomat
`POST /backend/youtube/radar` brauzerdan (Next proxy orqali) → **400**
«Qidiruv uchun yo'nalish kiriting».
Xuddi shu so'rov backendga to'g'ridan-to'g'ri (4760-port) → **200**.

Ya'ni **proxy POST tanasini yo'qotayotgan edi**.

### Tekshiruv
Proxy'ga vaqtincha `diag-body` marshruti qo'shildi. Natija:

```
bodyBytes: 22
bodyPreview: {"seeds":["ai tools"]}
```

Tana proxy'ga **to'liq yetib keladi**. Demak xato `reqLike` (soxta `req`) obyektida —
Express/body-parser `req.body` ni hech qachon to'ldirmaydi.

### Ildiz sabab
`body-parser` ish boshlashdan oldin `on-finished` bilan so'rovni tekshiradi:

```js
// node_modules/on-finished/index.js
function isFinished (msg) {
  var socket = msg.socket
  if (typeof msg.complete === 'boolean') {
    return Boolean(msg.upgrade || !socket || !socket.readable || (msg.complete && !msg.readable))
  }
}
```

Bizning soxta socket oddiy obyekt edi:

```js
socket: { remoteAddress: '127.0.0.1', remotePort: 0 }   // ← `readable` YO'Q
```

`socket.readable === undefined` → `!socket.readable === true` → `isFinished()` **`true`** →
body-parser «so'rov allaqachon tugagan» deb **tanani umuman o'qimaydi** (`req.body === undefined`).

Ustiga `complete: true` ham qo'yilgan edi — bu ikkinchi marta xuddi shu xulosani berardi.

### Yechim (`frontend/src/app/backend/[...path]/route.ts`)

```ts
const fakeSocket = () => ({
  readable: true,      // ← ASOSIY: busiz body-parser tanani o'qimaydi
  writable: true,
  destroyed: false,
  remoteAddress: '127.0.0.1',
  remotePort: 0,
  on: () => {}, once: () => {}, addListener: () => {}, removeListener: () => {},
  emit: () => true,
  setTimeout: () => {}, setNoDelay: () => {}, setKeepAlive: () => {},
  destroy: () => {}, end: () => {}, write: () => true,
});
```

va

```ts
socket: fakeSocket(),
connection: fakeSocket(),
readable: true,
complete: false,     // ← `true` bo'lsa: "tana o'qilmagan" deb hisoblanadi
```

### Natija

| Yo'l | Oldin | Keyin |
|---|---|---|
| `POST /backend/youtube/radar` (proxy) | **400** | **200** ✅ |
| `POST /backend/settings` | ishlamasdi | **200** ✅ |
| `POST /backend/support/contact` | ishlamasdi | **200** ✅ |
| `POST /backend/video-ideas/generate` | ishlamasdi | 400 (tanasiz — to'g'ri javob) ✅ |

> **Diqqat:** bu xato faqat radarga tegishli emas edi. Proxy orqali ketgan **barcha POST
> so'rovlar** (skript generatsiyasi, rasm, ovoz, sozlamalar, yuklash) tanasiz ketayotgan edi.
> Shuning uchun bu tuzatish butun saytni ishlatdiradi.

---

## 3. Sinov natijalari

Backend:
```
tsc --noEmit   →  xatosiz
npm run build  →  OK
```

Frontend:
```
tsc --noEmit        →  xatosiz
npm run build       →  Compiled successfully
```

Sahifalar (`next start`, 4750-port):

| Sahifa | Kod |
|---|---|
| `/dashboard` | 200 |
| `/dashboard/radar` | 200 |
| `/dashboard/scenes` | 200 |
| `/dashboard/montage` | 200 |
| `/dashboard/voices` | 200 |
| `/dashboard/insights` | 200 |

API (proxy orqali, `next start`):

| So'rov | Javob |
|---|---|
| `POST /backend/auth/guest` | 200 + token |
| `POST /backend/youtube/radar` `{"seeds":["ai tools"]}` | **200** `{seeds, checkedVideos:0, topics:[], verdict:null, ideas:[]}` |
| `PUT /backend/settings` | 200 |
| `POST /backend/support/contact` | 200 |

`checkedVideos: 0` — sandbox'da YouTube API kaliti yo'qligi uchun. Kalit qo'yilganda to'ladi.

---

## 4. Nima qilinmadi (va nega)

- **`Nurautoklentga` ga push qilinmadi** — GitHub ruxsati (403) faqat `Yutupchi` ga berilgan.
  Shuning uchun kod `Yutupchi` ga ko'chirildi.
- Tayyor patch saqlanib turibdi: `patches/nurautoklentga-ws-login-fix.patch`
  (ruxsat paydo bo'lsa — `git am patches/nurautoklentga-ws-login-fix.patch`).
- Flow API va TTS ga **tegilmadi**.

---

## 5. Jonli manzil

- Production: `https://nurautoklentga.vercel.app`
- Vercel loyiha: `prj_3ksPAM7U742iflMdE2w8gztDd61k` (rootDirectory: `frontend`)
- Deploy: `dpl_BVZftX8FBeHJk98gZViDnwFeqoJQ` (commit `8abeb2e`)
