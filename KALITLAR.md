# Bepul AI kalitlar — qisqa yo'riqnoma

## 1. Groq (bepul) — eng oson

1. `https://console.groq.com` → **Sign in with Google**
2. Chap menyuda **API Keys** → `https://console.groq.com/keys`
3. **Create API Key** → nom: `nurauto` → **Submit**
4. `gsk_…` bilan boshlanadigan kalitni nusxalash (u **faqat bir marta** ko'rinadi)
5. Saytda: **Sozlamalar → Ulanishlar → Groq (bepul)** maydoniga qo'yish

Kalit brauzerda saqlanadi va avtomatik serverga yuboriladi (shifrlangan).
Bir necha soniyadan keyin ssenariy, g'oyalar va kanal tahlili ishlaydi.

> `signup_blocked` chiqsa: Groq yangi akkauntlarni vaqtincha to'sib qo'yadi
> (VPN/proxy yoki yangi Google hisobi sabab bo'ladi). Variantlar:
> - boshqa tarmoq (mobil internet) yoki VPN'ni o'chirib qayta urinish;
> - `https://console.groq.com/keys` ni **to'g'ridan-to'g'ri** ochish (signup formasini chetlab o'tish);
> - Google hisobi 1 kundan eski bo'lishi kerak;
> - ishlamasa — **Gemini** yoki **OpenRouter** (pastda).

## 2. Gemini (bepul, karta kerak emas) — rasm ham chizadi

1. `https://aistudio.google.com/apikey`
2. Google hisobi bilan kirish
3. **Create API key** → loyiha tanlash → **Create**
4. `AIza…` kalitni nusxalash
5. Saytda: **Sozlamalar → Ulanishlar → Gemini (AI)**

Gemini kaliti bilan **rasm generatsiyasi ham** ishlaydi (Groq rasm chizmaydi).

## 3. OpenRouter (bepul modellar)

1. `https://openrouter.ai/keys` → Google bilan kirish
2. **Create Key**
3. `sk-or-v1-…` kalitni nusxalash
4. Model: `meta-llama/llama-3.3-70b-instruct:free` (bepul)

> Hozircha kod OpenRouter'ni matn uchun ishlatmaydi — faqat Groq va Gemini.
> OpenRouter kerak bo'lsa ayting, qo'shib beraman.

## Nima ishlaydi, nima yo'q

| Vazifa | Gemini | Groq | Ikkalasi yo'q |
| --- | --- | --- | --- |
| Ssenariy (wizard) | ✅ | ✅ | ❌ |
| Video g'oyalari | ✅ | ✅ | ❌ |
| Kanal / transkript tahlili | ✅ | ✅ | ❌ |
| Rasm generatsiyasi | ✅ | ❌ (Groq chizmaydi) | ❌ |
| YouTube Data API (statistika) | — | — | alohida `YOUTUBE_API_KEY` kerak |

Tekshirish: `https://nurautoklentga.vercel.app/backend/capabilities`
`aiText: true` bo'lsa matn AI tayyor.
