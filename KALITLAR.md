# Kalitlar — nima majburiy, nima ixtiyoriy

> **Qisqa javob:** hech qanday kalit **majburiy emas** va **billing (karta) kerak emas**.
> Kalit qo'shsangiz sifat tezroq/yaxshiroq bo'ladi, qo'shmasangiz ham ilova ishlaydi.

## Kalitsiz ham ishlaydigan zaxira (bepul, karta yo'q)

| Vazifa | Kalitsiz zaxira | Cheklov |
| --- | --- | --- |
| Rasm generatsiyasi | **Pollinations** (`image.pollinations.ai`, Flux) | ~15 soniyada 1 so'rov, suv belgisi bo'lishi mumkin |
| Matn (ssenariy, g'oyalar, tahlil) | **Pollinations matn** → keyin **Groq** bo'lsa Groq | sekinroq, sifat pastroq |

Shu sababli AI kaliti bo'lmasa ham "kalit yo'q" xatosi chiqmaydi — ishlashda davom etadi.

## Kalit qo'shsangiz nima yaxshilanadi

| Kalit | Qayerdan (bepul, karta yo'q) | Nima beradi |
| --- | --- | --- |
| **Groq** | `console.groq.com/keys` | Matn: tez va aniq (llama-3.3-70b). **Eng foydali kalit.** |
| **Gemini** | `aistudio.google.com/apikey` | Matn + **sifatli rasm** (kunlik bepul kvota) |
| **YouTube Data API** | `console.cloud.google.com` | Kanal statistikasi, videolar, izohlar |
| **Google OAuth Client ID** | `console.cloud.google.com/apis/credentials` | YouTube'ni hisobga ulash (secret kerak emas) |

> Gemini haqida: **bepul kvota bor va karta talab qilinmaydi**. Billing faqat kvotadan
> oshib ketganda kerak bo'ladi — siz uni **yoqmasangiz**, hech qanday pul yechilmaydi,
> shunchaki o'sha kuni AI to'xtaydi (bizda esa avtomatik Groq/Pollinations zaxirasi ishlaydi).

## Groq: `signup_blocked` chiqsa

Bu Groq'ning o'z to'sig'i (VPN/proxy, yangi Google hisobi, bitta IP'dan ko'p urinish).
Tartib bilan:

1. VPN/proxy'ni o'chirib, mobil internetdan urinish
2. To'g'ridan-to'g'ri `https://console.groq.com/keys` (signup formasini chetlab o'tadi)
3. Google hisobi kamida 1 kunlik bo'lsin
4. Ishlamasa — **hech narsa qilish shart emas**: Gemini kaliti yetarli, u ham bo'lmasa
   Pollinations zaxirasi ishlaydi

## Alternativa: OpenRouter (bepul `:free` modellar)

`openrouter.ai/keys` → `sk-or-v1-…`. Hozir kod uni ishlatmaydi — aytsangiz qo'shaman.

## Tekshirish

`https://nurautoklentga.vercel.app/backend/capabilities`

```json
{ "aiText": true, "gemini": false, "groq": false, "imageFree": true }
```

`imageFree: true` — rasm kalitsiz ham ishlaydi.

## "Cheksiz kalit beradigan" GitHub loyihalari — rostini

Instagram/Telegram'da ko'rsatiladigan "Gemini kalit generatori", "free API key leech",
"quota bypass", "key rotator" loyihalari **yangi kalit yaratmaydi**. Ular odatda:

1. **Ochiq (public) kalitlarni** yig'ib beradi — ular bir necha soatda o'chiriladi
   yoki limitga tushadi;
2. **Boshqalarning kalitlarini** ishlatadi (o'g'irlik) — Google shartlarini buzadi;
3. **Kvotani aylanib o'tishga** urinadi — hisob bloklanadi.

Natija: ishlagandek ko'rinadi, keyin butun ilova to'xtaydi va hisobingiz bloklanadi.
**Bunday loyihalarni ishlatmang.**

### Haqiqiy va xavfsiz yechim (kodga qo'shildi)

**Bir nechta O'Z kalitingizni navbat bilan ishlatish (key pool):**

```
GEMINI_API_KEYS=AIza...1,AIza...2,AIza...3
```

yoki Sozlamalar → Ulanishlar → Gemini maydoniga vergul bilan:
`AIza...1,AIza...2,AIza...3`

Kvota tugagan kalit avtomatik chetga o'tadi va keyingisi ishlatiladi → amalda
**3 kalit = ~3x kunlik limit**. Diqqat: bu ham cheksiz emas, lekin qonuniy va barqaror.

### Yana bir bepul yo'l: `FREE_AI_URL` (istalgan OpenAI-mos xizmat)

Bitta env bilan ko'p bepul provayder ishlaydi (OpenRouter, Cerebras, Mistral, GitHub Models):

```
FREE_AI_URL=https://openrouter.ai/api/v1
FREE_AI_KEY=sk-or-v1-...
FREE_AI_MODEL=meta-llama/llama-3.3-70b-instruct:free
```

### To'liq zanjir (avtomatik)

1. Gemini (kalitlar hovuzi, navbat bilan)
2. Groq (bepul)
3. `FREE_AI_URL` (agar sozlangan bo'lsa)
4. Pollinations (kalitsiz, oxirgi zaxira)

Shu sababli ilova hech qachon "kalit yo'q" deb to'xtamaydi.
