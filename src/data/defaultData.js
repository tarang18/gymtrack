// Default Database Schema & Multi-Profile Builder

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createFreshProfileSnapshot({
  name = 'New Athlete',
  goal = 'maintain',
  heightCm = 175,
  weightKg = 70,
  targetWeightKg = 70,
  bodyFatPercent = 16,
  unitSystem = 'metric',
  dailyStepGoal = 10000
} = {}) {
  const safeWeight = Math.max(30, parseFloat(weightKg) || 70);
  const safeHeight = Math.max(120, parseFloat(heightCm) || 175);
  const safeTarget = Math.max(30, parseFloat(targetWeightKg) || safeWeight);
  const safeBf = Math.max(4, parseFloat(bodyFatPercent) || 16);
  const bmr = 10 * safeWeight + 6.25 * safeHeight - 5 * 25 + 5;
  const tdee = Math.round(bmr * 1.55);
  const goalOffset = goal === 'cut' ? -500 : goal === 'lean_bulk' ? 300 : 0;
  const dailyCalorieGoal = Math.max(1400, tdee + goalOffset);
  const dailyProteinGoal = Math.round(safeWeight * 2.0);
  const dailyFatGoal = Math.round((dailyCalorieGoal * 0.25) / 9);
  const dailyCarbsGoal = Math.max(50, Math.round((dailyCalorieGoal - dailyProteinGoal * 4 - dailyFatGoal * 9) / 4));
  const today = daysAgo(0);
  const todayIdx = new Date().getDay();
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayName = dayNames[todayIdx];

  const baseSplit = [
    { day: 'Mon', focus: 'Push', muscleGroup: 'Chest · Shoulders · Triceps' },
    { day: 'Tue', focus: 'Pull', muscleGroup: 'Back · Biceps · Rear Delts' },
    { day: 'Wed', focus: 'Legs', muscleGroup: 'Quads · Hamstrings · Calves' },
    { day: 'Thu', focus: 'Rest', muscleGroup: 'Recovery · Mobility' },
    { day: 'Fri', focus: 'Upper', muscleGroup: 'Upper Body Power' },
    { day: 'Sat', focus: 'Lower', muscleGroup: 'Lower Body Strength' },
    { day: 'Sun', focus: 'Rest', muscleGroup: 'Active Recovery' }
  ].map((s) => ({
    ...s,
    isToday: s.day === todayName,
    status: s.day === todayName ? 'active' : s.focus === 'Rest' ? 'rest' : 'upcoming'
  }));

  return {
    userProfile: {
      name: (name || 'Athlete').trim(),
      streak: 1,
      currentWeightKg: safeWeight,
      weightChangeKg: 0,
      muscleMassKg: Number((safeWeight * (1 - safeBf / 100)).toFixed(1)),
      bodyFatPercent: safeBf,
      bodyFatChangePercent: 0,
      targetWeightKg: safeTarget,
      startingWeightKg: safeWeight,
      heightCm: safeHeight,
      unitSystem,
      dailyStepGoal,
      dailyCalorieGoal,
      dailyProteinGoal,
      dailyCarbsGoal,
      dailyFatGoal,
      dailyWaterGoalMl: 3000
    },
    weeklySplit: baseSplit,
    aiSuggestion: {
      id: `sugg_${Date.now()}`,
      priority: 'Getting Started',
      title: `Tailored ${goal === 'cut' ? 'Fat Loss' : goal === 'lean_bulk' ? 'Lean Bulk' : 'Athletic'} Kickoff`,
      reason: `Targets set to ${dailyCalorieGoal.toLocaleString()} kcal & ${dailyProteinGoal}g protein/day for ${(name || 'your').trim()} profile. Start your first session or log today's meals!`,
      recommendedExercise: 'Barbell Bench Press',
      exerciseId: 'bench_press',
      actionText: 'Start First Session'
    },
    nutritionToday: {
      date: today,
      waterGlasses: 0,
      meals: []
    },
    nutritionLogs: [],
    weightLogs: [
      {
        id: `w_init_${Date.now()}`,
        date: today,
        weightKg: safeWeight,
        bodyFatPercent: safeBf,
        notes: 'Profile starting baseline'
      }
    ],
    workoutLogs: [],
    personalRecords: {},
    photos: [],
    measurements: [],
    activityLogs: [
      {
        id: `act_init_${Date.now()}`,
        timestamp: new Date().toISOString(),
        date: today,
        type: 'general',
        title: `Created Profile: ${(name || 'Athlete').trim()}`,
        description: `${dailyCalorieGoal} kcal target • ${safeWeight} kg baseline`,
        icon: 'Sparkles',
        badgeColor: 'lime'
      }
    ],
    todaySteps: {
      date: today,
      steps: 0,
      goal: dailyStepGoal,
      distanceKm: 0,
      caloriesBurned: 0,
      activeMinutes: 0,
      source: 'pedometer'
    },
    stepLogs: [],
    customRoutines: [],
    spotifyState: {
      connected: false,
      mode: 'disconnected',
      clientId: '',
      currentTrack: null,
      playlists: [],
      lastSyncedAt: null
    },
    appleWatchData: {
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
    }
  };
}

