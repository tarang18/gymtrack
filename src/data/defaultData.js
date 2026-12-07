// Default Database Schema & Initial Tarang Profile

export const DEFAULT_DATABASE = {
  userProfile: {
    name: 'Tarang',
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
    title: 'Add Incline Dumbbell Press',
    description: 'Based on your last 3 sessions, this can improve your upper chest activation by ~12%.',
    targetMuscle: 'Upper Chest',
    recommendedSets: '3 sets × 8-10 reps'
  },
  nutritionToday: {
    date: new Date().toISOString().split('T')[0],
    waterGlasses: 8,
    meals: [
      { id: 'm_b1', name: 'Breakfast', subtitle: 'Milk · Oats · Banana', category: 'Breakfast', calories: 620, protein: 28, carbs: 88, fat: 16, time: '7:45 AM', imageUrl: 'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?w=600&auto=format&fit=crop&q=80' },
      { id: 'm_l1', name: 'Lunch', subtitle: 'Roti · Dal · Paneer · Curd', category: 'Lunch', calories: 710, protein: 38, carbs: 92, fat: 22, time: '1:15 PM', imageUrl: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80' },
      { id: 'm_s1', name: 'Snacks', subtitle: 'Greek Yogurt · Honey · Berries', category: 'Snacks', calories: 510, protein: 22, carbs: 64, fat: 18, time: '4:30 PM', imageUrl: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80' },
      { id: 'm_d1', name: 'Dinner', subtitle: 'Grilled Chicken · Quinoa · Greens', category: 'Dinner', calories: 800, protein: 30, carbs: 98, fat: 22, time: '8:30 PM', imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  nutritionLogs: [
    {
      date: '2026-11-21',
      waterGlasses: 9,
      meals: [
        { id: 'm_21_1', name: 'Oatmeal with Whey & Berries', category: 'Breakfast', calories: 550, protein: 36, carbs: 75, fat: 12 },
        { id: 'm_21_2', name: 'Chicken Breast (250g) with Rice & Avocado', category: 'Lunch', calories: 850, protein: 68, carbs: 90, fat: 22 },
        { id: 'm_21_3', name: 'Greek Yogurt with Honey & Almonds', category: 'Snacks', calories: 340, protein: 26, carbs: 32, fat: 10 },
        { id: 'm_21_4', name: 'Steak with Baked Potato & Asparagus', category: 'Dinner', calories: 820, protein: 55, carbs: 62, fat: 34 }
      ]
    },
    {
      date: '2026-11-22',
      waterGlasses: 10,
      meals: [
        { id: 'm_22_1', name: '4 Whole Eggs + 2 Toast with Butter', category: 'Breakfast', calories: 620, protein: 34, carbs: 48, fat: 32 },
        { id: 'm_22_2', name: 'Turkey Sub with Provolone & Greens', category: 'Lunch', calories: 760, protein: 52, carbs: 84, fat: 24 },
        { id: 'm_22_3', name: 'Protein Bar & Banana', category: 'Snacks', calories: 320, protein: 22, carbs: 44, fat: 8 },
        { id: 'm_22_4', name: 'Grilled Salmon with Quinoa & Steamed Veggies', category: 'Dinner', calories: 690, protein: 48, carbs: 65, fat: 25 }
      ]
    },
    {
      date: '2026-11-23',
      waterGlasses: 8,
      meals: [
        { id: 'm_23_1', name: 'Protein Pancakes with Maple Syrup & Eggs', category: 'Breakfast', calories: 640, protein: 42, carbs: 80, fat: 16 },
        { id: 'm_23_2', name: 'Chicken Fried Rice with Peas & Carrots', category: 'Lunch', calories: 820, protein: 58, carbs: 95, fat: 22 },
        { id: 'm_23_3', name: 'Whey Protein Shake + Peanut Butter Rice Cakes', category: 'Snacks', calories: 410, protein: 35, carbs: 45, fat: 12 },
        { id: 'm_23_4', name: 'Ground Beef (90/10) with Jasmine Rice', category: 'Dinner', calories: 740, protein: 52, carbs: 78, fat: 24 }
      ]
    },
    {
      date: '2026-11-24',
      waterGlasses: 8,
      meals: [
        { id: 'm1', name: 'Scrambled Eggs (4 whole) with Sourdough', category: 'Breakfast', calories: 580, protein: 32, carbs: 46, fat: 28 },
        { id: 'm2', name: 'Grilled Chicken (200g) with White Rice & Olive Oil', category: 'Lunch', calories: 780, protein: 58, carbs: 88, fat: 22 },
        { id: 'm3', name: 'Whey Protein Shake (1 scoop) with Banana & Milk', category: 'Snacks', calories: 380, protein: 34, carbs: 42, fat: 6 },
        { id: 'm4', name: 'Salmon Bowl with Roasted Sweet Potato', category: 'Dinner', calories: 570, protein: 44, carbs: 54, fat: 18 }
      ]
    }
  ],
  weightLogs: [
    { id: 'w1', date: '2026-11-03', weightKg: 59.8, muscleMassKg: 53.2, bodyFatPercent: 15.0, notes: 'Starting 4-week bulk phase' },
    { id: 'w2', date: '2026-11-10', weightKg: 60.2, muscleMassKg: 53.8, bodyFatPercent: 14.8, notes: 'Strength increasing nicely' },
    { id: 'w3', date: '2026-11-17', weightKg: 60.6, muscleMassKg: 54.1, bodyFatPercent: 14.5, notes: 'Good progressive overload' },
    { id: 'w4', date: '2026-11-24', weightKg: 61.0, muscleMassKg: 54.5, bodyFatPercent: 14.2, notes: 'Up 1.2kg lean muscle mass!' }
  ],
  workoutLogs: [
    {
      id: 'wo_1',
      date: '2026-11-22',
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
    bench_press: { exerciseName: 'Barbell Bench Press', weightKg: 85, reps: 6, estimated1RM: 98, date: '2026-11-22' },
    deadlift: { exerciseName: 'Conventional Deadlift', weightKg: 140, reps: 5, estimated1RM: 158, date: '2026-11-20' },
    barbell_squat: { exerciseName: 'Barbell Squat', weightKg: 110, reps: 6, estimated1RM: 128, date: '2026-11-18' }
  },
  photos: [
    {
      id: 'photo_demo_1',
      date: '2026-11-03',
      weightKg: 59.8,
      pose: 'Front Relaxed',
      notes: 'Week 1 baseline photo. 59.8kg, 15.0% BF.',
      imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=800&auto=format&fit=crop&q=80'
    },
    {
      id: 'photo_demo_2',
      date: '2026-11-24',
      weightKg: 61.0,
      pose: 'Front Relaxed',
      notes: 'Week 4 current check-in. Up +1.2kg lean muscle mass, vascularity improving!',
      imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=80'
    }
  ],
  activityLogs: [
    {
      id: 'act_1',
      timestamp: '2026-11-24T13:45:00Z',
      date: '2026-11-24',
      type: 'nutrition',
      title: 'Logged Dinner',
      description: 'Salmon Bowl with Roasted Sweet Potato • 570 kcal (44g P)',
      icon: 'Utensils',
      badgeColor: 'purple'
    },
    {
      id: 'act_2',
      timestamp: '2026-11-24T11:30:00Z',
      date: '2026-11-24',
      type: 'weight',
      title: 'Morning Check-in Recorded',
      description: 'Bodyweight: 61.0 kg (+1.2 kg gain) • 14.2% Body Fat',
      icon: 'Scale',
      badgeColor: 'emerald'
    },
    {
      id: 'act_3',
      timestamp: '2026-11-23T18:30:00Z',
      date: '2026-11-23',
      type: 'workout',
      title: 'Completed Push Day Workout',
      description: '55 mins • 7,850 kg volume • Bench Press PR: 85kg × 6',
      icon: 'Dumbbell',
      badgeColor: 'purple'
    },
    {
      id: 'act_4',
      timestamp: '2026-11-23T09:15:00Z',
      date: '2026-11-23',
      type: 'pr',
      title: 'New Personal Record Broken!',
      description: 'Barbell Bench Press: 85 kg × 6 reps (Est 1RM: 98 kg)',
      icon: 'Trophy',
      badgeColor: 'amber'
    },
    {
      id: 'act_5',
      timestamp: '2026-11-22T14:10:00Z',
      date: '2026-11-22',
      type: 'water',
      title: 'Daily Hydration Goal Met',
      description: '8 glasses consumed (2,000 ml)',
      icon: 'Droplets',
      badgeColor: 'cyan'
    }
  ],
  todaySteps: {
    date: new Date().toISOString().split('T')[0],
    steps: 8420,
    goal: 10000,
    distanceKm: 6.3,
    caloriesBurned: 337,
    activeMinutes: 74,
    source: 'pedometer'
  },
  stepLogs: [
    { date: '2026-11-20', steps: 9420, goal: 10000, distanceKm: 7.1, caloriesBurned: 376, activeMinutes: 82 },
    { date: '2026-11-21', steps: 10850, goal: 10000, distanceKm: 8.1, caloriesBurned: 434, activeMinutes: 95 },
    { date: '2026-11-22', steps: 7920, goal: 10000, distanceKm: 5.9, caloriesBurned: 316, activeMinutes: 69 },
    { date: '2026-11-23', steps: 11400, goal: 10000, distanceKm: 8.5, caloriesBurned: 456, activeMinutes: 100 },
    { date: '2026-11-24', steps: 8750, goal: 10000, distanceKm: 6.6, caloriesBurned: 350, activeMinutes: 77 },
    { date: '2026-11-25', steps: 10240, goal: 10000, distanceKm: 7.7, caloriesBurned: 410, activeMinutes: 90 },
    { date: '2026-11-26', steps: 8420, goal: 10000, distanceKm: 6.3, caloriesBurned: 337, activeMinutes: 74 }
  ]
};
