import React, { useState, useEffect, useMemo } from 'react';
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
  TrendingDown,
  Eye,
  X,
  Check,
  Edit2,
  Clock
} from 'lucide-react';
import ExerciseTutorialModal from './ExerciseTutorialModal';
import { EXERCISE_LIBRARY } from '../data/initialData';
import { 
  getLocalDateString, 
  getFormattedDate, 
  getFormattedTime, 
  getTodayDayKey, 
  syncWeeklySplitWithRealDate 
} from '../utils/dateUtils';

export default function GymTrackHome({
  userProfile,
  weeklySplit,
  setWeeklySplit,
  nutritionToday,
  aiSuggestion,
  activityLogs = [],
  onOpenActivityFeed,
  onStartWorkout,
  onNavigateTab,
  onOpenQuickAdd
}) {
  const [selectedTutorial, setSelectedTutorial] = useState(null);
  const [showSplitEditor, setShowSplitEditor] = useState(false);
  const [showRoutinePreview, setShowRoutinePreview] = useState(false);
  const [tempSplit, setTempSplit] = useState(weeklySplit || []);

  // Live real-time clock synced every second
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const realTodayKey = getTodayDayKey(clock);
  const [selectedDay, setSelectedDay] = useState(realTodayKey);

  // Sync selected day whenever real day changes
  useEffect(() => {
    setSelectedDay(realTodayKey);
  }, [realTodayKey]);

  // Synchronize weekly split dynamically with real current day
  const effectiveSplit = useMemo(() => {
    return syncWeeklySplitWithRealDate(weeklySplit, clock);
  }, [weeklySplit, clock]);

  // Active workout focus based on selected day or today's real day
  const activeDaySplit = effectiveSplit?.find(s => s.day === selectedDay) || 
    effectiveSplit?.find(s => s.isToday) || 
    effectiveSplit?.[0] || { 
      day: realTodayKey, 
      focus: 'Pull', 
      muscleGroup: 'Back · Biceps · Rear Delts' 
    };

  const isViewingToday = (selectedDay === realTodayKey);

  // Sync tempSplit when weeklySplit changes
  useEffect(() => {
    if (weeklySplit) setTempSplit(weeklySplit);
  }, [weeklySplit]);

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

  const todaySplit = activeDaySplit;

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
          onClick={onOpenActivityFeed}
          className="w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white transition-colors relative group"
          title="Activity Log & Audit Trail"
        >
          <Bell className="w-4 h-4 text-purple-400 group-hover:scale-110 transition-transform" />
          <span className="absolute top-2 right-2 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-2 ring-slate-900"></span>
          </span>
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
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className="text-xs font-semibold text-purple-300 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-purple-400" />
              {getFormattedDate(clock)}
            </span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1.5 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              {getFormattedTime(clock, true)}
            </span>
          </div>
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
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>{isViewingToday ? "Today's Workout" : `${activeDaySplit.day}'s Workout`}</span>
            {isViewingToday ? (
              <span className="text-[10px] text-purple-300 bg-purple-950/90 border border-purple-500/40 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Scheduled for Today ({activeDaySplit.day})
              </span>
            ) : (
              <button 
                onClick={() => setSelectedDay(realTodayKey)}
                className="text-[10px] text-purple-400 hover:underline font-bold"
              >
                ← Back to Today ({realTodayKey})
              </button>
            )}
          </div>
          <h2 className="text-2xl font-black text-white italic tracking-tight">
            {activeDaySplit.focus} Day
          </h2>
          <p className="text-xs text-slate-300 mt-0.5 mb-4">
            {activeDaySplit.muscleGroup || 'Chest · Shoulders · Triceps'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onStartWorkout(activeDaySplit)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-500 hover:to-violet-400 text-white font-extrabold text-xs shadow-lg shadow-purple-600/30 transition-all hover:scale-[1.02] active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Start Workout</span>
            </button>

            <button
              onClick={() => setShowRoutinePreview(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-bold transition-all hover:scale-[1.02] active:scale-95"
              title="Preview exercises, photos & video tutorials"
            >
              <Eye className="w-3.5 h-3.5 text-purple-400" />
              <span>Exercises & Videos</span>
            </button>
          </div>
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
            onClick={() => {
              setTempSplit(weeklySplit || []);
              setShowSplitEditor(true);
            }}
            className="text-xs font-bold text-slate-400 hover:text-purple-400 flex items-center gap-1 transition-colors"
          >
            <Edit2 className="w-3 h-3" />
            <span>Edit</span>
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {effectiveSplit?.map((item, idx) => {
            const isRealToday = item.day === realTodayKey;
            const isSelected = item.day === selectedDay;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedDay(item.day)}
                className={`py-2.5 rounded-2xl flex flex-col items-center justify-center text-center transition-all relative cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-purple-600 text-white font-black shadow-lg shadow-purple-600/40 ring-2 ring-purple-400'
                    : isRealToday
                    ? 'bg-purple-950/70 border border-purple-500/50 text-purple-200'
                    : 'bg-slate-900/90 border border-slate-800/80 text-slate-300 hover:border-slate-700'
                }`}
                title={`Click to preview ${item.day}'s ${item.focus} Day routine`}
              >
                {isRealToday && (
                  <span className="absolute -top-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-900 animate-pulse"></span>
                )}
                <span className={`text-[10px] font-medium ${isSelected ? 'text-purple-200' : isRealToday ? 'text-purple-400 font-bold' : 'text-slate-500'}`}>
                  {item.day}
                </span>
                <span className="text-[11px] font-bold mt-0.5">
                  {item.focus}
                </span>
              </button>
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
          onClick={() => {
            const ex = EXERCISE_LIBRARY.find(e => e.id === 'incline_db_press') || EXERCISE_LIBRARY[1];
            setSelectedTutorial(ex);
          }}
          className="p-4 rounded-3xl bg-gradient-to-r from-purple-950/60 via-purple-900/30 to-slate-900 border border-purple-500/30 shadow-lg flex items-center justify-between gap-3 cursor-pointer hover:border-purple-400/50 transition-all active:scale-[0.99] group"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0 mt-0.5 group-hover:scale-110 transition-transform">
              <Dumbbell className="w-4 h-4 -rotate-45" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-extrabold text-white text-sm">
                  {aiSuggestion?.title || 'Add Incline Dumbbell Press'}
                </h4>
                <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                  Tutorial
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                {aiSuggestion?.description || 'Based on your last 3 sessions, this can improve your upper chest activation by ~12%.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs font-bold text-purple-400 shrink-0">
            <Play className="w-3.5 h-3.5 fill-current" />
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TODAY'S ROUTINE EXERCISES & VIDEO PREVIEW MODAL */}
      {/* ========================================================================= */}
      {showRoutinePreview && (
        <div 
          onClick={() => setShowRoutinePreview(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0e111a] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-scale-up"
          >
            {/* Modal Header */}
            <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-purple-400 tracking-wider">
                  Workout Preview & Tutorials
                </span>
                <h3 className="text-lg font-black text-white italic">
                  {todaySplit.focus} Day Routine
                </h3>
              </div>
              <button 
                onClick={() => setShowRoutinePreview(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Exercises List with Visual Thumbnails */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <p className="text-xs text-slate-400">
                Tap on any exercise to watch the HD form demonstration video and biomechanical cues:
              </p>

              {(todaySplit.focus === 'Push' 
                ? ['bench_press', 'incline_db_press', 'overhead_press', 'lateral_raises', 'tricep_rope_pushdown']
                : todaySplit.focus === 'Pull'
                ? ['deadlift', 'lat_pulldown', 'barbell_row', 'pullups', 'barbell_curl']
                : todaySplit.focus === 'Legs'
                ? ['barbell_squat', 'romanian_deadlift', 'leg_press', 'leg_extension', 'standing_calf_raise']
                : ['bench_press', 'lat_pulldown', 'barbell_squat', 'overhead_press', 'hanging_leg_raise']
              ).map((exId, idx) => {
                const ex = EXERCISE_LIBRARY.find(e => e.id === exId) || { name: exId, muscle: 'Muscle' };
                return (
                  <div 
                    key={exId}
                    onClick={() => setSelectedTutorial(ex)}
                    className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-purple-500/40 flex items-center justify-between gap-3 cursor-pointer group transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-950 shrink-0">
                        <img 
                          src={ex.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80'} 
                          alt={ex.name} 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300 opacity-80" 
                        />
                        <div className="absolute inset-0 bg-black/30 group-hover:bg-purple-900/40 flex items-center justify-center transition-colors">
                          <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full bg-slate-800 text-[10px] font-mono font-bold text-slate-400 flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <h4 className="text-xs sm:text-sm font-extrabold text-white group-hover:text-purple-300 transition-colors">
                            {ex.name}
                          </h4>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          <span className="text-purple-400 font-semibold">{ex.muscle}</span>
                          <span>•</span>
                          <span>{ex.equipment}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-xs font-bold text-purple-400 shrink-0 px-2.5 py-1 rounded-xl bg-purple-500/10 border border-purple-500/20 group-hover:bg-purple-500/20">
                      <Play className="w-3 h-3 fill-current" />
                      <span className="hidden sm:inline">Watch</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between gap-3">
              <button
                onClick={() => setShowRoutinePreview(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowRoutinePreview(false);
                  onStartWorkout();
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-500 hover:to-violet-400 text-white font-extrabold text-xs shadow-lg shadow-purple-600/30"
              >
                <Play className="w-4 h-4 fill-white" /> Start Workout Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* WEEKLY SPLIT INTERACTIVE EDITOR MODAL */}
      {/* ========================================================================= */}
      {showSplitEditor && (
        <div 
          onClick={() => setShowSplitEditor(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0e111a] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-scale-up"
          >
            {/* Header */}
            <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-purple-400 tracking-wider">
                  Schedule Configuration
                </span>
                <h3 className="text-lg font-black text-white italic">
                  Customize Weekly Split
                </h3>
              </div>
              <button 
                onClick={() => setShowSplitEditor(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Split Day Rows */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <p className="text-xs text-slate-400 mb-2">
                Configure your training split for each day of the week and select which day is active today:
              </p>

              {tempSplit.map((item, idx) => (
                <div 
                  key={item.day || idx}
                  className={`p-3 rounded-2xl border transition-all ${
                    item.isToday 
                      ? 'bg-purple-950/40 border-purple-500/50' 
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-xl bg-slate-800 text-xs font-black text-white font-mono">
                        {item.day}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = tempSplit.map((d, i) => ({
                            ...d,
                            isToday: i === idx
                          }));
                          setTempSplit(updated);
                        }}
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                          item.isToday
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {item.isToday ? '● Today' : 'Set Today'}
                      </button>
                    </div>

                    <select
                      value={item.focus}
                      onChange={(e) => {
                        const newFocus = e.target.value;
                        const defaultMuscles = {
                          Push: 'Chest · Shoulders · Triceps',
                          Pull: 'Back · Biceps · Rear Delts',
                          Legs: 'Quads · Hamstrings · Calves',
                          Rest: 'Active Recovery · Mobility',
                          Upper: 'Upper Body Power',
                          Lower: 'Lower Body Strength',
                          Core: 'Abdominals · Core Stability',
                          'Full Body': 'Total Body Compound Lifts'
                        };
                        const updated = tempSplit.map((d, i) => {
                          if (i !== idx) return d;
                          return {
                            ...d,
                            focus: newFocus,
                            muscleGroup: defaultMuscles[newFocus] || d.muscleGroup
                          };
                        });
                        setTempSplit(updated);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white font-bold focus:border-purple-500 focus:outline-none"
                    >
                      {['Push', 'Pull', 'Legs', 'Rest', 'Upper', 'Lower', 'Core', 'Full Body'].map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={item.muscleGroup || ''}
                    placeholder="Muscles focused (e.g. Chest · Delts)"
                    onChange={(e) => {
                      const updated = tempSplit.map((d, i) => {
                        if (i !== idx) return d;
                        return { ...d, muscleGroup: e.target.value };
                      });
                      setTempSplit(updated);
                    }}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200 focus:border-purple-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between gap-3">
              <button
                onClick={() => setShowSplitEditor(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                Cancel
              </button>

              <button
                onClick={async () => {
                  if (setWeeklySplit) setWeeklySplit(tempSplit);
                  setShowSplitEditor(false);
                  try {
                    await fetch('/api/weekly-split', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ weeklySplit: tempSplit })
                    });
                  } catch (e) {
                    console.log('Local save only:', e);
                  }
                }}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-500 hover:to-violet-400 text-white font-extrabold text-xs shadow-lg shadow-purple-600/30"
              >
                <Check className="w-4 h-4" /> Save Split
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tutorial Video Modal */}
      {selectedTutorial && (
        <ExerciseTutorialModal
          exercise={selectedTutorial}
          onClose={() => setSelectedTutorial(null)}
          onAddToWorkout={onStartWorkout}
        />
      )}

    </div>
  );
}
