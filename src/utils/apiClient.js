// Frontend API Client for GymTrack Backend (supports local/Vercel /api + optional custom Cloud Backend URL)

const BACKEND_URL_KEY = 'gymtrack_backend_url';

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
  if (typeof window === 'undefined') return false;
  if (getConfiguredBackendUrl()) return false;
  const host = window.location.hostname;
  return host.endsWith('github.io') || host === 'appassets.androidplatform.net';
}

function getApiBase() {
  const custom = getConfiguredBackendUrl();
  return custom ? `${custom}/api` : '/api';
}

async function apiRequest(path, options = {}, { fallback = null, logError = false } = {}) {
  if (isStaticOnlyHost()) return fallback;
  try {
    const res = await fetch(`${getApiBase()}${path}`, options);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (logError) console.warn(`API ${path} unavailable, using local storage`, err);
    return fallback;
  }
}

export function checkBackendHealth() {
  return apiRequest('/health');
}

export function fetchBackendData() {
  return apiRequest('/data', {}, { logError: true });
}

export function syncBackendData(payload) {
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

export function apiUpdateWater(delta = 1) {
  return apiRequest('/nutrition/water', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ delta })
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

export function apiSyncAppleWatch(watchData) {
  return apiRequest('/integrations/apple-watch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(watchData)
  });
}

export function apiSyncSpotify(spotifyData) {
  return apiRequest('/integrations/spotify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(spotifyData)
  });
}
