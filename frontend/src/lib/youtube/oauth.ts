/**
 * YouTube OAuth — brauzerdan (backend'siz) ulash.
 *
 * Google "Web application" client:
 *   GOOGLE_CLIENT_ID       → https://<loyiha>.vercel.app  (origin)
 *   GOOGLE_CLIENT_SECRET   → hech qachon brauzerga tushmaydi (backend env'da qoladi)
 *
 * Bu oqim `token` (implicit) javob turini ishlatadi — kalit (secret) talab qilinmaydi:
 *   1. foydalanuvchi Google'ga yuboriladi (youtube.readonly + yt-analytics.readonly)
 *   2. qaytishda `#access_token=...` ni o'qiymiz
 *   3. kanal statistikasi Data API'dan olinadi, token localStorage'da (1 soat) saqlanadi
 *
 * To'liq backend oqimi (refresh token, yuklash) uchun `youtube.oauth.ts` (server) ishlatiladi.
 */

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const API = 'https://www.googleapis.com/youtube/v3';

export const YT_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
].join(' ');

const TOKEN_KEY = 'nurauto_yt_token';
const STATE_KEY = 'nurauto_yt_oauth_state';

export interface StoredToken {
  accessToken: string;
  expiresAt: number;
  scope: string;
}

/** Client ID — env yoki Sozlamalardan (build vaqtida NEXT_PUBLIC_GOOGLE_CLIENT_ID) */
export function googleClientId(): string {
  const envId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '').trim();
  if (envId) return envId;
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem('nurauto_settings_v1');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { apiKeys?: { googleClientId?: string } };
    return (parsed.apiKeys?.googleClientId ?? '').trim();
  } catch {
    return '';
  }
}

/** Google Cloud'ga aynan qaysi redirect URI yozilishi kerak */
export function expectedRedirectUri(): string {
  if (typeof window === 'undefined') return 'https://<domen>/dashboard/youtube';
  return `${window.location.origin}/dashboard/youtube`;
}

export function loadToken(): StoredToken | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const token = JSON.parse(raw) as StoredToken;
    if (!token.accessToken || token.expiresAt <= Date.now()) return null;
    return token;
  } catch {
    return null;
  }
}

export function saveToken(accessToken: string, expiresInSec: number, scope: string) {
  try {
    window.localStorage.setItem(
      TOKEN_KEY,
      JSON.stringify({ accessToken, expiresAt: Date.now() + (expiresInSec - 60) * 1000, scope } satisfies StoredToken),
    );
  } catch {}
}

export function clearToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

/**
 * Google rozilik oynasiga yuborish.
 * @returns true — yo'naltirish boshlandi; false — client ID yo'q
 */
export function startGoogleOAuth(clientId = googleClientId()): boolean {
  if (!clientId) return false;
  const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
  try {
    sessionStorage.setItem(STATE_KEY, state);
  } catch {}
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: expectedRedirectUri(),
    response_type: 'token',
    scope: YT_SCOPES,
    include_granted_scopes: 'true',
    state,
    prompt: 'consent',
  });
  window.location.href = `${AUTH_ENDPOINT}?${params.toString()}`;
  return true;
}

/**
 * Qaytishdagi `#access_token=...` ni o'qib saqlaydi va URL'ni tozalaydi.
 * @returns ulangan bo'lsa true
 */
export function consumeOAuthHash(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash.includes('access_token') && !hash.includes('error')) return false;

  const params = new URLSearchParams(hash);
  const token = params.get('access_token');
  const error = params.get('error');
  const expiresIn = Number(params.get('expires_in') ?? 3600);

  // URL'dan tokenni olib tashlaymiz (tarixga yozilmasin)
  window.history.replaceState({}, '', window.location.pathname + window.location.search);

  if (error || !token) return false;
  saveToken(token, Number.isFinite(expiresIn) ? expiresIn : 3600, params.get('scope') ?? '');
  return true;
}

/* ─────────────── Data API (token bilan) ─────────────── */

async function authedGet<T>(path: string, params: Record<string, string>, token: string): Promise<T> {
  const url = `${API}${path}?${new URLSearchParams(params).toString()}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`YouTube API ${res.status}: ${body.slice(0, 160)}`);
  }
  return (await res.json()) as T;
}

export interface OAuthChannelInfo {
  channelId: string;
  channelName: string;
  channelHandle: string | null;
  thumbnail: string | null;
  subscriberCount: number;
  viewCount: number;
  videoCount: number;
}

/** "mening kanalim" — token egasining kanali */
export async function fetchMyChannel(token: string): Promise<OAuthChannelInfo> {
  const data = await authedGet<{
    items: Array<{
      id: string;
      snippet: { title: string; customUrl?: string; thumbnails?: { high?: { url?: string }; default?: { url?: string } } };
      statistics: { subscriberCount?: string; viewCount?: string; videoCount?: string };
    }>;
  }>('/channels', { part: 'snippet,statistics', mine: 'true' }, token);

  const item = data.items?.[0];
  if (!item) throw new Error('Bu Google akkauntga YouTube kanali bog‘lanmagan.');
  return {
    channelId: item.id,
    channelName: item.snippet.title,
    channelHandle: item.snippet.customUrl?.replace(/^@/, '') ?? null,
    thumbnail: item.snippet.thumbnails?.high?.url ?? item.snippet.thumbnails?.default?.url ?? null,
    subscriberCount: Number(item.statistics.subscriberCount ?? 0),
    viewCount: Number(item.statistics.viewCount ?? 0),
    videoCount: Number(item.statistics.videoCount ?? 0),
  };
}

/** Oxirgi videolar (token bilan) */
export async function fetchMyVideos(
  token: string,
  channelId: string,
  max = 6,
): Promise<
  Array<{
    id: string;
    title: string;
    description: string;
    thumbnail: string;
    publishedAt: string;
    viewCount: number;
    likeCount: number;
    commentCount: number;
    duration: string;
  }>
> {
  const search = await authedGet<{ items: Array<{ id?: { videoId?: string } }> }>(
    '/search',
    { part: 'id', channelId, order: 'date', type: 'video', maxResults: String(max) },
    token,
  );
  const ids = search.items.map((i) => i.id?.videoId).filter((v): v is string => Boolean(v));
  if (!ids.length) return [];

  const vids = await authedGet<{
    items: Array<{
      id: string;
      snippet: { title: string; description?: string; publishedAt?: string; thumbnails?: { high?: { url?: string }; medium?: { url?: string } } };
      contentDetails?: { duration?: string };
      statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
    }>;
  }>('/videos', { part: 'snippet,contentDetails,statistics', id: ids.join(',') }, token);

  return (vids.items ?? []).map((v) => ({
    id: v.id,
    title: v.snippet.title,
    description: v.snippet.description ?? '',
    thumbnail: v.snippet.thumbnails?.high?.url ?? v.snippet.thumbnails?.medium?.url ?? '',
    publishedAt: v.snippet.publishedAt ?? '',
    viewCount: Number(v.statistics?.viewCount ?? 0),
    likeCount: Number(v.statistics?.likeCount ?? 0),
    commentCount: Number(v.statistics?.commentCount ?? 0),
    duration: v.contentDetails?.duration ?? '',
  }));
}
