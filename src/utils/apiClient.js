// Frontend API Client for GymTrack Backend

const API_BASE = '/api';

// Static hosts (GitHub Pages, offline Android WebView) have no /api server and rely on client storage + local AI engine
function isStaticOnlyHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.endsWith('github.io') || host === 'appassets.androidplatform.net';
}

export async function fetchBackendData() {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/data`);
    if (!res.ok) throw new Error('Backend returned non-200');
    return await res.json();
  } catch (err) {
    console.warn('Backend unavailable, falling back to local database/storage', err);
    return null;
  }
}

export async function syncBackendData(payload) {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn('Sync to backend failed', err);
    return null;
  }
}

export async function apiParseFoodWithAI(query) {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/ai/parse-food`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
    if (!res.ok) throw new Error('API parse failed');
    return await res.json();
  } catch (err) {
    console.warn('Backend parse failed, using client fallback', err);
    return null;
  }
}

export async function apiLogMeal(meal) {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/nutrition/meal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(meal)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function apiDeleteMeal(mealId, date) {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/nutrition/meal/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mealId, date })
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function apiUpdateWater(delta = 1) {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/nutrition/water`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta })
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function fetchActivityLogs() {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/activities`);
    if (!res.ok) throw new Error('Failed to fetch activity logs');
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function logActivityToBackend(activity) {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activity)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function apiSyncSteps(stepsData) {
  if (isStaticOnlyHost()) return null;
  try {
    const res = await fetch(`${API_BASE}/steps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stepsData)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}
