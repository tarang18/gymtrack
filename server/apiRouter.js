import { parseFoodSentenceWithAI } from '../src/utils/nutritionAiEngine.js';
import { EXERCISE_LIBRARY } from '../src/data/initialData.js';
import { DEFAULT_DATABASE, createFreshProfileSnapshot } from '../src/data/defaultData.js';
import { getTodayIsoDate } from '../src/utils/dailyReportFormatter.js';
import {
  resolveAccountSession,
  upsertDailyArchiveOnDb,
  handleAccountAndReportRoutes
} from './accountRouter.js';
import { handleSpotifyOAuthRoutes } from './spotifyRouter.js';

function appendActivity(db, event) {
  if (!Array.isArray(db.activityLogs)) {
    db.activityLogs = DEFAULT_DATABASE.activityLogs ? [...DEFAULT_DATABASE.activityLogs] : [];
  }
  const activity = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    date: event.date || new Date().toISOString().split('T')[0],
    type: event.type || 'general',
    title: event.title,
    description: event.description,
    icon: event.icon || 'Sparkles',
    badgeColor: event.badgeColor || 'purple',
    metadata: event.metadata || {}
  };
  db.activityLogs = [activity, ...db.activityLogs].slice(0, 250);
  return activity;
}

function parseAppleWatchPayload(body) {
  const metrics = body?.data?.metrics;
  if (Array.isArray(metrics)) {
    const pickSum = (names) => {
      const m = metrics.find((x) => names.includes(String(x.name || '').toLowerCase()));
      if (!m || !Array.isArray(m.data) || m.data.length === 0) return null;
      return Math.round(m.data.reduce((s, pt) => s + (parseFloat(pt.qty ?? pt.sum ?? pt.Avg ?? 0) || 0), 0));
    };
    const pickAvg = (names) => {
      const m = metrics.find((x) => names.includes(String(x.name || '').toLowerCase()));
      if (!m || !Array.isArray(m.data) || m.data.length === 0) return null;
      const sum = m.data.reduce((s, pt) => s + (parseFloat(pt.Avg ?? pt.qty ?? 0) || 0), 0);
      return Math.round(sum / m.data.length);
    };
    return {
      deviceName: body.deviceName || 'Apple Watch (Health Auto Export)',
      source: 'health-auto-export',
      date: body.date || new Date().toISOString().split('T')[0],
      steps: pickSum(['step_count', 'steps']),
      activeCalories: pickSum(['active_energy', 'active_calories', 'activeenergyburned']),
      exerciseMinutes: pickSum(['apple_exercise_time', 'exercise_minutes']),
      avgHeartRate: pickAvg(['heart_rate', 'avg_heart_rate']),
      restingHeartRate: pickAvg(['resting_heart_rate']),
      sleepHours: (() => {
        const mins = pickSum(['sleep_analysis']);
        return mins !== null ? Number((mins / 60).toFixed(1)) : null;
      })()
    };
  }
  return body || {};
}

/**
 * Shared framework-agnostic API router used by both the local/Node HTTP server
 * and Vercel Serverless Functions.
 */
