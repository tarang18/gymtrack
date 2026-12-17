// Frontend API Client for GymTrack Backend (supports local/Vercel /api + optional custom Cloud Backend URL)

const BACKEND_URL_KEY = 'gymtrack_backend_url';
const ACCOUNT_SESSION_KEY = 'gymtrack_account_session';
export const DEFAULT_CLOUD_BACKEND_URL = 'https://gymtrack-tribe.vercel.app';

export function getStoredAccountSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACCOUNT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.account?.id && parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function setStoredAccountSession(session) {
  if (typeof window === 'undefined') return;
  if (!session?.account?.id || !session?.token) {
    localStorage.removeItem(ACCOUNT_SESSION_KEY);
    return;
  }
  localStorage.setItem(ACCOUNT_SESSION_KEY, JSON.stringify(session));
}

export function clearStoredAccountSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCOUNT_SESSION_KEY);
}

const USER_DATA_STORAGE_KEYS = [
  'gymtrack_profile',
  'gymtrack_weekly_split',
  'gymtrack_nutrition',
  'gymtrack_nutrition_logs',
  'gymtrack_ai_suggestion',
  'gymtrack_weight_logs',
  'gymtrack_workout_logs',
  'gymtrack_prs',
  'gymtrack_activity_logs',
  'gymtrack_measurements',
  'gymtrack_photos',
  'gymtrack_today_steps',
  'gymtrack_step_logs',
  'gymtrack_custom_routines',
  'gymtrack_spotify_state',
  'gymtrack_apple_watch',
  'gymtrack_profiles',
  'gymtrack_active_profile_id',
  'gymtrack_daily_archives',
  'gymtrack_active_workout'
];

export function clearAllUserDataStorage({ clearSession = true } = {}) {
  if (typeof window === 'undefined') return;
  if (clearSession) localStorage.removeItem(ACCOUNT_SESSION_KEY);
  for (const key of USER_DATA_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
}

export function getConfiguredBackendUrl() {
  if (typeof window === 'undefined') return '';
  return (localStorage.getItem(BACKEND_URL_KEY) || '').trim().replace(/\/+$/, '');
}

export function setConfiguredBackendUrl(url) {
  if (typeof window === 'undefined') return;
  const cleaned = (url || '').trim().replace(/\/+$/, '');
  if (cleaned) {
    localStorage.setItem(BACKEND_URL_KEY, cleaned);
  } else {
    localStorage.removeItem(BACKEND_URL_KEY);
  }
}

export function isStaticOnlyHost() {
  return false;
}

export function getEffectiveBackendOrigin() {
  const custom = getConfiguredBackendUrl();
  if (custom) return custom;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('github.io') || host === 'appassets.androidplatform.net') {
      return DEFAULT_CLOUD_BACKEND_URL;
    }
    return window.location.origin;
  }
  return DEFAULT_CLOUD_BACKEND_URL;
}

function getApiBase() {
  const custom = getConfiguredBackendUrl();
  if (custom) return `${custom}/api`;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('github.io') || host === 'appassets.androidplatform.net') {
      return `${DEFAULT_CLOUD_BACKEND_URL}/api`;
    }
  }
  return '/api';
}

function buildAuthHeaders(extraHeaders = {}) {
  const session = getStoredAccountSession();
  const baseHeaders = { ...extraHeaders };
  if (session?.account?.id && session?.token) {
    baseHeaders['X-Tribe-Account'] = session.account.id;
    baseHeaders['X-Tribe-Token'] = session.token;
  }
  return baseHeaders;
}

async function apiRequestDetailed(path, options = {}) {
  if (isStaticOnlyHost()) return { ok: false, status: 0, error: 'Static host' };
  const timeoutMs = Number(options.timeoutMs || 12000);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller && !options.signal ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      ...options,
      signal: options.signal || controller?.signal,
      headers: buildAuthHeaders(options.headers || {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data,
        error: data?.error || `HTTP ${res.status}`
      };
    }
    return { ok: true, status: res.status, data, error: '' };
  } catch (err) {
    const msg = err?.name === 'AbortError' ? 'Request timed out. Please try again.' : (err?.message || 'Network unavailable');
    return { ok: false, status: 0, data: null, error: msg };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function apiRequest(path, options = {}, { fallback = null, logError = false } = {}) {
  const res = await apiRequestDetailed(path, options);
  if (!res.ok) {
    if (logError) console.warn(`API ${path} unavailable (${res.error}), using local storage`);
    return fallback;
  }
  return res.data;
}

export function checkBackendHealth() {
  return apiRequest('/health');
}

export async function fetchBackendData({ cacheBust = true } = {}) {
  if (!getStoredAccountSession()) return null;
  const path = cacheBust ? `/data?_t=${Date.now()}` : '/data';
  const res = await apiRequestDetailed(path, { cache: 'no-store' });
  if (res.status === 401) {
    return { __unauthorized: true };
  }
  return res.ok ? res.data : null;
}

export function syncBackendData(payload) {
  if (!getStoredAccountSession()) return Promise.resolve(null);
  return apiRequest('/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export function apiParseFoodWithAI(query) {
  return apiRequest('/ai/parse-food', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  });
}

export function apiLogMeal(meal) {
  return apiRequest('/nutrition/meal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(meal)
  });
}