export const DEFAULT_DATABASE = {
  userProfile: {
    name: 'Athlete 1',
    streak: 12,
    currentWeightKg: 61.4,
    weightChangeKg: 1.2,
    muscleMassKg: 54.8,
    bodyFatPercent: 14.1,
    bodyFatChangePercent: -0.8,
    targetWeightKg: 65.0,
    startingWeightKg: 59.8,
    heightCm: 175,
    unitSystem: 'metric',
    dailyCalorieGoal: 2850,
    dailyProteinGoal: 125,
    dailyCarbsGoal: 380,
    dailyFatGoal: 85,
    dailyWaterGoalMl: 3500
  },
  weeklySplit: [
    { day: 'Mon', focus: 'Push', isToday: false, muscleGroup: 'Chest · Shoulders · Triceps', status: 'completed' },
    { day: 'Tue', focus: 'Pull', isToday: true, muscleGroup: 'Back · Biceps · Rear Delts', status: 'active' },
    { day: 'Wed', focus: 'Legs', isToday: false, muscleGroup: 'Quads · Hamstrings · Calves', status: 'upcoming' },
    { day: 'Thu', focus: 'Rest', isToday: false, muscleGroup: 'Recovery · Mobility', status: 'rest' },
    { day: 'Fri', focus: 'Upper', isToday: false, muscleGroup: 'Upper Body Power', status: 'upcoming' },
    { day: 'Sat', focus: 'Lower', isToday: false, muscleGroup: 'Lower Body Strength', status: 'upcoming' },
    { day: 'Sun', focus: 'Rest', isToday: false, muscleGroup: 'Active Recovery', status: 'rest' }
  ],
  aiSuggestion: {
    id: 'sugg_1',
    priority: 'Smart Adaptation',
    title: 'Add Incline Dumbbell Press',
    reason: 'Based on your last 3 sessions, adding 3 sets of Incline Dumbbell Press can improve upper chest activation by ~12%.',
    description: 'Based on your last 3 sessions, this can improve your upper chest activation by ~12%.',
    recommendedExercise: 'Incline Dumbbell Press',
    exerciseId: 'incline_db_press',
    targetMuscle: 'Upper Chest',
    recommendedSets: '3 sets × 8-10 reps',
    actionText: 'Start Workout'
  },
  nutritionToday: {
    date: daysAgo(0),
    waterGlasses: 8,
    meals: [
      { id: 'm_b1', name: 'Breakfast', subtitle: 'Milk · Oats · Banana', category: 'Breakfast', calories: 620, protein: 28, carbs: 88, fat: 16, time: '7:45 AM', imageUrl: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80' },
      { id: 'm_l1', name: 'Lunch', subtitle: 'Roti · Dal · Paneer · Curd', category: 'Lunch', calories: 710, protein: 38, carbs: 92, fat: 22, time: '1:15 PM', imageUrl: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80' },
      { id: 'm_s1', name: 'Snacks', subtitle: 'Greek Yogurt · Honey · Berries', category: 'Snacks', calories: 510, protein: 22, carbs: 64, fat: 18, time: '4:30 PM', imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
      { id: 'm_d1', name: 'Dinner', subtitle: 'Grilled Chicken · Quinoa · Greens', category: 'Dinner', calories: 800, protein: 30, carbs: 98, fat: 22, time: '8:30 PM', imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  nutritionLogs: [
    {
      date: daysAgo(3),
      waterGlasses: 9,
      meals: [
        { id: 'm_21_1', name: 'Oatmeal with Whey & Berries', category: 'Breakfast', calories: 550, protein: 36, carbs: 75, fat: 12 },
        { id: 'm_21_2', name: 'Chicken Breast (250g) with Rice & Avocado', category: 'Lunch', calories: 850, protein: 68, carbs: 90, fat: 22 },
        { id: 'm_21_3', name: 'Greek Yogurt with Honey & Almonds', category: 'Snacks', calories: 340, protein: 26, carbs: 32, fat: 10 },
        { id: 'm_21_4', name: 'Steak with Baked Potato & Asparagus', category: 'Dinner', calories: 820, protein: 55, carbs: 62, fat: 34 }
      ]
    },
    {
      date: daysAgo(2),
      waterGlasses: 10,
      meals: [
        { id: 'm_22_1', name: '4 Whole Eggs + 2 Toast with Butter', category: 'Breakfast', calories: 620, protein: 34, carbs: 48, fat: 32 },
        { id: 'm_22_2', name: 'Turkey Sub with Provolone & Greens', category: 'Lunch', calories: 760, protein: 52, carbs: 84, fat: 24 },
        { id: 'm_22_3', name: 'Protein Bar & Banana', category: 'Snacks', calories: 320, protein: 22, carbs: 44, fat: 8 },
        { id: 'm_22_4', name: 'Grilled Salmon with Quinoa & Steamed Veggies', category: 'Dinner', calories: 690, protein: 48, carbs: 65, fat: 25 }
      ]
    },
    {
      date: daysAgo(1),
      waterGlasses: 8,
      meals: [
        { id: 'm_23_1', name: 'Protein Pancakes with Maple Syrup & Eggs', category: 'Breakfast', calories: 640, protein: 42, carbs: 80, fat: 16 },
        { id: 'm_23_2', name: 'Chicken Fried Rice with Peas & Carrots', category: 'Lunch', calories: 820, protein: 58, carbs: 95, fat: 22 },
        { id: 'm_23_3', name: 'Whey Protein Shake + Peanut Butter Rice Cakes', category: 'Snacks', calories: 410, protein: 35, carbs: 45, fat: 12 },
        { id: 'm_23_4', name: 'Ground Beef (90/10) with Jasmine Rice', category: 'Dinner', calories: 740, protein: 52, carbs: 78, fat: 24 }
      ]
    }
  ],
  weightLogs: [
    { id: 'w1', date: daysAgo(21), weightKg: 59.8, muscleMassKg: 53.2, bodyFatPercent: 15.0, notes: 'Starting 4-week bulk phase' },
    { id: 'w2', date: daysAgo(14), weightKg: 60.2, muscleMassKg: 53.8, bodyFatPercent: 14.8, notes: 'Strength increasing nicely' },
    { id: 'w3', date: daysAgo(7), weightKg: 60.8, muscleMassKg: 54.3, bodyFatPercent: 14.4, notes: 'Good progressive overload' },
    { id: 'w4', date: daysAgo(0), weightKg: 61.4, muscleMassKg: 54.8, bodyFatPercent: 14.1, notes: 'Up 1.6kg lean muscle mass!' }
  ],
  workoutLogs: [
    {
      id: 'wo_1',
      date: daysAgo(1),
      routineName: 'Push Day',
      durationMinutes: 55,
      totalVolumeKg: 7850,
      exercises: [
        {
          exerciseId: 'bench_press',
          exerciseName: 'Barbell Bench Press',
          sets: [
            { setNum: 1, weightKg: 60, reps: 10, completed: true },
            { setNum: 2, weightKg: 75, reps: 8, completed: true },
            { setNum: 3, weightKg: 85, reps: 6, completed: true }
          ]
        }
      ]
    }
  ],
  personalRecords: {
    bench_press: { exerciseName: 'Barbell Bench Press', weightKg: 85, reps: 6, estimated1RM: 98, date: daysAgo(1) },
    deadlift: { exerciseName: 'Conventional Deadlift', weightKg: 140, reps: 5, estimated1RM: 158, date: daysAgo(3) },
    barbell_squat: { exerciseName: 'Barbell Squat', weightKg: 110, reps: 6, estimated1RM: 128, date: daysAgo(5) }
  },
  photos: [
    {
      id: 'photo_demo_1',
      date: daysAgo(21),
      weightKg: 59.8,
      pose: 'Front Relaxed',
      notes: 'Week 1 baseline photo. 59.8kg, 15.0% BF.',
      imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=800&auto=format&fit=crop&q=80'
    },
    {
      id: 'photo_demo_2',
      date: daysAgo(0),
      weightKg: 61.4,
      pose: 'Front Relaxed',
      notes: 'Week 4 current check-in. Up +1.6kg lean muscle mass, vascularity improving!',
      imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=80'
    }
  ],
  activityLogs: [
    {
      id: 'act_1',
      timestamp: new Date().toISOString(),
      date: daysAgo(0),
      type: 'nutrition',
      title: 'Logged Dinner',
      description: 'Grilled Chicken · Quinoa · Greens • 800 kcal (30g P)',
      icon: 'Utensils',
      badgeColor: 'purple'
    },
    {
      id: 'act_2',
      timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
      date: daysAgo(0),
      type: 'weight',
      title: 'Morning Check-in Recorded',
      description: 'Bodyweight: 61.4 kg (+1.6 kg gain) • 14.1% Body Fat',
      icon: 'Scale',
      badgeColor: 'emerald'
    },
    {
      id: 'act_3',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
      date: daysAgo(1),
      type: 'workout',
      title: 'Completed Push Day Workout',
      description: '55 mins • 7,850 kg volume • Bench Press PR: 85kg × 6',
      icon: 'Dumbbell',
      badgeColor: 'purple'
    },
    {
      id: 'act_4',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
      date: daysAgo(1),
      type: 'pr',
      title: 'New Personal Record Broken!',
      description: 'Barbell Bench Press: 85 kg × 6 reps (Est 1RM: 98 kg)',
      icon: 'Trophy',
      badgeColor: 'amber'
    },
    {
      id: 'act_5',
      timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
      date: daysAgo(2),
      type: 'water',
      title: 'Daily Hydration Goal Met',
      description: '8 glasses consumed (2,000 ml)',
      icon: 'Droplets',
      badgeColor: 'cyan'
    }
  ],
  todaySteps: {
    date: daysAgo(0),
    steps: 8420,
    goal: 10000,
    distanceKm: 6.12,
    caloriesBurned: 337,
    activeMinutes: 77,
    source: 'pedometer'
  },
  stepLogs: [
    { date: daysAgo(6), steps: 9420, goal: 10000, distanceKm: 6.84, caloriesBurned: 377, activeMinutes: 86 },
    { date: daysAgo(5), steps: 10850, goal: 10000, distanceKm: 7.88, caloriesBurned: 434, activeMinutes: 99 },
    { date: daysAgo(4), steps: 7920, goal: 10000, distanceKm: 5.75, caloriesBurned: 317, activeMinutes: 72 },
    { date: daysAgo(3), steps: 11400, goal: 10000, distanceKm: 8.28, caloriesBurned: 456, activeMinutes: 104 },
    { date: daysAgo(2), steps: 8750, goal: 10000, distanceKm: 6.35, caloriesBurned: 350, activeMinutes: 80 },
    { date: daysAgo(1), steps: 10240, goal: 10000, distanceKm: 7.44, caloriesBurned: 410, activeMinutes: 93 },
    { date: daysAgo(0), steps: 8420, goal: 10000, distanceKm: 6.12, caloriesBurned: 337, activeMinutes: 77 }
  ],
  customRoutines: [],
  spotifyState: {
    connected: false,
    mode: 'disconnected',
    clientId: '',
    currentTrack: null,
    playlists: [],
    lastSyncedAt: null
  },
  appleWatchData: {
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
  }
};
