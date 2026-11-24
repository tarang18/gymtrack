import http from 'node:http';
import { loadDatabase, saveDatabase, DEFAULT_DATABASE } from './database.js';
import { parseFoodSentenceWithAI } from '../src/utils/nutritionAiEngine.js';
import { EXERCISE_LIBRARY } from '../src/data/initialData.js';

const PORT = process.env.PORT || 5000;

// In-memory working copy synced with disk
let db = loadDatabase();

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
    // 1. Health check
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJSON(res, 200, { status: 'ok', serverTime: new Date().toISOString() });
    }

    // 2. Fetch all state (for initial load)
    if (pathname === '/api/data' && req.method === 'GET') {
      db = loadDatabase();
      return sendJSON(res, 200, db);
    }

    // 3. Full state synchronization from client
    if (pathname === '/api/sync' && req.method === 'POST') {
      const payload = await parseBody(req);
      db = {
        ...db,
        ...payload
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
        saveDatabase(db);
        return sendJSON(res, 201, newWorkout);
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
