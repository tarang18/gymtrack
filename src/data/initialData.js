// Initial Data & Seed Knowledge for FitPulse Tracker

export const EXERCISE_LIBRARY = [
  // CHEST
  { id: 'bench_press', name: 'Barbell Bench Press', muscle: 'Chest', secondary: ['Triceps', 'Front Delts'], equipment: 'Barbell', type: 'strength' },
  { id: 'incline_db_press', name: 'Incline Dumbbell Press', muscle: 'Chest', secondary: ['Front Delts', 'Triceps'], equipment: 'Dumbbell', type: 'strength' },
  { id: 'cable_crossover', name: 'Cable Chest Flyes', muscle: 'Chest', secondary: ['Front Delts'], equipment: 'Cable', type: 'hypertrophy' },
  { id: 'dips_chest', name: 'Chest Dips', muscle: 'Chest', secondary: ['Triceps', 'Shoulders'], equipment: 'Bodyweight', type: 'strength' },
  { id: 'pushups', name: 'Push-ups', muscle: 'Chest', secondary: ['Core', 'Triceps'], equipment: 'Bodyweight', type: 'endurance' },
  { id: 'decline_press', name: 'Decline Bench Press', muscle: 'Chest', secondary: ['Triceps'], equipment: 'Barbell', type: 'strength' },

  // BACK
  { id: 'deadlift', name: 'Conventional Deadlift', muscle: 'Back', secondary: ['Glutes', 'Hamstrings', 'Traps'], equipment: 'Barbell', type: 'strength' },
  { id: 'barbell_row', name: 'Bent-Over Barbell Row', muscle: 'Back', secondary: ['Biceps', 'Rear Delts'], equipment: 'Barbell', type: 'strength' },
  { id: 'lat_pulldown', name: 'Lat Pulldown', muscle: 'Back', secondary: ['Biceps', 'Rear Delts'], equipment: 'Cable', type: 'hypertrophy' },
  { id: 'pullups', name: 'Pull-ups / Chin-ups', muscle: 'Back', secondary: ['Biceps'], equipment: 'Bodyweight', type: 'strength' },
  { id: 'seated_cable_row', name: 'Seated Cable Row', muscle: 'Back', secondary: ['Biceps', 'Rhomboids'], equipment: 'Cable', type: 'hypertrophy' },
  { id: 'tbar_row', name: 'T-Bar Row', muscle: 'Back', secondary: ['Lats', 'Biceps'], equipment: 'Machine', type: 'strength' },

  // LEGS
  { id: 'barbell_squat', name: 'Barbell Back Squat', muscle: 'Legs', secondary: ['Glutes', 'Lower Back', 'Core'], equipment: 'Barbell', type: 'strength' },
  { id: 'leg_press', name: 'Leg Press', muscle: 'Legs', secondary: ['Glutes', 'Hamstrings'], equipment: 'Machine', type: 'hypertrophy' },
  { id: 'romanian_deadlift', name: 'Romanian Deadlift (RDL)', muscle: 'Legs', secondary: ['Hamstrings', 'Glutes'], equipment: 'Barbell', type: 'strength' },
  { id: 'walking_lunges', name: 'Dumbbell Walking Lunges', muscle: 'Legs', secondary: ['Quads', 'Glutes'], equipment: 'Dumbbell', type: 'endurance' },
  { id: 'leg_extension', name: 'Leg Extensions', muscle: 'Legs', secondary: ['Quads'], equipment: 'Machine', type: 'hypertrophy' },
  { id: 'lying_leg_curl', name: 'Lying Hamstring Curls', muscle: 'Legs', secondary: ['Hamstrings'], equipment: 'Machine', type: 'hypertrophy' },
  { id: 'standing_calf_raise', name: 'Standing Calf Raises', muscle: 'Legs', secondary: ['Calves'], equipment: 'Machine', type: 'hypertrophy' },
  { id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', muscle: 'Legs', secondary: ['Glutes', 'Quads'], equipment: 'Dumbbell', type: 'strength' },

  // SHOULDERS
  { id: 'overhead_press', name: 'Overhead Barbell Press (OHP)', muscle: 'Shoulders', secondary: ['Triceps', 'Upper Chest'], equipment: 'Barbell', type: 'strength' },
  { id: 'db_shoulder_press', name: 'Seated Dumbbell Shoulder Press', muscle: 'Shoulders', secondary: ['Triceps'], equipment: 'Dumbbell', type: 'strength' },
  { id: 'lateral_raises', name: 'Dumbbell Lateral Raises', muscle: 'Shoulders', secondary: ['Side Delts'], equipment: 'Dumbbell', type: 'hypertrophy' },
  { id: 'face_pulls', name: 'Cable Face Pulls', muscle: 'Shoulders', secondary: ['Rear Delts', 'Rotator Cuff'], equipment: 'Cable', type: 'hypertrophy' },
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck Flyes', muscle: 'Shoulders', secondary: ['Rear Delts'], equipment: 'Machine', type: 'hypertrophy' },

  // ARMS
  { id: 'barbell_curl', name: 'Barbell Bicep Curl', muscle: 'Arms', secondary: ['Forearms'], equipment: 'Barbell', type: 'hypertrophy' },
  { id: 'incline_db_curl', name: 'Incline Dumbbell Curl', muscle: 'Arms', secondary: ['Biceps Long Head'], equipment: 'Dumbbell', type: 'hypertrophy' },
  { id: 'hammer_curls', name: 'Dumbbell Hammer Curls', muscle: 'Arms', secondary: ['Brachialis', 'Forearms'], equipment: 'Dumbbell', type: 'hypertrophy' },
  { id: 'tricep_rope_pushdown', name: 'Tricep Rope Pushdowns', muscle: 'Arms', secondary: ['Triceps'], equipment: 'Cable', type: 'hypertrophy' },
  { id: 'skull_crushers', name: 'Skull Crushers (Lying Tricep Ext)', muscle: 'Arms', secondary: ['Triceps'], equipment: 'Barbell', type: 'hypertrophy' },
  { id: 'overhead_tricep_ext', name: 'Overhead Cable Tricep Extension', muscle: 'Arms', secondary: ['Triceps Long Head'], equipment: 'Cable', type: 'hypertrophy' },

  // CORE & CARDIO
  { id: 'hanging_leg_raise', name: 'Hanging Leg Raises', muscle: 'Core', secondary: ['Lower Abs', 'Hip Flexors'], equipment: 'Bodyweight', type: 'hypertrophy' },
  { id: 'cable_woodchopper', name: 'Cable Woodchoppers', muscle: 'Core', secondary: ['Obliques'], equipment: 'Cable', type: 'strength' },
  { id: 'ab_wheel_rollout', name: 'Ab Wheel Rollouts', muscle: 'Core', secondary: ['Core Stabilizers'], equipment: 'Other', type: 'strength' },
  { id: 'plank', name: 'Weighted Plank', muscle: 'Core', secondary: ['Full Core'], equipment: 'Bodyweight', type: 'endurance' },
  { id: 'incline_treadmill', name: 'Incline Treadmill Walk (12-3-30)', muscle: 'Cardio', secondary: ['Calves', 'Heart'], equipment: 'Cardio', type: 'cardio' },
  { id: 'rowing_machine', name: 'Rowing Ergometer (HIIT)', muscle: 'Cardio', secondary: ['Full Body'], equipment: 'Cardio', type: 'cardio' }
];

export const PRESET_ROUTINES = [
  {
    id: 'ppl_push',
    name: 'Push (Chest, Shoulders & Triceps)',
    category: 'Push Pull Legs',
    description: 'Hypertrophy and strength focus for anterior pressing muscles.',
    exercises: [
      { exerciseId: 'bench_press', targetSets: 4, targetReps: '6-8', defaultRest: 90 },
      { exerciseId: 'incline_db_press', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'db_shoulder_press', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'lateral_raises', targetSets: 4, targetReps: '12-15', defaultRest: 60 },
      { exerciseId: 'tricep_rope_pushdown', targetSets: 3, targetReps: '10-12', defaultRest: 60 }
    ]
  },
  {
    id: 'ppl_pull',
    name: 'Pull (Back, Rear Delts & Biceps)',
    category: 'Push Pull Legs',
    description: 'Back thickness, width, and arm sculpting session.',
    exercises: [
      { exerciseId: 'deadlift', targetSets: 3, targetReps: '5', defaultRest: 120 },
      { exerciseId: 'lat_pulldown', targetSets: 4, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'barbell_row', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'face_pulls', targetSets: 3, targetReps: '15', defaultRest: 60 },
      { exerciseId: 'barbell_curl', targetSets: 3, targetReps: '10-12', defaultRest: 60 },
      { exerciseId: 'hammer_curls', targetSets: 3, targetReps: '12', defaultRest: 60 }
    ]
  },
  {
    id: 'ppl_legs',
    name: 'Legs & Core Domination',
    category: 'Push Pull Legs',
    description: 'Heavy quad, hamstring, and glute development.',
    exercises: [
      { exerciseId: 'barbell_squat', targetSets: 4, targetReps: '6-8', defaultRest: 120 },
      { exerciseId: 'romanian_deadlift', targetSets: 3, targetReps: '8-10', defaultRest: 90 },
      { exerciseId: 'leg_press', targetSets: 3, targetReps: '10-12', defaultRest: 75 },
      { exerciseId: 'lying_leg_curl', targetSets: 3, targetReps: '12-15', defaultRest: 60 },
      { exerciseId: 'standing_calf_raise', targetSets: 4, targetReps: '15', defaultRest: 45 },
      { exerciseId: 'hanging_leg_raise', targetSets: 3, targetReps: '15', defaultRest: 45 }
    ]
  },
  {
    id: 'upper_body',
    name: 'Upper Body Power & Pump',
    category: 'Upper / Lower',
    description: 'Balanced upper body superset routine.',
    exercises: [
      { exerciseId: 'bench_press', targetSets: 4, targetReps: '8', defaultRest: 90 },
      { exerciseId: 'lat_pulldown', targetSets: 4, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'overhead_press', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'cable_crossover', targetSets: 3, targetReps: '12-15', defaultRest: 60 },
      { exerciseId: 'incline_db_curl', targetSets: 3, targetReps: '10-12', defaultRest: 60 },
      { exerciseId: 'skull_crushers', targetSets: 3, targetReps: '10-12', defaultRest: 60 }
    ]
  }
];

export const INITIAL_USER_PROFILE = {
  name: 'Athlete',
  heightCm: 178, // 5'10"
  targetWeightKg: 75.0,
  startingWeightKg: 84.5,
  unitSystem: 'metric', // 'metric' (kg, cm) or 'imperial' (lbs, in)
  dailyCalorieGoal: 2350,
  dailyProteinGoal: 165,
  dailyCarbsGoal: 240,
  dailyFatGoal: 65,
  dailyWaterGoalMl: 3500,
  weeklyWorkoutGoal: 5
};

// Generates 30 days of realistic weight log data descending towards target
export function generateSampleWeightLogs() {
  const logs = [];
  const today = new Date();
  const startWeight = 84.2;
  const targetWeight = 78.4;
  
  for (let i = 28; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    
    // Gradual progression with realistic daily water weight fluctuations (+/- 0.3kg)
    const progressFactor = (28 - i) / 28;
    const baseWeight = startWeight - (startWeight - targetWeight) * progressFactor;
    const jitter = Math.sin(i * 1.7) * 0.35 + (Math.cos(i * 0.8) * 0.15);
    const weight = Number((baseWeight + jitter).toFixed(1));
    const bodyFat = Number((19.8 - (progressFactor * 3.2) + Math.sin(i) * 0.2).toFixed(1));

    let note = '';
    if (i === 28) note = 'Starting program! Feeling determined.';
    else if (i === 21) note = 'Week 1 done: water weight dropping nicely.';
    else if (i === 14) note = 'Fasted morning weigh-in, energetic.';
    else if (i === 7) note = 'Post-refeed day, carb loaded.';
    else if (i === 0) note = 'Hit new low weigh-in! Abs starting to peek.';

    logs.push({
      id: `weight_${dateStr}`,
      date: dateStr,
      weightKg: weight,
      bodyFatPercent: bodyFat,
      notes: note,
      energyLevel: (i % 3 === 0) ? 5 : (i % 2 === 0 ? 4 : 3)
    });
  }
  return logs;
}

// Built-in SVG silhouettes to serve as stylish initial progress photos
export function generateSampleProgressPhotos() {
  const today = new Date();
  
  const d1 = new Date(today);
  d1.setDate(d1.getDate() - 28);
  const date1 = d1.toISOString().split('T')[0];

  const d2 = new Date(today);
  d2.setDate(d2.getDate() - 14);
  const date2 = d2.toISOString().split('T')[0];

  const d3 = new Date(today);
  const date3 = d3.toISOString().split('T')[0];

  return [
    {
      id: 'photo_1',
      date: date1,
      weightKg: 84.2,
      pose: 'Front Relaxed',
      notes: 'Day 1 Baseline photo. Baseline body fat ~20%. Ready for the cut!',
      imageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%231e293b"/><stop offset="100%" stop-color="%230f172a"/></linearGradient></defs><rect width="400" height="500" fill="url(%23g1)"/><circle cx="200" cy="110" r="42" fill="%23475569"/><path d="M140 180 Q200 160 260 180 L250 320 Q200 330 150 320 Z" fill="%23334155"/><rect x="155" y="320" width="38" height="140" rx="8" fill="%23475569"/><rect x="207" y="320" width="38" height="140" rx="8" fill="%23475569"/><rect x="110" y="180" width="28" height="110" rx="10" fill="%23475569"/><rect x="262" y="180" width="28" height="110" rx="10" fill="%23475569"/><rect x="20" y="20" width="130" height="34" rx="6" fill="%23ef4444" opacity="0.9"/><text x="85" y="42" font-family="sans-serif" font-size="14" font-weight="bold" fill="white" text-anchor="middle">DAY 1 - 84.2 KG</text><text x="200" y="475" font-family="sans-serif" font-size="12" fill="%2394a3b8" text-anchor="middle">Front Pose Check-in</text></svg>'
    },
    {
      id: 'photo_2',
      date: date2,
      weightKg: 81.5,
      pose: 'Side Profile',
      notes: 'Day 14. Waist visibly tighter, shoulder definition increasing.',
      imageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%231e293b"/><stop offset="100%" stop-color="%230f172a"/></linearGradient></defs><rect width="400" height="500" fill="url(%23g2)"/><circle cx="200" cy="110" r="40" fill="%230284c7"/><path d="M165 175 Q210 160 240 180 L230 310 Q190 320 165 310 Z" fill="%230369a1"/><rect x="175" y="310" width="45" height="150" rx="10" fill="%230284c7"/><rect x="190" y="180" width="26" height="115" rx="8" fill="%2338bdf8"/><rect x="20" y="20" width="130" height="34" rx="6" fill="%233b82f6" opacity="0.9"/><text x="85" y="42" font-family="sans-serif" font-size="14" font-weight="bold" fill="white" text-anchor="middle">DAY 14 - 81.5 KG</text><text x="200" y="475" font-family="sans-serif" font-size="12" fill="%2394a3b8" text-anchor="middle">Side Profile Check-in</text></svg>'
    },
    {
      id: 'photo_3',
      date: date3,
      weightKg: 78.4,
      pose: 'Front Flexed',
      notes: 'Day 28! Veins showing on shoulders and upper chest. Down nearly 6kg!',
      imageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%23132e22"/><stop offset="100%" stop-color="%23061a12"/></linearGradient></defs><rect width="400" height="500" fill="url(%23g3)"/><circle cx="200" cy="110" r="42" fill="%2310b981"/><path d="M130 175 Q200 155 270 175 L245 305 Q200 315 155 305 Z" fill="%23059669"/><rect x="160" y="305" width="36" height="155" rx="8" fill="%2310b981"/><rect x="204" y="305" width="36" height="155" rx="8" fill="%2310b981"/><path d="M130 175 L95 145 L105 195 Z" fill="%2310b981"/><path d="M270 175 L305 145 L295 195 Z" fill="%2310b981"/><rect x="20" y="20" width="130" height="34" rx="6" fill="%2310b981" opacity="0.9"/><text x="85" y="42" font-family="sans-serif" font-size="14" font-weight="bold" fill="%23022c22" text-anchor="middle">DAY 28 - 78.4 KG</text><text x="200" y="475" font-family="sans-serif" font-size="12" fill="%236ee7b7" text-anchor="middle">Front Flexed - Peak Condition</text></svg>'
    }
  ];
}

export const SAMPLE_WORKOUT_LOGS = [
  {
    id: 'wo_1',
    date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    routineName: 'Push (Chest, Shoulders & Triceps)',
    durationMinutes: 58,
    totalVolumeKg: 7850,
    exercises: [
      {
        exerciseId: 'bench_press',
        exerciseName: 'Barbell Bench Press',
        sets: [
          { setNum: 1, weightKg: 60, reps: 10, rpe: 7, type: 'warmup', completed: true },
          { setNum: 2, weightKg: 80, reps: 8, rpe: 8, type: 'normal', completed: true },
          { setNum: 3, weightKg: 95, reps: 6, rpe: 9, type: 'normal', completed: true },
          { setNum: 4, weightKg: 102.5, reps: 4, rpe: 9.5, type: 'normal', completed: true, isPR: true }
        ]
      },
      {
        exerciseId: 'incline_db_press',
        exerciseName: 'Incline Dumbbell Press',
        sets: [
          { setNum: 1, weightKg: 30, reps: 10, rpe: 8, type: 'normal', completed: true },
          { setNum: 2, weightKg: 32, reps: 8, rpe: 8.5, type: 'normal', completed: true },
          { setNum: 3, weightKg: 32, reps: 8, rpe: 9, type: 'normal', completed: true }
        ]
      },
      {
        exerciseId: 'lateral_raises',
        exerciseName: 'Dumbbell Lateral Raises',
        sets: [
          { setNum: 1, weightKg: 12, reps: 15, rpe: 8, type: 'normal', completed: true },
          { setNum: 2, weightKg: 14, reps: 12, rpe: 9, type: 'normal', completed: true },
          { setNum: 3, weightKg: 14, reps: 12, rpe: 9.5, type: 'normal', completed: true }
        ]
      },
      {
        exerciseId: 'tricep_rope_pushdown',
        exerciseName: 'Tricep Rope Pushdowns',
        sets: [
          { setNum: 1, weightKg: 25, reps: 12, rpe: 8, type: 'normal', completed: true },
          { setNum: 2, weightKg: 30, reps: 10, rpe: 9, type: 'normal', completed: true },
          { setNum: 3, weightKg: 22.5, reps: 15, rpe: 10, type: 'dropset', completed: true }
        ]
      }
    ]
  },
  {
    id: 'wo_2',
    date: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
    routineName: 'Pull (Back, Rear Delts & Biceps)',
    durationMinutes: 64,
    totalVolumeKg: 9420,
    exercises: [
      {
        exerciseId: 'deadlift',
        exerciseName: 'Conventional Deadlift',
        sets: [
          { setNum: 1, weightKg: 100, reps: 8, rpe: 6, type: 'warmup', completed: true },
          { setNum: 2, weightKg: 140, reps: 5, rpe: 8, type: 'normal', completed: true },
          { setNum: 3, weightKg: 160, reps: 5, rpe: 9, type: 'normal', completed: true, isPR: true }
        ]
      },
      {
        exerciseId: 'lat_pulldown',
        exerciseName: 'Lat Pulldown',
        sets: [
          { setNum: 1, weightKg: 65, reps: 10, rpe: 8, type: 'normal', completed: true },
          { setNum: 2, weightKg: 70, reps: 8, rpe: 8.5, type: 'normal', completed: true },
          { setNum: 3, weightKg: 75, reps: 8, rpe: 9, type: 'normal', completed: true }
        ]
      },
      {
        exerciseId: 'barbell_curl',
        exerciseName: 'Barbell Bicep Curl',
        sets: [
          { setNum: 1, weightKg: 30, reps: 10, rpe: 8, type: 'normal', completed: true },
          { setNum: 2, weightKg: 35, reps: 8, rpe: 9, type: 'normal', completed: true },
          { setNum: 3, weightKg: 35, reps: 8, rpe: 9.5, type: 'normal', completed: true }
        ]
      }
    ]
  }
];

export const INITIAL_PERSONAL_RECORDS = {
  bench_press: { exerciseName: 'Barbell Bench Press', weightKg: 102.5, reps: 4, estimated1RM: 115, date: '2026-11-22' },
  deadlift: { exerciseName: 'Conventional Deadlift', weightKg: 160, reps: 5, estimated1RM: 180, date: '2026-11-23' },
  barbell_squat: { exerciseName: 'Barbell Back Squat', weightKg: 140, reps: 6, estimated1RM: 162, date: '2026-11-19' },
  overhead_press: { exerciseName: 'Overhead Barbell Press', weightKg: 65, reps: 5, estimated1RM: 73, date: '2026-11-17' },
  pullups: { exerciseName: 'Pull-ups', weightKg: 15, reps: 8, estimated1RM: 20, date: '2026-11-15' }
};

export const INITIAL_BODY_MEASUREMENTS = [
  {
    id: 'meas_1',
    date: new Date(Date.now() - 86400000 * 28).toISOString().split('T')[0],
    chestCm: 104,
    waistCm: 89,
    hipsCm: 101,
    armsLeftCm: 37,
    armsRightCm: 37.5,
    thighLeftCm: 61,
    thighRightCm: 61,
    calvesCm: 38,
    shouldersCm: 122,
    neckCm: 40
  },
  {
    id: 'meas_2',
    date: new Date(Date.now() - 86400000 * 14).toISOString().split('T')[0],
    chestCm: 105,
    waistCm: 86,
    hipsCm: 99,
    armsLeftCm: 37.5,
    armsRightCm: 38,
    thighLeftCm: 60.5,
    thighRightCm: 60.5,
    calvesCm: 38,
    shouldersCm: 123,
    neckCm: 39.5
  },
  {
    id: 'meas_3',
    date: new Date().toISOString().split('T')[0],
    chestCm: 106,
    waistCm: 83.5,
    hipsCm: 98,
    armsLeftCm: 38.2,
    armsRightCm: 38.5,
    thighLeftCm: 60,
    thighRightCm: 60,
    calvesCm: 38.2,
    shouldersCm: 124.5,
    neckCm: 39
  }
];

export const INITIAL_NUTRITION_TODAY = {
  date: new Date().toISOString().split('T')[0],
  waterGlasses: 9, // 9 * 250ml = 2250ml
  meals: [
    { id: 'm1', name: 'Oatmeal with Whey & Berries', category: 'Breakfast', calories: 520, protein: 42, carbs: 68, fat: 9 },
    { id: 'm2', name: 'Grilled Chicken, Jasmine Rice & Broccoli', category: 'Lunch', calories: 680, protein: 55, carbs: 75, fat: 12 },
    { id: 'm3', name: 'Greek Yogurt & Almonds', category: 'Snacks', calories: 280, protein: 24, carbs: 18, fat: 11 },
    { id: 'm4', name: 'Salmon Bowl with Avocado & Sweet Potato', category: 'Dinner', calories: 650, protein: 45, carbs: 55, fat: 22 }
  ]
};
