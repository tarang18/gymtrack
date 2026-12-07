// Frontend API Client for GymTrack Backend

const API_BASE = '/api';

export async function fetchBackendData() {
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
  try {
    const res = await fetch(`${API_BASE}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch (err) {
    console.warn('Sync to backend failed', err);
    return null;
  }
}

export async function apiParseFoodWithAI(query) {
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
  try {
    const res = await fetch(`${API_BASE}/nutrition/meal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(meal)
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function apiDeleteMeal(mealId, date) {
  try {
    const res = await fetch(`${API_BASE}/nutrition/meal/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mealId, date })
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function apiUpdateWater(delta = 1) {
  try {
    const res = await fetch(`${API_BASE}/nutrition/water`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta })
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function fetchActivityLogs() {
  try {
    const res = await fetch(`${API_BASE}/activities`);
    if (!res.ok) throw new Error('Failed to fetch activity logs');
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function logActivityToBackend(activity) {
  try {
    const res = await fetch(`${API_BASE}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activity)
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function apiSyncSteps(stepsData) {
  try {
    const res = await fetch(`${API_BASE}/steps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stepsData)
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}
