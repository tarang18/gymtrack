import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDatabase, saveDatabase, DEFAULT_DATABASE } from './database.js';
import { parseFoodSentenceWithAI } from '../src/utils/nutritionAiEngine.js';
import { EXERCISE_LIBRARY } from '../src/data/initialData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = process.env.PORT || 5000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function serveStaticFrontend(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    return false;
  }
  const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA fallback to index.html for client-side routes
    filePath = path.join(DIST_DIR, 'index.html');
    if (!fs.existsSync(filePath)) return false;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  fs.createReadStream(filePath).pipe(res);
  return true;
}

// In-memory working copy synced with disk
let db = loadDatabase();

// Audit log helper: Records every user event with timestamps into persistent activity history
function logActivity(event) {
  if (!Array.isArray(db.activityLogs)) {
    db.activityLogs = DEFAULT_DATABASE.activityLogs ? [...DEFAULT_DATABASE.activityLogs] : [];
  }
  const activity = {
    id: `act_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    timestamp: new Date().toISOString(),
    date: event.date || new Date().toISOString().split('T')[0],
    type: event.type || 'general',
    title: event.title,
    description: event.description,
    icon: event.icon || 'Sparkles',
    badgeColor: event.badgeColor || 'purple',
    metadata: event.metadata || {}
  };
  db.activityLogs = [activity, ...db.activityLogs];
  if (db.activityLogs.length > 250) {
    db.activityLogs = db.activityLogs.slice(0, 250);
  }
  return activity;
}

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', err => reject(err));
  });
}

const server = http.createServer(async (req, res) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  try {
    // 1. Health check & Live Timing
    if (pathname === '/api/health' && req.method === 'GET') {
      const now = new Date();
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return sendJSON(res, 200, { 
        status: 'ok', 
        serverTime: now.toISOString(),
        dayOfWeek: days[now.getDay()],
        date: now.toISOString().split('T')[0]
      });
    }

    if (pathname === '/api/time' && req.method === 'GET') {
      const now = new Date();
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return sendJSON(res, 200, {
        iso: now.toISOString(),
        date: now.toISOString().split('T')[0],
        dayOfWeek: days[now.getDay()],
        timeString: now.toLocaleTimeString(),
        timestamp: now.getTime()
      });
    }

    // 2. Fetch all state (for initial load)
    if (pathname === '/api/data' && req.method === 'GET') {
      db = loadDatabase();
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const todayKey = days[new Date().getDay()];
      if (Array.isArray(db.weeklySplit)) {
        db.weeklySplit = db.weeklySplit.map(s => ({
          ...s,
          isToday: s.day === todayKey,
          status: s.day === todayKey ? 'active' : s.focus === 'Rest' ? 'rest' : 'upcoming'
        }));
      }
      return sendJSON(res, 200, db);
    }

    // 3. Full state synchronization from client
    if (pathname === '/api/sync' && req.method === 'POST') {
      const payload = await parseBody(req);
      db = {
        ...db,
        ...payload,
        activityLogs: payload.activityLogs || db.activityLogs || []
      };
      saveDatabase(db);
      return sendJSON(res, 200, { success: true, message: 'Database saved to disk' });
    }

    // 4. Profile endpoint
    if (pathname === '/api/profile') {
      if (req.method === 'GET') {
        return sendJSON(res, 200, db.userProfile);
      }
      if (req.method === 'POST' || req.method === 'PUT') {
        const body = await parseBody(req);
        db.userProfile = { ...db.userProfile, ...body };
        saveDatabase(db);
        return sendJSON(res, 200, db.userProfile);
      }
    }

    // 5. Weight endpoint
    if (pathname === '/api/weight') {
      if (req.method === 'GET') {
        return sendJSON(res, 200, db.weightLogs);
      }
      if (req.method === 'POST') {
        const body = await parseBody(req);
        const newLog = {
          id: `w_${Date.now()}`,
          date: body.date || new Date().toISOString().split('T')[0],
          weightKg: parseFloat(body.weightKg),
          muscleMassKg: body.muscleMassKg ? parseFloat(body.muscleMassKg) : undefined,
          bodyFatPercent: body.bodyFatPercent ? parseFloat(body.bodyFatPercent) : undefined,
          notes: body.notes || ''
        };
        db.weightLogs = [...db.weightLogs.filter(w => w.date !== newLog.date), newLog];
        // update profile current weight
        db.userProfile.currentWeightKg = newLog.weightKg;
        if (newLog.muscleMassKg) db.userProfile.muscleMassKg = newLog.muscleMassKg;
        if (newLog.bodyFatPercent) db.userProfile.bodyFatPercent = newLog.bodyFatPercent;

        logActivity({
          type: 'weight',
          title: 'Recorded Daily Weight',
          description: `${newLog.weightKg} kg${newLog.bodyFatPercent ? ` • ${newLog.bodyFatPercent}% Body Fat` : ''}`,
          icon: 'Scale',
          badgeColor: 'emerald',
          date: newLog.date
        });

        saveDatabase(db);
        return sendJSON(res, 201, newLog);
      }
    }

    // 6. Nutrition & Daily Food Logs
    if (pathname === '/api/nutrition') {
      if (req.method === 'GET') {
        return sendJSON(res, 200, {
          today: db.nutritionToday,
          logs: db.nutritionLogs || DEFAULT_DATABASE.nutritionLogs
        });
      }
    }

    if (pathname === '/api/nutrition/meal' && req.method === 'POST') {
      const body = await parseBody(req);
      const targetDate = body.date || new Date().toISOString().split('T')[0];
      const newMeal = {
        id: `m_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        name: body.name,
        category: body.category || 'Lunch',
        calories: parseInt(body.calories, 10),
        protein: parseFloat(body.protein || 0),
        carbs: parseFloat(body.carbs || 0),
        fat: parseFloat(body.fat || 0)
      };

      // Ensure nutritionLogs exists
      if (!Array.isArray(db.nutritionLogs)) {
        db.nutritionLogs = DEFAULT_DATABASE.nutritionLogs ? [...DEFAULT_DATABASE.nutritionLogs] : [];
      }

      let dayLog = db.nutritionLogs.find(l => l.date === targetDate);
      if (!dayLog) {
        dayLog = { date: targetDate, waterGlasses: 8, meals: [] };
        db.nutritionLogs.push(dayLog);
      }
      dayLog.meals.push(newMeal);

      // If logging for today, also update nutritionToday
      const today = new Date().toISOString().split('T')[0];
      if (targetDate === today) {
        if (!db.nutritionToday) db.nutritionToday = { date: today, waterGlasses: 8, meals: [] };
        db.nutritionToday.meals = dayLog.meals;
      }

      logActivity({
        type: 'nutrition',
        title: `Logged ${newMeal.category || 'Meal'}`,
        description: `${newMeal.name} • ${newMeal.calories} kcal (${newMeal.protein}g P)`,
        icon: 'Utensils',
        badgeColor: 'purple',
        date: targetDate
      });

      saveDatabase(db);
      return sendJSON(res, 201, { meal: newMeal, dayLog });
    }

    if (pathname === '/api/nutrition/meal/delete' && req.method === 'POST') {
      const body = await parseBody(req);
      const { mealId, date } = body;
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
      saveDatabase(db);
      return sendJSON(res, 200, { success: true });
    }

    if (pathname === '/api/nutrition/water' && req.method === 'POST') {
      const body = await parseBody(req);
      const delta = body.delta || 1;
      const targetDate = body.date || new Date().toISOString().split('T')[0];

      if (!Array.isArray(db.nutritionLogs)) {
        db.nutritionLogs = DEFAULT_DATABASE.nutritionLogs ? [...DEFAULT_DATABASE.nutritionLogs] : [];
      }

      let dayLog = db.nutritionLogs.find(l => l.date === targetDate);
      if (!dayLog) {
        dayLog = { date: targetDate, waterGlasses: 8, meals: [] };
        db.nutritionLogs.push(dayLog);
      }
      dayLog.waterGlasses = Math.max(0, (dayLog.waterGlasses || 0) + delta);

      const today = new Date().toISOString().split('T')[0];
      if (targetDate === today) {
        db.nutritionToday.waterGlasses = dayLog.waterGlasses;
      }

      logActivity({
        type: 'water',
        title: delta > 0 ? 'Logged Water' : 'Adjusted Water',
        description: `${delta > 0 ? '+' : ''}${delta * 250} ml (${dayLog.waterGlasses * 250} ml total)`,
        icon: 'Droplets',
        badgeColor: 'cyan',
        date: targetDate
      });

      saveDatabase(db);
      return sendJSON(res, 200, { waterGlasses: dayLog.waterGlasses, date: targetDate });
    }

    // 7. AI Food Natural Language Parser Endpoint
    if (pathname === '/api/ai/parse-food' && req.method === 'POST') {
      const body = await parseBody(req);
      const query = body.query || '';
      const items = parseFoodSentenceWithAI(query);
      return sendJSON(res, 200, {
        query,
        count: items.length,
        items
      });
    }

    // 8. Weekly Split
    if (pathname === '/api/weekly-split') {
      if (req.method === 'GET') {
        return sendJSON(res, 200, db.weeklySplit);
      }
      if (req.method === 'POST' || req.method === 'PUT') {
        const body = await parseBody(req);
        db.weeklySplit = body.weeklySplit || body;

        logActivity({
          type: 'split',
          title: 'Updated Weekly Split',
          description: 'Custom training routine schedule updated',
          icon: 'Calendar',
          badgeColor: 'purple'
        });

        saveDatabase(db);
        return sendJSON(res, 200, db.weeklySplit);
      }
    }

    // 9. Workouts
    if (pathname === '/api/workouts') {
      if (req.method === 'GET') {
        return sendJSON(res, 200, db.workoutLogs);
      }
      if (req.method === 'POST') {
        const body = await parseBody(req);
        const newWorkout = {
          id: `wo_${Date.now()}`,
          date: body.date || new Date().toISOString().split('T')[0],
          routineName: body.routineName || 'Custom Workout',
          durationMinutes: body.durationMinutes || 45,
          totalVolumeKg: body.totalVolumeKg || 0,
          exercises: body.exercises || []
        };
        db.workoutLogs = [newWorkout, ...db.workoutLogs];
        // Increment streak
        db.userProfile.streak = (db.userProfile.streak || 0) + 1;

        logActivity({
          type: 'workout',
          title: `Finished ${newWorkout.routineName}`,
          description: `${newWorkout.durationMinutes} mins • ${newWorkout.totalVolumeKg.toLocaleString()} kg volume • ${newWorkout.exercises.length} exercises completed`,
          icon: 'Dumbbell',
          badgeColor: 'purple',
          date: newWorkout.date
        });

        saveDatabase(db);
        return sendJSON(res, 201, newWorkout);
      }
    }

    // 9.5 Steps & Daily Activity Tracker
    if (pathname === '/api/steps') {
      if (req.method === 'GET') {
        const today = new Date().toISOString().split('T')[0];
        const todaySteps = db.todaySteps || {
          date: today,
          steps: 8420,
          goal: 10000,
          distanceKm: 6.3,
          caloriesBurned: 337,
          activeMinutes: 74
        };
        return sendJSON(res, 200, {
          today: todaySteps,
          logs: db.stepLogs || DEFAULT_DATABASE.stepLogs || []
        });
      }
      if (req.method === 'POST') {
        const body = await parseBody(req);
        const today = body.date || new Date().toISOString().split('T')[0];
        const steps = parseInt(body.steps, 10) || 0;
        const goal = parseInt(body.goal, 10) || 10000;
        const heightM = ((db.userProfile?.heightCm || 175) / 100);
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

        logActivity({
          type: 'steps',
          title: 'Daily Steps Synchronized',
          description: `${steps.toLocaleString()} steps • ${distanceKm} km • ${caloriesBurned} kcal burned`,
          icon: 'Footprints',
          badgeColor: 'emerald',
          date: today
        });

        saveDatabase(db);
        return sendJSON(res, 200, { success: true, steps: updated });
      }
    }

    // 10. Live Activity Audit Log Stream
    if (pathname === '/api/activities') {
      if (req.method === 'GET') {
        return sendJSON(res, 200, db.activityLogs || DEFAULT_DATABASE.activityLogs || []);
      }
      if (req.method === 'POST') {
        const body = await parseBody(req);
        const act = logActivity(body);
        saveDatabase(db);
        return sendJSON(res, 201, act);
      }
    }

    // 10. Exercises with Videos & Form Cues
    if (pathname === '/api/exercises' && req.method === 'GET') {
      return sendJSON(res, 200, EXERCISE_LIBRARY);
    }

    // 11. Reset to default
    if (pathname === '/api/reset' && req.method === 'POST') {
      db = JSON.parse(JSON.stringify(DEFAULT_DATABASE));
      saveDatabase(db);
      return sendJSON(res, 200, { success: true, message: 'Database reset to default' });
    }

    // Serve built frontend (dist/) in production / hosted single-server deployments
    if (!pathname.startsWith('/api') && (req.method === 'GET' || req.method === 'HEAD')) {
      if (serveStaticFrontend(req, res, pathname)) {
        return;
      }
    }

    // 404
    return sendJSON(res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    console.error('Server error on', pathname, err);
    return sendJSON(res, 500, { error: 'Internal Server Error', details: err.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 FitPulse Backend REST API running at http://0.0.0.0:${PORT}`);
});
