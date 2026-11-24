import React from 'react';
import { 
  Dumbbell, 
  Flame, 
  Play, 
  BarChart2, 
  Calendar, 
  Utensils, 
  Sparkles, 
  Scale, 
  Percent, 
  ChevronRight, 
  Bell, 
  Droplets,
  ArrowUpRight,
  TrendingUp,
  TrendingDown
} from 'lucide-react';

export default function GymTrackHome({
  userProfile,
  weeklySplit,
  nutritionToday,
  aiSuggestion,
  onStartWorkout,
  onNavigateTab,
  onOpenQuickAdd
}) {
  // Current Nutrition totals
  const totalCals = nutritionToday?.meals?.reduce((s, m) => s + (m.calories || 0), 0) || 2310;
  const totalProtein = Math.round(nutritionToday?.meals?.reduce((s, m) => s + (m.protein || 0), 0)) || 138;
  const totalCarbs = Math.round(nutritionToday?.meals?.reduce((s, m) => s + (m.carbs || 0), 0)) || 260;
  const totalFat = Math.round(nutritionToday?.meals?.reduce((s, m) => s + (m.fat || 0), 0)) || 70;

  const calGoal = userProfile?.dailyCalorieGoal || 2800;
  const proteinGoal = userProfile?.dailyProteinGoal || 160;
  const carbsGoal = userProfile?.dailyCarbsGoal || 320;
  const fatGoal = userProfile?.dailyFatGoal || 90;

  // Calorie ring progress
  const calPercent = Math.min(100, Math.round((totalCals / calGoal) * 100));
  const strokeDashoffset = 283 - (283 * calPercent) / 100;

  const todaySplit = weeklySplit?.find(s => s.isToday) || weeklySplit?.[0] || { focus: 'Push', muscleGroup: 'Chest · Shoulders · Triceps' };

  return (
    <div className="space-y-5 pb-24 animate-fade-in select-none">
      
      {/* ========================================================================= */}
      {/* TOP HEADER: BRAND & NOTIFICATION */}
      {/* ========================================================================= */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-purple-600 to-violet-400 flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Dumbbell className="w-4 h-4 text-white -rotate-45" />
          </div>
          <span className="text-xl font-black tracking-tight text-white">
            Gym<span className="text-purple-400">Track</span>
          </span>
        </div>

        <button 
          className="w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white transition-colors relative"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-purple-500 ring-2 ring-slate-900"></span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* GREETING & STREAK BADGE */}
      {/* ========================================================================= */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-1.5">
            Welcome back, {userProfile?.name || 'Tarang'} <span className="text-xl">👋</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">Let's keep the streak going!</p>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-950/60 border border-purple-500/40 text-purple-300 text-xs font-bold shadow-md shadow-purple-950/50 shrink-0">
          <Flame className="w-4 h-4 text-purple-400 fill-purple-400 animate-bounce-short" />
          <span>{userProfile?.streak || 12} Day Streak</span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* HERO CARD: TODAY'S WORKOUT */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-purple-950/70 border border-purple-500/30 p-5 shadow-2xl">
        {/* Ambient background dumbbell image / lighting */}
        <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-25 pointer-events-none bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-500 via-transparent to-transparent"></div>
        <div className="absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-purple-600/20 blur-2xl pointer-events-none"></div>

        <div className="relative z-10">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            Today's Workout
          </div>
          <h2 className="text-2xl font-black text-white italic tracking-tight">
            {todaySplit.focus} Day
          </h2>
          <p className="text-xs text-slate-300 mt-0.5 mb-4">
            {todaySplit.muscleGroup || 'Chest · Shoulders · Triceps'}
          </p>

          <button
            onClick={onStartWorkout}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-500 hover:to-violet-400 text-white font-extrabold text-xs shadow-lg shadow-purple-600/30 transition-all hover:scale-[1.02] active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Start Workout</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4 QUICK ACTION TILES */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-4 gap-2.5">
        
        {/* Progress */}
        <button
          onClick={() => onNavigateTab('progress')}
          className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800/80 hover:border-purple-500/40 flex flex-col items-center justify-center text-center transition-all group active:scale-95"
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 group-hover:text-purple-400 group-hover:scale-110 transition-transform">
            <BarChart2 className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-bold text-slate-300 mt-1">Progress</span>
        </button>

        {/* My Plan */}
        <button
          onClick={() => onNavigateTab('workouts')}
          className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800/80 hover:border-purple-500/40 flex flex-col items-center justify-center text-center transition-all group active:scale-95"
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 group-hover:text-purple-400 group-hover:scale-110 transition-transform">
            <Calendar className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-bold text-slate-300 mt-1">My Plan</span>
        </button>

        {/* Nutrition */}
        <button
          onClick={() => onNavigateTab('nutrition')}
          className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800/80 hover:border-purple-500/40 flex flex-col items-center justify-center text-center transition-all group active:scale-95"
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 group-hover:text-purple-400 group-hover:scale-110 transition-transform">
            <Utensils className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-bold text-slate-300 mt-1">Nutrition</span>
        </button>

        {/* AI Suggest */}
        <button
          onClick={() => onNavigateTab('nutrition')}
          className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800/80 hover:border-purple-500/40 flex flex-col items-center justify-center text-center transition-all group active:scale-95"
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-purple-400 group-hover:scale-110 transition-transform">
            <Sparkles className="w-5 h-5 fill-purple-400/20" />
          </div>
          <span className="text-[11px] font-bold text-slate-300 mt-1">AI Suggest</span>
        </button>

      </div>

      {/* ========================================================================= */}
      {/* DAILY OVERVIEW (CALORIE RING & MACROS) */}
      {/* ========================================================================= */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800/80 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-extrabold text-white text-base">Daily Overview</h3>
          <button 
            onClick={() => onNavigateTab('nutrition')}
            className="text-xs font-bold text-slate-400 hover:text-purple-400 flex items-center gap-0.5 transition-colors"
          >
            See Details <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-5">
          {/* Circular Glowing Calorie Ring */}
          <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              {/* Background track */}
              <circle
                cx="50"
                cy="50"
                r="42"
                stroke="#1f263d"
                strokeWidth="7"
                fill="none"
              />
              {/* Animated Progress Ring */}
              <circle
                cx="50"
                cy="50"
                r="42"
                stroke="#a855f7"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="264"
                strokeDashoffset={264 - (264 * Math.min(100, (totalCals / calGoal) * 100)) / 100}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-black text-white font-mono leading-none">
                {totalCals.toLocaleString()}
              </span>
              <span className="text-[10px] font-bold text-slate-400 mt-0.5">
                / {calGoal.toLocaleString()} kcal
              </span>
            </div>
          </div>

          {/* 3 Macro Bars */}
          <div className="flex-1 space-y-3">
            {/* Protein */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-purple-500"></span> Protein
                </span>
                <span className="font-mono font-bold text-slate-300 text-[11px]">
                  {totalProtein} / {proteinGoal} g
                </span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-purple-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (totalProtein / proteinGoal) * 100)}%` }}
                ></div>
              </div>
            </div>

            {/* Carbs */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-400"></span> Carbs
                </span>
                <span className="font-mono font-bold text-slate-300 text-[11px]">
                  {totalCarbs} / {carbsGoal} g
                </span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-sky-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (totalCarbs / carbsGoal) * 100)}%` }}
                ></div>
              </div>
            </div>

            {/* Fats */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Fats
                </span>
                <span className="font-mono font-bold text-slate-300 text-[11px]">
                  {totalFat} / {fatGoal} g
                </span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (totalFat / fatGoal) * 100)}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* YOUR PROGRESS (3 METRIC CARDS) */}
      {/* ========================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-extrabold text-white text-base">Your Progress</h3>
          <span className="text-xs font-semibold text-slate-400 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 flex items-center gap-1">
            Last 4 Weeks <ChevronRight className="w-3 h-3 rotate-90" />
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {/* Weight */}
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/80 flex flex-col justify-between">
            <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 mb-2">
              <Scale className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="text-base font-black text-white font-mono leading-none">
                {userProfile?.currentWeightKg || 61.0} kg
              </div>
              <div className="text-[10px] font-bold text-emerald-400 mt-1 flex items-center">
                +{userProfile?.weightChangeKg || 1.2} kg
              </div>
            </div>
          </div>

          {/* Muscle Mass */}
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/80 flex flex-col justify-between">
            <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 mb-2">
              <Dumbbell className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="text-base font-black text-white font-mono leading-none">
                {userProfile?.muscleMassKg || 54.5} kg
              </div>
              <div className="text-[10px] font-bold text-slate-400 mt-1">
                Muscle Mass
              </div>
            </div>
          </div>

          {/* Body Fat */}
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/80 flex flex-col justify-between">
            <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 mb-2">
              <Percent className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="text-base font-black text-white font-mono leading-none">
                {userProfile?.bodyFatPercent || 14.2} %
              </div>
              <div className="text-[10px] font-bold text-emerald-400 mt-1 flex items-center">
                {userProfile?.bodyFatChangePercent || -0.8} %
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* WEEKLY SPLIT */}
      {/* ========================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-extrabold text-white text-base">Weekly Split</h3>
          <button 
            onClick={() => onNavigateTab('workouts')}
            className="text-xs font-bold text-slate-400 hover:text-purple-400 transition-colors"
          >
            Edit
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weeklySplit?.map((item, idx) => {
            const isPushActive = item.isToday || item.day === 'Mon';
            return (
              <div
                key={idx}
                className={`py-2.5 rounded-2xl flex flex-col items-center justify-center text-center transition-all ${
                  isPushActive
                    ? 'bg-purple-600 text-white font-black shadow-lg shadow-purple-600/30'
                    : 'bg-slate-900/90 border border-slate-800/80 text-slate-300'
                }`}
              >
                <span className={`text-[10px] font-medium ${isPushActive ? 'text-purple-200' : 'text-slate-500'}`}>
                  {item.day}
                </span>
                <span className="text-[11px] font-bold mt-0.5">
                  {item.focus}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* AI SUGGESTION CARD */}
      {/* ========================================================================= */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 mb-2">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 fill-purple-400" />
          <span>AI Suggestion</span>
        </div>

        <div 
          onClick={() => onNavigateTab('workouts')}
          className="p-4 rounded-3xl bg-gradient-to-r from-purple-950/60 via-purple-900/30 to-slate-900 border border-purple-500/30 shadow-lg flex items-center justify-between gap-3 cursor-pointer hover:border-purple-400/50 transition-all active:scale-[0.99]"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0 mt-0.5">
              <Dumbbell className="w-4 h-4 -rotate-45" />
            </div>
            <div>
              <h4 className="font-extrabold text-white text-sm">
                {aiSuggestion?.title || 'Add Incline Dumbbell Press'}
              </h4>
              <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                {aiSuggestion?.description || 'Based on your last 3 sessions, this can improve your upper chest activation by ~12%.'}
              </p>
            </div>
          </div>

          <ChevronRight className="w-5 h-5 text-purple-400 shrink-0" />
        </div>
      </div>

    </div>
  );
}
