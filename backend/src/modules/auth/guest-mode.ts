/**
 * Kirish siyosati — Google OAuth OLIB TASHLANGAN.
 *
 * Ilovaga faqat mehmon sessiyasi orqali kiriladi (Google oynasi yo'q).
 * Google client kalitlari endi faqat YouTube kanalini ulash uchun ishlatiladi
 * (u login emas, ruxsat berish — youtube.oauth.ts).
 *
 * GUEST_MODE=false qo'yilsa mehmon kirishi ham yopiladi (ehtiyot uchun).
 */
export function isGuestModeEnabled(): boolean {
  const flag = (process.env.GUEST_MODE ?? '').trim().toLowerCase();
  if (flag === 'false') return false;
  return true;
}

/**
 * Google orqali kirish — DOIM O'CHIRILGAN.
 *
 * Funksiya kodning boshqa joylarida chaqiriladi, shuning uchun saqlab qolindi,
 * lekin har doim false qaytaradi: login sahifasida Google tugmasi chiqmaydi.
 */
export function isGoogleLoginEnabled(): boolean {
  return false;
}

/** YouTube kanalini ulash uchun Google kalitlari bormi (login emas) */
export function isYouTubeOAuthConfigured(): boolean {
  return Boolean(
    (process.env.GOOGLE_CLIENT_ID ?? '').trim() && (process.env.GOOGLE_CLIENT_SECRET ?? '').trim(),
  );
}
