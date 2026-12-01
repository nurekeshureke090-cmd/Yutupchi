# Arena'da GitHub'ni qayta ulash — qadam-baqadam

Hozirgi holat: Arena'ning GitHub ulanishi `Yutupchi` repo'siga yozadi,
`Nurautoklentga` ga **403** qaytaradi. Sabab: GitHub App ruxsatida
`Nurautoklentga` tanlanmagan (faqat "select repositories" rejimida bitta repo).

---

## 1-YO'L — Arena sozlamasi orqali (doimiy yechim)

1. Arena'da **Settings** (yoki profil menyusi) → **Connections / Connected apps**
2. **GitHub** qatorini toping
3. **Disconnect** (Uzish) bosing
4. **Connect GitHub** bosing
5. GitHub'da ochilgan sahifada:
   - Agar "**Only select repositories**" tanlangan bo'lsa → dropdown'da
     **`Nurautoklentga`** ni ham belgilang
   - Yoki "**All repositories**" ni tanlang (hammasi bir yo'la)
6. **Install / Authorize / Save** bosing

Tekshirish: shundan keyin men `git push` ni bajarib ko'raman.

**Agar Arena'da "Disconnect" tugmasi bo'lmasa**, GitHub tomonidan boshqaring:

> GitHub → Settings → Applications → **Installed GitHub Apps** →
> Arena (yoki shu nom ostidagi app) → **Configure** →
> "Repository access" → `Nurautoklentga` ni qo'shing → **Save**

---

## 2-YO'L — ilovasiz, 2 daqiqada (eng tez) ⚡

Ruxsat kutmasdan, o'zingiz qo'lda qo'llaysiz — **faqat 2 fayl** o'zgaradi.

### Qadam 1. `Nurautoklentga` repo'sini oching

https://github.com/nurekeshureke090-cmd/Nurautoklentga

### Qadam 2. `ws` ni tuzatish (asosiy xato)

Fayl: **`frontend/scripts/build-backend.mjs`**

`const external = [` ro'yxatidan **oxirgi qatorni o'chiring**:

```js
  "utf-8-validate",
  "ws",              // ← SHU QATORNI O'CHIRING
];
```

Natija:

```js
  "utf-8-validate",
];
```

→ **Commit changes** (message: `fix: ws bundle ichida`)

### Qadam 3. Login'ni olib tashlash

Fayl: **`frontend/src/app/dashboard/layout.tsx`**

Shu blokni **o'chiring** (16–21-qatorlar atrofida):

```tsx
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, isLoading, router]);
```

O'rniga yozing:

```tsx
  // LOGIN OLIB TASHLANGAN: foydalanuvchi /login ga qaytarilmaydi.
```

→ **Commit changes**

### Qadam 4. Deploy

Vercel o'zi qurmaydi (`createDeployments` o'chirilgan). Shuning uchun:

**Vercel → nurautoklentga → Deployments → oxirgi deploy → ⋯ → Redeploy**

Yoki aytsangiz — men deploy qilaman.

---

## 2-YO'L bilan nima bo'ladi

- ✅ `ws` crash tuziladi → API ishlaydi
- ✅ Login yo'q → to'g'ridan-to'g'ri dashboard
- ⚠️ Google tugmasi login sahifasida qolishi mumkin, lekin **u sahifa
  ko'rsatilmaydi** (avtomatik o'tib ketadi) — muammo emas
- ⚠️ Claude'ning `radar/retention` ishlari **buzilmaydi** (tegilmaydi)

To'liq versiya (Google'ni butunlay olib tashlash + avtomatik kirish) —
`patches/nurautoklentga-ws-login-fix.patch` ichida, ruxsat bergach qo'llanadi.