export function apiDeleteMeal(mealId, date) {
  return apiRequest('/nutrition/meal/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mealId, date })
  });
}

export function apiUpdateWater(delta = 1, date = null, waterGlasses = null) {
  return apiRequest('/nutrition/water', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      delta,
      ...(date ? { date } : {}),
      ...(typeof waterGlasses === 'number' ? { waterGlasses } : {})
    })
  });
}

export function apiLogWorkout(workout) {
  return apiRequest('/workouts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(workout)
  });
}

export function apiLogWeight(weightEntry) {
  return apiRequest('/weight', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(weightEntry)
  });
}

export function fetchActivityLogs() {
  return apiRequest('/activities');
}

export function logActivityToBackend(activity) {
  return apiRequest('/activities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(activity)
  });
}

export function apiSyncSteps(stepsData) {
  return apiRequest('/steps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(stepsData)
  });
}

export function apiFetchAppleWatch() {
  return apiRequest(`/integrations/apple-watch?_t=${Date.now()}`, { cache: 'no-store' });
}

export function apiSyncAppleWatch(watchData) {
  return apiRequest('/integrations/apple-watch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(watchData)
  });
}

export function apiClearAppleWatch() {
  return apiRequest('/integrations/apple-watch', { method: 'DELETE' });
}

export function apiSyncSpotify(spotifyData) {
  return apiRequest('/integrations/spotify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(spotifyData)
  });
}

export function apiFetchSpotifyOembed(trackUrl) {
  return apiRequest(`/integrations/spotify/oembed?url=${encodeURIComponent(trackUrl)}`);
}

export function apiResetDatabase() {
  return apiRequest('/reset', { method: 'POST' });
}

export function apiAccountLogin(payload) {
  return apiRequestDetailed('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

let authConfigCache = null;
let authConfigCacheTs = 0;
let authConfigInFlight = null;

export function apiGetAuthConfig({ force = false } = {}) {
  const now = Date.now();
  if (!force && authConfigCache && now - authConfigCacheTs < 60000) {
    return Promise.resolve(authConfigCache);
  }
  if (!force && authConfigInFlight) {
    return authConfigInFlight;
  }
  authConfigInFlight = apiRequestDetailed(`/auth/config?_t=${now}`, { cache: 'no-store' })
    .then((res) => {
      if (res?.ok && res.data) {
        authConfigCache = res;
        authConfigCacheTs = Date.now();
      }
      return res;
    })
    .finally(() => {
      authConfigInFlight = null;
    });
  return authConfigInFlight;
}

export function apiGoogleLogin(payload) {
  return apiRequestDetailed('/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export function apiExchangeGoogleTicket(ticket) {
  return apiRequestDetailed('/auth/google/exchange', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket })
  });
}

export function apiPollGoogleHandoff(handoff) {
  return apiRequestDetailed(`/auth/google/poll?handoff=${encodeURIComponent(handoff)}&_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    timeoutMs: 8000
  });
}

export function getGoogleOAuthStartUrl({ platform = 'web', returnTo, handoff } = {}) {
  const target = returnTo || (platform === 'android' ? 'tribe://auth' : window.location.origin + window.location.pathname);
  const qs = new URLSearchParams({ platform, returnTo: target });
  if (handoff) qs.set('handoff', handoff);
  return `${getApiBase()}/auth/google/start?${qs.toString()}`;
}

export function getSpotifyOAuthStartUrl({ platform = 'web', returnTo, handoff, switchAccount = false } = {}) {
  const session = getStoredAccountSession();
  const target = returnTo || (platform === 'android' ? 'tribe://auth' : window.location.origin + window.location.pathname);
  const qs = new URLSearchParams({
    platform,
    returnTo: target
  });
  if (handoff) {
    qs.set('handoff', handoff);
  }
  if (switchAccount) {
    qs.set('switchAccount', '1');
  }
  if (session?.account?.id && session?.token) {
    qs.set('accountId', session.account.id);
    qs.set('token', session.token);
  }
  return `${getApiBase()}/integrations/spotify/auth/start?${qs.toString()}`;
}

export function apiPollSpotifyHandoff(handoff) {
  return apiRequestDetailed(`/integrations/spotify/auth/poll?handoff=${encodeURIComponent(handoff)}&_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    timeoutMs: 8000
  });
}

export function apiFetchSpotifyDevices() {
  return apiRequestDetailed(`/integrations/spotify/devices?_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store'
  });
}

export function apiFetchSpotifyLive() {
  return apiRequestDetailed(`/integrations/spotify/live?_t=${Date.now()}`, { cache: 'no-store' });
}

export function apiControlSpotifyPlayback(payload) {
  return apiRequestDetailed('/integrations/spotify/control', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export function apiDisconnectSpotify() {
  return apiRequestDetailed('/integrations/spotify/disconnect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
}

export function apiGetAccountSession() {
  return apiRequestDetailed(`/auth/session?_t=${Date.now()}`, { cache: 'no-store' });
}

export function apiUpdateAccountContact(payload) {
  return apiRequestDetailed('/auth/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export function apiSaveDailyReport(payload) {
  return apiRequestDetailed('/reports/daily-save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export function apiListDailyReports() {
  return apiRequestDetailed(`/reports/daily-list?_t=${Date.now()}`, { cache: 'no-store' });
}

export function apiSendDailyReport(payload) {
  return apiRequestDetailed('/reports/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}
