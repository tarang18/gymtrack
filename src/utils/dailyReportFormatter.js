// Shared Account Normalization & Precise Daily Fitness Report Formatter
// Used cleanly by both frontend React components and Node/Vercel backend endpoints.

export function normalizeEmail(raw) {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (!cleaned) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : '';
}

export function normalizePhone(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length < 8 || digits.length > 15) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function phoneDigitsOnly(raw) {
  return String(raw || '').replace(/[^\d]/g, '');
}

export function phoneLookupKeys(raw) {
  const digits = phoneDigitsOnly(raw).replace(/^0+/, '');
  if (!digits) return [];
  const keys = [digits];
  if (digits.length > 10) {
    keys.push(digits.slice(-10));
  }
  return Array.from(new Set(keys));
}

export function getTodayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

export function buildPreciseDailyMetrics(snapshot = {}, dateKey = getTodayIsoDate()) {
  const profile = snapshot?.userProfile || {};
  const profileName = (profile.name || 'Athlete').trim();
  const unitSystem = profile.unitSystem === 'imperial' ? 'imperial' : 'metric';
  const weightKg = Number.isFinite(Number(profile.currentWeightKg))
    ? Number(profile.currentWeightKg)
    : null;
  const targetWeightKg = Number.isFinite(Number(profile.targetWeightKg))
    ? Number(profile.targetWeightKg)
    : null;
  const heightCm = Number.isFinite(Number(profile.heightCm))
    ? Number(profile.heightCm)
    : null;
  const bodyFatPercent = Number.isFinite(Number(profile.bodyFatPercent))
    ? Number(profile.bodyFatPercent)
    : null;
  const bmi =
    weightKg && heightCm && heightCm > 0
      ? Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1))
      : null;

  // Nutrition & hydration for requested date
  let dayNutrition = null;
  if (snapshot?.nutritionToday?.date === dateKey) {
    dayNutrition = snapshot.nutritionToday;
  } else if (Array.isArray(snapshot?.nutritionLogs)) {
    dayNutrition = snapshot.nutritionLogs.find((l) => l.date === dateKey) || null;
  }
  const meals = Array.isArray(dayNutrition?.meals) ? dayNutrition.meals : [];
  const calories = Math.round(meals.reduce((s, m) => s + (Number(m.calories) || 0), 0));
  const protein = Math.round(meals.reduce((s, m) => s + (Number(m.protein) || 0), 0));
  const carbs = Math.round(meals.reduce((s, m) => s + (Number(m.carbs) || 0), 0));
  const fat = Math.round(meals.reduce((s, m) => s + (Number(m.fat) || 0), 0));
  const waterGlasses = Number(dayNutrition?.waterGlasses) || 0;
  const waterMl = waterGlasses * 250;

  // Weight log for requested date (falls back to profile current weight if today)
  const dayWeightLog = Array.isArray(snapshot?.weightLogs)
    ? snapshot.weightLogs.find((w) => w.date === dateKey)
    : null;
  const loggedWeightKg = dayWeightLog?.weightKg ?? (dateKey === getTodayIsoDate() ? weightKg : null);

  // Workouts for requested date
  const dayWorkouts = Array.isArray(snapshot?.workoutLogs)
    ? snapshot.workoutLogs.filter((w) => w.date === dateKey)
    : [];
  const workoutMinutes = dayWorkouts.reduce((s, w) => s + (Number(w.durationMinutes) || 0), 0);
  const totalVolumeKg = Math.round(
    dayWorkouts.reduce((s, w) => s + (Number(w.totalVolumeKg) || 0), 0)
  );

  // Steps for requested date
  let dayStepsObj = null;
  if (snapshot?.todaySteps?.date === dateKey) {
    dayStepsObj = snapshot.todaySteps;
  } else if (Array.isArray(snapshot?.stepLogs)) {
    dayStepsObj = snapshot.stepLogs.find((s) => s.date === dateKey) || null;
  }
  const steps = dayStepsObj && Number.isFinite(Number(dayStepsObj.steps)) ? Number(dayStepsObj.steps) : 0;
  const stepGoal = Number(dayStepsObj?.goal || profile.dailyStepGoal || 10000);
  const distanceKm = Number(dayStepsObj?.distanceKm || 0);
  const activeCaloriesSteps = Number(dayStepsObj?.caloriesBurned || 0);

  // Apple Watch (strictly genuine connected data matching date)
  const watch = snapshot?.appleWatchData;
  const hasRealWatch = Boolean(watch?.connected && (!watch.date || watch.date === dateKey));

  return {
    date: dateKey,
    savedAt: new Date().toISOString(),
    profileName,
    unitSystem,
    body: {
      weightKg: loggedWeightKg,
      targetWeightKg,
      heightCm,
      bodyFatPercent: dayWeightLog?.bodyFatPercent ?? bodyFatPercent,
      bmi
    },
    nutrition: {
      calories,
      calorieGoal: Number(profile.dailyCalorieGoal) || 2400,
      protein,
      proteinGoal: Number(profile.dailyProteinGoal) || 120,
      carbs,
      carbsGoal: Number(profile.dailyCarbsGoal) || 300,
      fat,
      fatGoal: Number(profile.dailyFatGoal) || 75,
      waterGlasses,
      waterMl,
      waterGoalMl: Number(profile.dailyWaterGoalMl) || 3000,
      meals: meals.map((m) => ({
        name: m.name || m.category || 'Meal',
        category: m.category || 'Meal',
        calories: Number(m.calories) || 0,
        protein: Number(m.protein) || 0,
        carbs: Number(m.carbs) || 0,
        fat: Number(m.fat) || 0
      }))
    },
    workouts: {
      count: dayWorkouts.length,
      durationMinutes: workoutMinutes,
      totalVolumeKg,
      sessions: dayWorkouts.map((w) => ({
        routineName: w.routineName || 'Workout',
        durationMinutes: Number(w.durationMinutes) || 0,
        totalVolumeKg: Number(w.totalVolumeKg) || 0,
        exercises: Array.isArray(w.exercises)
          ? w.exercises.map((ex) => {
              const sets = Array.isArray(ex.sets) ? ex.sets : [];
              const best = sets.reduce(
                (top, st) => ((Number(st.weightKg) || 0) >= (Number(top.weightKg) || 0) ? st : top),
                sets[0] || {}
              );
              return {
                name: ex.exerciseName || ex.name || 'Exercise',
                setsCount: sets.length,
                topSet: best?.weightKg
                  ? `${best.weightKg}kg x ${best.reps || 0}`
                  : `${sets.length} sets`
              };
            })
          : []
      }))
    },
    activity: {
      steps,
      stepGoal,
      distanceKm,
      caloriesBurned: activeCaloriesSteps
    },
    appleWatch: hasRealWatch
      ? {
          connected: true,
          source: watch.source || 'apple-watch',
          avgHeartRate: watch.avgHeartRate ?? null,
          restingHeartRate: watch.restingHeartRate ?? null,
          activeCalories: watch.activeCalories ?? null,
          exerciseMinutes: watch.exerciseMinutes ?? null,
          sleepHours: watch.sleepHours ?? null
        }
      : { connected: false }
  };
}