export async function handleApiRoute({
  pathname,
  method,
  headers = {},
  searchParams = new URLSearchParams(),
  getBody,
  loadDb: rawLoadDb,
  saveDb: rawSaveDb,
  loadScope,
  saveScope,
  verifyGoogleCredential,
  fetchFn = fetch
}) {
  const effectiveLoadScope = loadScope || (async (scope = 'default') => (scope === 'default' ? rawLoadDb() : null));
  const effectiveSaveScope = saveScope || (async (data, scope = 'default') => rawSaveDb(data, scope));

  if (pathname.startsWith('/api/auth/') || pathname.startsWith('/api/reports/')) {
    const accountResult = await handleAccountAndReportRoutes({
      pathname,
      method,
      headers,
      searchParams,
      getBody,
      loadScope: effectiveLoadScope,
      saveScope: effectiveSaveScope,
      appendActivity,
      verifyGoogleCredential,
      fetchFn
    });
    if (accountResult) return accountResult;
  }

  if (pathname.startsWith('/api/integrations/spotify/')) {
    const spotifyOAuthResult = await handleSpotifyOAuthRoutes({
      pathname,
      method,
      headers,
      searchParams,
      getBody,
      loadScope: effectiveLoadScope,
      saveScope: effectiveSaveScope,
      resolveAccountSession,
      appendActivity,
      fetchFn
    });
    if (spotifyOAuthResult) return spotifyOAuthResult;
  }

  // 1. Health check & Live Timing (public — avoid touching user storage on unauthenticated/health polls)
  if (pathname === '/api/health' && method === 'GET') {
    const now = new Date();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return {
      status: 200,
      body: {
        status: 'ok',
        serverTime: now.toISOString(),
        dayOfWeek: days[now.getDay()],
        date: now.toISOString().split('T')[0]
      }
    };
  }

  if (pathname === '/api/time' && method === 'GET') {
    const now = new Date();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return {
      status: 200,
      body: {
        iso: now.toISOString(),
        date: now.toISOString().split('T')[0],
        dayOfWeek: days[now.getDay()],
        timeString: now.toLocaleTimeString(),
        timestamp: now.getTime()
      }
    };
  }

  if (pathname === '/api/ai/parse-food' && method === 'POST') {
    const body = await getBody();
    const query = body.query || '';
    const items = parseFoodSentenceWithAI(query);
    return {
      status: 200,
      body: {
        query,
        count: items.length,
        items
      }
    };
  }

  if (pathname === '/api/exercises' && method === 'GET') {
    return { status: 200, body: EXERCISE_LIBRARY };
  }

  if (pathname === '/api/integrations/spotify/oembed' && method === 'GET') {
    const rawUrl = (searchParams.get('url') || '').trim();
    if (!rawUrl.startsWith('https://open.spotify.com/')) {
      return { status: 400, body: { error: 'URL must start with https://open.spotify.com/' } };
    }
    try {
      let oembedRes = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(rawUrl)}`);
      if (!oembedRes.ok && oembedRes.status >= 500) {
        await new Promise((r) => setTimeout(r, 180));
        oembedRes = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(rawUrl)}`);
      }
      if (!oembedRes.ok) {
        return {
          status: oembedRes.status >= 500 ? 503 : oembedRes.status,
          body: {
            error:
              oembedRes.status >= 500
                ? 'Spotify link preview is temporarily busy. Please try again.'
                : 'Track metadata not found on Spotify.'
          }
        };
      }
      const meta = await oembedRes.json();
      return {
        status: 200,
        body: {
          title: meta.title || 'Spotify Track',
          thumbnailUrl: meta.thumbnail_url || '',
          providerName: meta.provider_name || 'Spotify',
          spotifyUrl: rawUrl
        }
      };
    } catch {
      return { status: 503, body: { error: 'Spotify link preview is temporarily unreachable.' } };
    }
  }

  const resolvedSession = await resolveAccountSession({
    headers,
    searchParams,
    loadScope: effectiveLoadScope
  });
  if (resolvedSession.errorStatus) {
    return { status: resolvedSession.errorStatus, body: resolvedSession.errorBody };
  }

  const loadDb = () => rawLoadDb(resolvedSession.scopeKey);
  const saveDb = (nextDb) => rawSaveDb(nextDb, resolvedSession.scopeKey);
  const scopedLoadDb = loadDb;
  const scopedSaveDb = saveDb;

  if (!resolvedSession.authenticated) {
    return {
      status: 401,
      body: { error: 'Authentication required. Sign in with your connected Gmail to access your profile.' }
    };
  }

  // 2. Fetch all state (strictly scoped to signed-in Gmail account)
  if (pathname === '/api/data' && method === 'GET') {
    const db = await scopedLoadDb();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const todayKey = days[new Date().getDay()];
    if (Array.isArray(db.weeklySplit)) {
      db.weeklySplit = db.weeklySplit.map(s => ({
        ...s,
        isToday: s.day === todayKey,
        status: s.day === todayKey ? (s.status === 'completed' ? 'completed' : 'active') : s.focus === 'Rest' ? 'rest' : 'upcoming'
      }));
    }
    return { status: 200, body: db };
  }

  // 3. Full state synchronization from client (isolated strictly per signed-in Gmail account)
  if (pathname === '/api/sync' && method === 'POST') {
    const payload = await getBody();
    const currentDb = await scopedLoadDb();
    const mergedArchives = {
      ...(currentDb.dailyArchives && typeof currentDb.dailyArchives === 'object' ? currentDb.dailyArchives : {}),
      ...(payload.dailyArchives && typeof payload.dailyArchives === 'object' ? payload.dailyArchives : {})
    };
    const safePayload = { ...payload };
    delete safePayload.ownerAccountId;
    delete safePayload.ownerGmail;
    // Never let an older client snapshot wipe an active server-oauth Spotify connection
    if (
      currentDb?.spotifyState?.mode === 'server-oauth' &&
      currentDb?.spotifyState?.connected &&
      safePayload.spotifyState?.mode !== 'server-oauth'
    ) {
      const preservedTrack = currentDb.spotifyState.currentTrack;
      safePayload.spotifyState = {
        ...currentDb.spotifyState,
        ...(safePayload.spotifyState?.currentTrack && !preservedTrack?.isPlaying
          ? { currentTrack: safePayload.spotifyState.currentTrack }
          : {})
      };
    }

    const db = {
      ...currentDb,
      ...safePayload,
      ownerAccountId: resolvedSession.account.id,
      ownerGmail: resolvedSession.account.gmail,
      dailyArchives: mergedArchives,
      activityLogs: payload.activityLogs || currentDb.activityLogs || []
    };
    if (resolvedSession.account?.autoDailySave !== false) {
      upsertDailyArchiveOnDb(db, getTodayIsoDate(), resolvedSession.account || {});
    }
    await scopedSaveDb(db);
    return {
      status: 200,
      body: {
        success: true,
        message: 'Database saved',
        dailyArchivesCount: Object.keys(db.dailyArchives || {}).length
      }
    };
  }

  // 4. Profile endpoint
  if (pathname === '/api/profile') {
    const db = await loadDb();
    if (method === 'GET') {
      return { status: 200, body: db.userProfile };
    }
    if (method === 'POST' || method === 'PUT') {
      const body = await getBody();
      db.userProfile = { ...db.userProfile, ...body };
      await saveDb(db);
      return { status: 200, body: db.userProfile };
    }
  }

  // 5. Weight endpoint
  if (pathname === '/api/weight') {
    const db = await loadDb();
    if (method === 'GET') {
      return { status: 200, body: db.weightLogs };
    }
    if (method === 'POST') {
      const body = await getBody();
      const newLog = {
        id: `w_${Date.now()}`,
        date: body.date || new Date().toISOString().split('T')[0],
        weightKg: parseFloat(body.weightKg),
        muscleMassKg: body.muscleMassKg ? parseFloat(body.muscleMassKg) : undefined,
        bodyFatPercent: body.bodyFatPercent ? parseFloat(body.bodyFatPercent) : undefined,
        notes: body.notes || ''
      };
      db.weightLogs = [...(db.weightLogs || []).filter(w => w.date !== newLog.date), newLog];
      db.userProfile.currentWeightKg = newLog.weightKg;
      if (newLog.muscleMassKg) db.userProfile.muscleMassKg = newLog.muscleMassKg;
      if (newLog.bodyFatPercent) db.userProfile.bodyFatPercent = newLog.bodyFatPercent;

      appendActivity(db, {
        type: 'weight',
        title: 'Recorded Daily Weight',
        description: `${newLog.weightKg} kg${newLog.bodyFatPercent ? ` • ${newLog.bodyFatPercent}% Body Fat` : ''}`,
        icon: 'Scale',
        badgeColor: 'emerald',
        date: newLog.date
      });

      await saveDb(db);
      return { status: 201, body: newLog };
    }
  }

  // 6. Nutrition & Daily Food Logs
  if (pathname === '/api/nutrition' && method === 'GET') {
    const db = await loadDb();
    return {
      status: 200,
      body: {
        today: db.nutritionToday,
        logs: db.nutritionLogs || DEFAULT_DATABASE.nutritionLogs
      }
    };
  }

  if (pathname === '/api/nutrition/meal' && method === 'POST') {
    const db = await loadDb();
    const body = await getBody();
    const targetDate = body.date || new Date().toISOString().split('T')[0];
    const newMeal = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: body.name,
      category: body.category || 'Lunch',
      calories: parseInt(body.calories, 10),
      protein: parseFloat(body.protein || 0),
      carbs: parseFloat(body.carbs || 0),
      fat: parseFloat(body.fat || 0)
    };

    if (!Array.isArray(db.nutritionLogs)) {
      db.nutritionLogs = DEFAULT_DATABASE.nutritionLogs ? [...DEFAULT_DATABASE.nutritionLogs] : [];
    }

    let dayLog = db.nutritionLogs.find(l => l.date === targetDate);
    if (!dayLog) {
      dayLog = { date: targetDate, waterGlasses: 0, meals: [] };
      db.nutritionLogs.push(dayLog);
    }
    dayLog.meals.push(newMeal);

    const today = new Date().toISOString().split('T')[0];
    if (targetDate === today || !db.nutritionToday || !db.nutritionToday.date || targetDate >= db.nutritionToday.date) {
      db.nutritionToday = {
        date: targetDate,
        waterGlasses: dayLog.waterGlasses || 0,
        meals: dayLog.meals
      };
    }

    appendActivity(db, {
      type: 'nutrition',
      title: `Logged ${newMeal.category || 'Meal'}`,
      description: `${newMeal.name} • ${newMeal.calories} kcal (${newMeal.protein}g P)`,
      icon: 'Utensils',
      badgeColor: 'purple',
      date: targetDate
    });

    await saveDb(db);
    return { status: 201, body: { meal: newMeal, dayLog } };
  }

  if (pathname === '/api/nutrition/meal/delete' && method === 'POST') {
    const db = await loadDb();
    const { mealId, date } = await getBody();
    const targetDate = date || new Date().toISOString().split('T')[0];
    if (Array.isArray(db.nutritionLogs)) {
      const dayLog = db.nutritionLogs.find(l => l.date === targetDate);
      if (dayLog) {
        dayLog.meals = dayLog.meals.filter(m => m.id !== mealId);
      }
    }
    if (db.nutritionToday && db.nutritionToday.date === targetDate) {
      db.nutritionToday.meals = db.nutritionToday.meals.filter(m => m.id !== mealId);
    }
    await saveDb(db);
    return { status: 200, body: { success: true } };
  }

  if (pathname === '/api/nutrition/water' && method === 'POST') {
    const db = await loadDb();
    const body = await getBody();
    const delta = body.delta || 1;
    const explicitWater = typeof body.waterGlasses === 'number' && Number.isFinite(body.waterGlasses)
      ? Math.max(0, Math.round(body.waterGlasses))
      : null;
    const targetDate = body.date || new Date().toISOString().split('T')[0];

    if (!Array.isArray(db.nutritionLogs)) {
      db.nutritionLogs = DEFAULT_DATABASE.nutritionLogs ? [...DEFAULT_DATABASE.nutritionLogs] : [];
    }

    let dayLog = db.nutritionLogs.find(l => l.date === targetDate);
    if (!dayLog) {
      dayLog = { date: targetDate, waterGlasses: 0, meals: [] };
      db.nutritionLogs.push(dayLog);
    }
    dayLog.waterGlasses = explicitWater !== null ? explicitWater : Math.max(0, (dayLog.waterGlasses || 0) + delta);

    const today = new Date().toISOString().split('T')[0];
    if (targetDate === today || !db.nutritionToday || !db.nutritionToday.date || targetDate >= db.nutritionToday.date) {
      db.nutritionToday = {
        date: targetDate,
        waterGlasses: dayLog.waterGlasses,
        meals: db.nutritionToday?.date === targetDate ? (db.nutritionToday.meals || dayLog.meals || []) : (dayLog.meals || [])
      };
    }

    appendActivity(db, {
      type: 'water',
      title: delta > 0 ? 'Logged Water' : 'Adjusted Water',
      description: `${delta > 0 ? '+' : ''}${delta * 250} ml (${dayLog.waterGlasses * 250} ml total)`,
      icon: 'Droplets',
      badgeColor: 'cyan',
      date: targetDate
    });

    await saveDb(db);
    return { status: 200, body: { waterGlasses: dayLog.waterGlasses, date: targetDate } };
  }

  // 8. Weekly Split
  if (pathname === '/api/weekly-split') {
    const db = await loadDb();
    if (method === 'GET') {
      return { status: 200, body: db.weeklySplit };
    }
    if (method === 'POST' || method === 'PUT') {
      const body = await getBody();
      db.weeklySplit = body.weeklySplit || body;

      appendActivity(db, {
        type: 'split',
        title: 'Updated Weekly Split',
        description: 'Custom training routine schedule updated',
        icon: 'Calendar',
        badgeColor: 'purple'
      });

      await saveDb(db);
      return { status: 200, body: db.weeklySplit };
    }
  }

  // 9. Workouts
  if (pathname === '/api/workouts') {
    const db = await loadDb();
    if (method === 'GET') {
      return { status: 200, body: db.workoutLogs };
    }
    if (method === 'POST') {
      const body = await getBody();
      const newWorkout = {
        id: `wo_${Date.now()}`,
        date: body.date || new Date().toISOString().split('T')[0],
        routineName: body.routineName || 'Custom Workout',
        durationMinutes: body.durationMinutes || 45,
        totalVolumeKg: body.totalVolumeKg || 0,
        exercises: body.exercises || []
      };
      db.workoutLogs = [newWorkout, ...(db.workoutLogs || [])];
      db.userProfile.streak = (db.userProfile.streak || 0) + 1;

      appendActivity(db, {
        type: 'workout',
        title: `Finished ${newWorkout.routineName}`,
        description: `${newWorkout.durationMinutes} mins • ${newWorkout.totalVolumeKg.toLocaleString()} kg volume • ${newWorkout.exercises.length} exercises completed`,
        icon: 'Dumbbell',
        badgeColor: 'purple',
        date: newWorkout.date
      });

      await saveDb(db);
      return { status: 201, body: newWorkout };
    }
  }

  // 9.5 Steps & Daily Activity Tracker
  if (pathname === '/api/steps') {
    const db = await loadDb();
    if (method === 'GET') {
      const today = new Date().toISOString().split('T')[0];
      const todaySteps = db.todaySteps || {
        date: today,
        steps: 8420,
        goal: 10000,
        distanceKm: 6.3,
        caloriesBurned: 337,
        activeMinutes: 74
      };
      return {
        status: 200,
        body: {
          today: todaySteps,
          logs: db.stepLogs || DEFAULT_DATABASE.stepLogs || []
        }
      };
    }
    if (method === 'POST') {
      const body = await getBody();
      const today = body.date || new Date().toISOString().split('T')[0];
      const steps = parseInt(body.steps, 10) || 0;
      const goal = parseInt(body.goal, 10) || 10000;
      const heightM = (db.userProfile?.heightCm || 175) / 100;
      const strideM = heightM * 0.415;
      const distanceKm = parseFloat(((steps * strideM) / 1000).toFixed(2));
      const caloriesBurned = Math.round(steps * 0.04);
      const activeMinutes = Math.round(steps / 110);

      const updated = {
        date: today,
        steps,
        goal,
        distanceKm,
        caloriesBurned,
        activeMinutes,
        source: body.source || 'pedometer'
      };

      db.todaySteps = updated;
      if (!Array.isArray(db.stepLogs)) db.stepLogs = [];
      db.stepLogs = [
        ...db.stepLogs.filter(l => l.date !== today),
        updated
      ];

      appendActivity(db, {
        type: 'steps',
        title: 'Daily Steps Synchronized',
        description: `${steps.toLocaleString()} steps • ${distanceKm} km • ${caloriesBurned} kcal burned`,
        icon: 'Footprints',
        badgeColor: 'emerald',
        date: today
      });

      await saveDb(db);
      return { status: 200, body: { success: true, steps: updated } };
    }
  }

  // 10. Live Activity Audit Log Stream
  if (pathname === '/api/activities') {
    const db = await loadDb();
    if (method === 'GET') {
      return { status: 200, body: db.activityLogs || DEFAULT_DATABASE.activityLogs || [] };
    }
    if (method === 'POST') {
      const body = await getBody();
      const act = appendActivity(db, body);
      await saveDb(db);
      return { status: 201, body: act };
    }
  }

  // 11.5 Apple Watch Health Extraction & Real Wi-Fi Shortcuts / Health Auto Export Webhook
  if (pathname === '/api/integrations/apple-watch') {
    const db = await loadDb();

    if (method === 'DELETE') {
      const cleared = {
        connected: false,
        deviceName: 'Apple Watch',
        date: null,
        steps: null,
        activeCalories: null,
        avgHeartRate: null,
        restingHeartRate: null,
        exerciseMinutes: null,
        sleepHours: null,
        recentDays: [],
        syncedAt: null,
        source: 'unconnected'
      };
      db.appleWatchData = cleared;
      await saveDb(db);
      return { status: 200, body: { success: true, appleWatchData: cleared } };
    }

    const syncFromParams =
      method === 'GET' &&
      (searchParams.has('sync') || searchParams.has('steps') || searchParams.has('watchSteps') || searchParams.has('avgHeartRate'));

    if (method === 'GET' && !syncFromParams) {
      return { status: 200, body: db.appleWatchData || DEFAULT_DATABASE.appleWatchData };
    }

    if (method === 'POST' || syncFromParams) {
      const rawBody = syncFromParams
        ? {
            deviceName: searchParams.get('deviceName') || 'Apple Watch (Wi-Fi Shortcut)',
            source: 'wifi-shortcut-url',
            date: searchParams.get('date') || undefined,
            steps: searchParams.has('steps') || searchParams.has('watchSteps')
              ? parseInt(searchParams.get('steps') || searchParams.get('watchSteps'), 10)
              : undefined,
            activeCalories: searchParams.has('activeCalories')
              ? parseInt(searchParams.get('activeCalories'), 10)
              : undefined,
            avgHeartRate: searchParams.has('avgHeartRate')
              ? parseInt(searchParams.get('avgHeartRate'), 10)
              : undefined,
            restingHeartRate: searchParams.has('restingHeartRate')
              ? parseInt(searchParams.get('restingHeartRate'), 10)
              : undefined,
            exerciseMinutes: searchParams.has('exerciseMinutes')
              ? parseInt(searchParams.get('exerciseMinutes'), 10)
              : undefined,
            sleepHours: searchParams.has('sleepHours')
              ? parseFloat(searchParams.get('sleepHours'))
              : undefined
          }
        : parseAppleWatchPayload(await getBody());

      const today = rawBody.date || new Date().toISOString().split('T')[0];
      const nextWatch = {
        ...(db.appleWatchData || DEFAULT_DATABASE.appleWatchData),
        ...Object.fromEntries(Object.entries(rawBody).filter(([, v]) => v !== undefined && v !== null && !Number.isNaN(v))),
        connected: true,
        date: today,
        syncedAt: new Date().toISOString()
      };
      db.appleWatchData = nextWatch;

      if (typeof nextWatch.steps === 'number' && nextWatch.steps >= 0) {
        const heightM = (db.userProfile?.heightCm || 175) / 100;
        const strideM = heightM * 0.415;
        const updatedSteps = {
          date: today,
          steps: parseInt(nextWatch.steps, 10),
          goal: db.todaySteps?.goal || 10000,
          distanceKm: parseFloat(((nextWatch.steps * strideM) / 1000).toFixed(2)),
          caloriesBurned: nextWatch.activeCalories || Math.round(nextWatch.steps * 0.04),
          activeMinutes: nextWatch.exerciseMinutes || Math.round(nextWatch.steps / 110),
          source: nextWatch.source || 'apple-watch'
        };
        db.todaySteps = updatedSteps;
        if (!Array.isArray(db.stepLogs)) db.stepLogs = [];
        db.stepLogs = [...db.stepLogs.filter(l => l.date !== today), updatedSteps];
      }

      appendActivity(db, {
        type: 'watch',
        title: `Apple Watch Synced (${nextWatch.source || 'Wi-Fi'})`,
        description: `${(nextWatch.steps ?? 0).toLocaleString()} steps • ${nextWatch.activeCalories ?? '--'} kcal • ${nextWatch.avgHeartRate ?? '--'} bpm`,
        icon: 'Sparkles',
        badgeColor: 'cyan',
        date: today
      });

      await saveDb(db);
      return { status: 200, body: { success: true, appleWatchData: nextWatch } };
    }
  }

  // 11.6 Spotify Playback & State Sync
  if (pathname === '/api/integrations/spotify') {
    const db = await loadDb();
    if (method === 'GET') {
      return { status: 200, body: db.spotifyState || DEFAULT_DATABASE.spotifyState };
    }
    if (method === 'POST') {
      const body = await getBody();
      const { accessToken: _a, refreshToken: _r, ...safeBody } = body || {};
      const nextSpotify = {
        ...(db.spotifyState || DEFAULT_DATABASE.spotifyState),
        ...safeBody,
        lastSyncedAt: new Date().toISOString()
      };
      db.spotifyState = nextSpotify;
      await saveDb(db);
      return { status: 200, body: { success: true, spotifyState: nextSpotify } };
    }
  }

  // 12. Reset signed-in user's own profile cleanly
  if (pathname === '/api/reset' && method === 'POST') {
    const freshSnap = createFreshProfileSnapshot({ name: resolvedSession.account?.name || 'Athlete' });
    const profileId = `profile_${resolvedSession.account.id}`;
    const freshDb = {
      ...freshSnap,
      ownerAccountId: resolvedSession.account.id,
      ownerGmail: resolvedSession.account.gmail,
      activeProfileId: profileId,
      profiles: [
        {
          id: profileId,
          name: freshSnap.userProfile.name,
          gmail: resolvedSession.account.gmail,
          avatarColor: '#ccff00',
          goal: 'maintain',
          createdAt: new Date().toISOString(),
          data: freshSnap
        }
      ],
      dailyArchives: {}
    };
    await saveDb(freshDb);
    return { status: 200, body: { success: true, message: 'Your Gmail profile was reset cleanly.' } };
  }

  return { status: 404, body: { error: 'Endpoint not found' } };
}