export function buildDailyReport(snapshot = {}, dateKey = getTodayIsoDate(), accountMeta = {}) {
  const m = buildPreciseDailyMetrics(snapshot, dateKey);
  const subject = `TRIBE Daily Report — ${m.profileName} (${m.date})`;

  const lines = [
    `TRIBE DAILY LOG | ${m.date}`,
    `Athlete: ${m.profileName}`,
    ...(accountMeta?.gmail ? [`Gmail: ${accountMeta.gmail}`] : []),
    ...(accountMeta?.phone ? [`Mobile: ${accountMeta.phone}`] : []),
    '',
    '1. BODY METRICS',
    `- Weight: ${m.body.weightKg !== null ? `${m.body.weightKg} kg` : '--'}${m.body.targetWeightKg ? ` (Goal: ${m.body.targetWeightKg} kg)` : ''}`,
    `- Body Fat: ${m.body.bodyFatPercent !== null ? `${m.body.bodyFatPercent}%` : '--'} | BMI: ${m.body.bmi !== null ? m.body.bmi : '--'}`,
    '',
    '2. NUTRITION & HYDRATION',
    `- Calories: ${m.nutrition.calories} / ${m.nutrition.calorieGoal} kcal`,
    `- Macros: Protein ${m.nutrition.protein}/${m.nutrition.proteinGoal}g | Carbs ${m.nutrition.carbs}/${m.nutrition.carbsGoal}g | Fat ${m.nutrition.fat}/${m.nutrition.fatGoal}g`,
    `- Water: ${m.nutrition.waterMl} ml (${m.nutrition.waterGlasses} glasses / Goal ${m.nutrition.waterGoalMl} ml)`
  ];

  if (m.nutrition.meals.length > 0) {
    lines.push('- Meals:');
    m.nutrition.meals.forEach((meal) => {
      lines.push(
        `  • ${meal.category}: ${meal.name} — ${meal.calories} kcal (${meal.protein}g P, ${meal.carbs}g C, ${meal.fat}g F)`
      );
    });
  } else {
    lines.push('- Meals: None logged for this date');
  }

  lines.push('', '3. WORKOUTS');
  if (m.workouts.sessions.length > 0) {
    lines.push(
      `- Summary: ${m.workouts.count} session(s) | ${m.workouts.durationMinutes} min | ${m.workouts.totalVolumeKg.toLocaleString()} kg volume`
    );
    m.workouts.sessions.forEach((s) => {
      lines.push(`  • ${s.routineName} (${s.durationMinutes}m, ${s.totalVolumeKg}kg)`);
      s.exercises.slice(0, 8).forEach((ex) => {
        lines.push(`     - ${ex.name}: ${ex.setsCount} sets (Top: ${ex.topSet})`);
      });
    });
  } else {
    lines.push('- No completed workout logged for this date');
  }

  lines.push(
    '',
    '4. STEPS & WEARABLE',
    `- Steps: ${m.activity.steps.toLocaleString()} / ${m.activity.stepGoal.toLocaleString()} (${m.activity.distanceKm} km, ${m.activity.caloriesBurned} kcal)`
  );

  if (m.appleWatch.connected) {
    lines.push(
      `- Apple Watch (${m.appleWatch.source}): Avg HR ${m.appleWatch.avgHeartRate ?? '--'} bpm | Resting ${m.appleWatch.restingHeartRate ?? '--'} bpm | Active ${m.appleWatch.activeCalories ?? '--'} kcal | Exercise ${m.appleWatch.exerciseMinutes ?? '--'}m | Sleep ${m.appleWatch.sleepHours ?? '--'}h`
    );
  } else {
    lines.push('- Apple Watch: Not connected / no Watch push received for this date');
  }

  lines.push('', `Saved at: ${m.savedAt}`);

  return {
    date: m.date,
    subject,
    preciseText: lines.join('\n'),
    structured: m
  };
}

export function buildDailyArchivesCsv(dailyArchives = {}) {
  const dates = Object.keys(dailyArchives || {}).sort((a, b) => String(b || '').localeCompare(String(a || '')));
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Date',
    'Athlete',
    'Weight_kg',
    'BodyFat_%',
    'BMI',
    'Calories_kcal',
    'Calorie_Goal',
    'Protein_g',
    'Carbs_g',
    'Fat_g',
    'Water_ml',
    'Workouts',
    'Workout_Min',
    'Volume_kg',
    'Steps',
    'Watch_AvgHR',
    'Saved_At'
  ];
  const rows = [headers.join(',')];
  for (const d of dates) {
    const rec = dailyArchives[d]?.structured || dailyArchives[d] || {};
    rows.push(
      [
        d,
        esc(rec.profileName || ''),
        rec.body?.weightKg ?? '',
        rec.body?.bodyFatPercent ?? '',
        rec.body?.bmi ?? '',
        rec.nutrition?.calories ?? 0,
        rec.nutrition?.calorieGoal ?? '',
        rec.nutrition?.protein ?? 0,
        rec.nutrition?.carbs ?? 0,
        rec.nutrition?.fat ?? 0,
        rec.nutrition?.waterMl ?? 0,
        rec.workouts?.count ?? 0,
        rec.workouts?.durationMinutes ?? 0,
        rec.workouts?.totalVolumeKg ?? 0,
        rec.activity?.steps ?? 0,
        rec.appleWatch?.connected ? (rec.appleWatch.avgHeartRate ?? '') : '',
        esc(rec.savedAt || dailyArchives[d]?.savedAt || '')
      ].join(',')
    );
  }
  return rows.join('\n');
}
