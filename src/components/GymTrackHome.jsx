import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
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
  ArrowRight,
  TrendingUp,
  Eye,
  X,
  Check,
  Edit2,
  Clock,
  Smartphone,
  Sliders,
  RotateCcw,
  Plus,
  ChevronDown,
  ShieldCheck
} from 'lucide-react';
import {
  FlutterCard,
  InteractiveIconButton,
  AnimatedTribeLogo,
  AnimatedProgressRing,
  AnimatedFlameIcon,
  AnimatedDropletIcon,
  AnimatedDumbbellIcon,
  AnimatedSparkIcon,
  FLUTTER_SPRING,
  FLUTTER_BOUNCE
} from './MotionPrimitives';
import ExerciseTutorialModal from './ExerciseTutorialModal';
import StepTrackerCard from './StepTrackerCard';
import SpotifyMonitorCard from './SpotifyMonitorCard';
import AppleWatchSyncCard from './AppleWatchSyncCard';
import { EXERCISE_LIBRARY } from '../data/initialData';
import { calculateBMI, kgToLbs, lbsToKg } from '../utils/helpers';
import { 
  getLocalDateString, 
  getFormattedDate, 
  getFormattedTime, 
  getTodayDayKey, 
  syncWeeklySplitWithRealDate 
} from '../utils/dateUtils';
import { apiUpdateWater } from '../utils/apiClient';

export default function GymTrackHome({
  userProfile,
  setUserProfile,
  profiles = [],
  activeProfileId,
  onOpenProfileModal,
  accountSession = null,
  onOpenAccountModal,
  weeklySplit,
  setWeeklySplit,
  nutritionToday,
  setNutritionToday,
  nutritionLogs = [],
  setNutritionLogs,
  aiSuggestion,
  setAiSuggestion,
  workoutLogs = [],
  activityLogs = [],
  activeWorkout = null,
  todaySteps,
  setTodaySteps,
  stepLogs,
  setStepLogs,
  onOpenActivityFeed,
  onStartWorkout,
  onNavigateTab,
  onOpenQuickAdd,
  onOpenMobileModal,
  spotifyState,
  setSpotifyState,
  appleWatchData,
  setAppleWatchData,
  setWeightLogs,
  onRecordActivity
}) {
  const [selectedTutorial, setSelectedTutorial] = useState(null);
  const [showSplitEditor, setShowSplitEditor] = useState(false);
  const [showRoutinePreview, setShowRoutinePreview] = useState(false);
  const [showHeightWeightModal, setShowHeightWeightModal] = useState(false);
  const [showMacroModal, setShowMacroModal] = useState(false);
  const [tempHeight, setTempHeight] = useState(userProfile?.heightCm || 175);
  const [tempWeight, setTempWeight] = useState(userProfile?.currentWeightKg || 61.4);
  const [tempMacros, setTempMacros] = useState({
    dailyCalorieGoal: userProfile?.dailyCalorieGoal || 2850,
    dailyProteinGoal: userProfile?.dailyProteinGoal || 125,
    dailyCarbsGoal: userProfile?.dailyCarbsGoal || 380,
    dailyFatGoal: userProfile?.dailyFatGoal || 85,
    dailyWaterGoalMl: userProfile?.dailyWaterGoalMl || 3500
  });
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

  // Selected day focus synced directly with the user's weekly split schedule
  const selectedSplitItem = effectiveSplit?.find(s => s.day === selectedDay);
  const displayFocus = selectedSplitItem?.focus || 'Push';
  const displayMuscle = selectedSplitItem?.muscleGroup || 'Chest · Shoulders · Triceps';

  const activeDaySplit = {
    day: selectedDay,
    focus: displayFocus,
    muscleGroup: displayMuscle
  };

  const isViewingToday = (selectedDay === realTodayKey);

  // Sync tempSplit when weeklySplit changes
  useEffect(() => {
    if (weeklySplit) setTempSplit(weeklySplit);
  }, [weeklySplit]);

  // Current Nutrition totals (preserve 0 when user clears all meals)
  const mealsList = nutritionToday?.meals;
  const totalCals = Array.isArray(mealsList) ? mealsList.reduce((s, m) => s + (m.calories || 0), 0) : 2640;
  const totalProtein = Array.isArray(mealsList) ? Math.round(mealsList.reduce((s, m) => s + (m.protein || 0), 0)) : 118;
  const totalCarbs = Array.isArray(mealsList) ? Math.round(mealsList.reduce((s, m) => s + (m.carbs || 0), 0)) : 342;
  const totalFat = Array.isArray(mealsList) ? Math.round(mealsList.reduce((s, m) => s + (m.fat || 0), 0)) : 78;

  const calGoal = userProfile?.dailyCalorieGoal || 2850;
  const proteinGoal = userProfile?.dailyProteinGoal || 125;
  const carbsGoal = userProfile?.dailyCarbsGoal || 380;
  const fatGoal = userProfile?.dailyFatGoal || 85;
  const waterGlasses = nutritionToday?.waterGlasses || 0;
  const waterGoalMl = userProfile?.dailyWaterGoalMl || 3500;
  const totalWaterMl = waterGlasses * 250;
  const realTodayStr = getLocalDateString(clock);

  const handleQuickWater = (delta) => {
    const nextWater = Math.max(0, waterGlasses + delta);
    const updatedDay = {
      date: realTodayStr,
      waterGlasses: nextWater,
      meals: Array.isArray(mealsList) ? mealsList : []
    };
    if (setNutritionToday) setNutritionToday(updatedDay);
    if (setNutritionLogs) {
      const currentLogs = nutritionLogs || [];
      const exists = currentLogs.some(l => l.date === realTodayStr);
      const nextLogs = exists
        ? currentLogs.map(l => (l.date === realTodayStr ? updatedDay : l))
        : [updatedDay, ...currentLogs];
      setNutritionLogs(nextLogs);
    }
    apiUpdateWater(nextWater, realTodayStr).catch(() => {});
    if (onRecordActivity) {
      onRecordActivity({
        type: 'nutrition',
        date: realTodayStr,
        title: delta > 0 ? 'Logged Water on Home' : 'Adjusted Water Intake',
        description: `${nextWater * 250} ml (${nextWater} glasses)`,
        icon: 'Droplets',
        badgeColor: 'cyan'
      });
    }
  };

  const handleRefreshAiCoach = () => {
    if (!setAiSuggestion) return;
    const proteinRemaining = Math.max(0, proteinGoal - totalProtein);
    const currentStepsCount =
      typeof todaySteps === 'number'
        ? todaySteps
        : (todaySteps?.steps ?? todaySteps?.count ?? appleWatchData?.steps ?? 0);
    const stepTarget = userProfile?.dailyStepGoal || todaySteps?.goal || 10000;
    const hrAvg = appleWatchData?.avgHeartRate || 72;
    const focusMap = {
      Push: { exerciseId: 'bench_press', exercise: 'Barbell Bench Press', muscle: 'Chest & Push' },
      Pull: { exerciseId: 'deadlift', exercise: 'Barbell Deadlift', muscle: 'Back & Posterior' },
      Legs: { exerciseId: 'barbell_squat', exercise: 'Barbell Back Squat', muscle: 'Quads & Glutes' }
    };
    const rec = focusMap[displayFocus] || focusMap.Push;

    const candidates = [
      {
        priority: proteinRemaining > 25 ? 'Recovery & Fuel' : 'Progressive Overload',
        title: `${rec.exercise} Focus — ${displayFocus} Day`,
        reason:
          proteinRemaining > 25
            ? `You are ${proteinRemaining}g shy of your ${proteinGoal}g protein goal (${workoutLogs.length} sessions logged). Hit heavy compound sets then refuel.`
            : `${currentStepsCount.toLocaleString()}/${stepTarget.toLocaleString()} steps & Watch avg ${hrAvg} bpm — readiness is high for top working sets.`,
        recommendedExercise: rec.exercise,
        exerciseId: rec.exerciseId,
        actionText: `Start ${displayFocus}`
      },
      {
        priority: currentStepsCount < stepTarget * 0.7 ? 'NEAT & Cardio' : 'Strength Block',
        title: currentStepsCount < stepTarget * 0.7 ? 'Close Your Step & Active Rings' : 'Add Accessory Volume Finisher',
        reason:
          currentStepsCount < stepTarget * 0.7
            ? `${(stepTarget - currentStepsCount).toLocaleString()} steps left to reach ${stepTarget.toLocaleString()}. A brisk 15-min incline walk boosts recovery.`
            : `Macros at ${totalCals.toLocaleString()}/${calGoal.toLocaleString()} kcal with ${(totalWaterMl / 1000).toFixed(2)}L hydration. Great recovery baseline.`,
        recommendedExercise: currentStepsCount < stepTarget * 0.7 ? 'Treadmill Incline Walk' : 'Incline Dumbbell Press',
        exerciseId: currentStepsCount < stepTarget * 0.7 ? 'barbell_squat' : 'incline_db_press',
        actionText: 'Open Workout Hub'
      }
    ];
    const nextTip = candidates.find(c => c.title !== aiSuggestion?.title) || candidates[0];
    setAiSuggestion(nextTip);
  };

  const currentWeight = Number(userProfile?.currentWeightKg) || 70;
  const isImperial = userProfile?.unitSystem === 'imperial';
  const weightUnit = isImperial ? 'LBS' : 'KG';
  const displayHeaderWeight = isImperial ? Number(kgToLbs(currentWeight)).toFixed(1) : currentWeight.toFixed(1);
  const activeProfileMeta = profiles.find((p) => p.id === activeProfileId);
  const activeProfileName = userProfile?.name || activeProfileMeta?.name || 'Athlete';
  const activeProfileColor = activeProfileMeta?.avatarColor || '#ccff00';

  return (
    <div className="space-y-4 pb-24 animate-fade-in select-none text-slate-100 font-sans">
      
      {/* ========================================================================= */}
      {/* TOP HEADER: BRAND LOGO (77 TRIBE), PROFILE SWITCHER & CONTROLS */}
      {/* ========================================================================= */}
      <div className="flex items-center justify-between pt-1 gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          {/* Stylized Interactive Neon Lime 77 / Chevron Glyph */}
          <div className="flex items-center gap-1.5 shrink-0">
            <AnimatedTribeLogo size="md" onClick={() => onNavigateTab?.('home')} />
            <span className="text-lg sm:text-xl font-black tracking-widest text-white uppercase">
              TRIBE
            </span>
          </div>

          {onOpenProfileModal && (
            <InteractiveIconButton
              onClick={() => onOpenProfileModal('list')}
              className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-[#13161f] hover:bg-[#1a1e2b] border border-white/[0.08] hover:border-[#ccff00]/50 transition-all max-w-[105px] sm:max-w-[130px] min-w-0 shrink"
              title="Manage your connected Gmail profile"
            >
              {accountSession?.account?.avatarUrl ? (
                <img
                  src={accountSession.account.avatarUrl}
                  alt={activeProfileName}
                  className="w-5 h-5 rounded-full object-cover shrink-0 border border-[#ccff00]/50"
                />
              ) : (
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-black text-[9px] font-black shrink-0"
                  style={{ backgroundColor: activeProfileColor }}
                >
                  {activeProfileName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-200 truncate">{activeProfileName}</span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </InteractiveIconButton>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {onOpenAccountModal && (
            <InteractiveIconButton
              onClick={() => onOpenAccountModal(accountSession?.account ? 'send' : 'account')}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#13161f] hover:bg-[#1a1e2b] border border-white/[0.08] hover:border-[#ccff00]/60 text-[10px] sm:text-[11px] font-condensed font-black uppercase tracking-wider transition-all"
              title={accountSession?.account ? `Signed in: ${accountSession.account.gmail || accountSession.account.phone}` : 'Login with Gmail or Mobile & Daily Reports'}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#ccff00]" />
              <span className="text-slate-100">{accountSession?.account ? 'Vault' : 'Login'}</span>
            </InteractiveIconButton>
          )}

          {onOpenMobileModal && (
            <InteractiveIconButton
              onClick={onOpenMobileModal}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#13161f] hover:bg-[#1a1e2b] border border-white/[0.08] hover:border-[#ccff00]/60 text-[#ccff00] text-[10px] sm:text-[11px] font-condensed font-black uppercase tracking-wider transition-all"
              title="Download Android APK or Open Mobile QR"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#ccff00]" />
              <span>App</span>
            </InteractiveIconButton>
          )}

          <InteractiveIconButton
            onClick={onOpenActivityFeed}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#13161f] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-white transition-colors relative"
            title="Activity Log & Audit Trail"
          >
            <Bell className="w-4 h-4 text-slate-300" />
            <span className="absolute top-2 right-2 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ccff00] opacity-60" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#ccff00]" />
            </span>
          </InteractiveIconButton>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* DATE & ATHLETE WEIGHT SUBHEADING WITH LIVE HEIGHT & BMI */}
      {/* ========================================================================= */}
      <div className="pt-1">
        <div className="text-[11px] font-bold text-[#8e95a5] uppercase tracking-widest flex items-center gap-2 font-mono">
          <span>{clock.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()} · {clock.getDate()} {clock.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</span>
        </div>
        <div 
          onClick={() => {
            setTempHeight(userProfile?.heightCm || 175);
            setTempWeight(currentWeight);
            setShowHeightWeightModal(true);
          }}
          className="text-3xl sm:text-4xl font-condensed font-black text-white tracking-tight mt-0.5 flex items-baseline gap-2.5 cursor-pointer group"
          title="Click to view & update Height, Weight & BMI"
        >
          <span>{displayHeaderWeight} {weightUnit}</span>
          <span className="text-xs font-mono font-bold text-slate-500 group-hover:text-[#ccff00] transition-colors">
            · {userProfile?.heightCm || 175} CM · BMI {calculateBMI(currentWeight, userProfile?.heightCm || 175).bmi}
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* HERO SECTION: TODAY'S SESSION (FLUTTER CARD + INTERACTIVE MOTION) */}
      {/* ========================================================================= */}
      <FlutterCard interactive={false} className="min-h-[340px] flex flex-col justify-between p-6">
        {/* Cinematic dark gym athlete background */}
        <div 
          className="absolute inset-0 bg-cover bg-right sm:bg-center opacity-45 pointer-events-none mix-blend-luminosity transition-all duration-700"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=1200&auto=format&fit=crop&q=80')`
          }}
        />
        {/* Vignette gradients */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090a0d] via-[#090a0d]/65 to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090a0d] via-[#090a0d]/50 to-transparent pointer-events-none" />

        {/* Big Bold Headline */}
        <div className="relative z-10 pt-1">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="text-[11px] font-mono font-bold text-[#ccff00] uppercase tracking-widest flex items-center gap-1.5">
              <AnimatedFlameIcon className="w-3.5 h-3.5 text-[#ccff00] fill-[#ccff00]/30" />
              <span>{isViewingToday ? "TODAY'S SESSION" : `${selectedDay.toUpperCase()} SESSION`}</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300 flex items-center gap-1">
              <AnimatedDumbbellIcon className="w-3 h-3 text-[#ccff00]" active={Boolean(activeWorkout)} />
              <span>{workoutLogs.length} Sessions</span>
            </span>
          </div>
          <div className="font-condensed text-5xl sm:text-6xl font-black text-white tracking-tight uppercase leading-[0.88]">
            {isViewingToday ? (
              <>
                TODAY&apos;S<br />
                SESSION<br />
              </>
            ) : (
              <>
                {selectedDay.toUpperCase()}&apos;S<br />
                SESSION<br />
              </>
            )}
            <span className="text-[#ccff00] italic font-black text-6xl sm:text-7xl drop-shadow-[0_0_35px_rgba(204,255,0,0.45)]">
              {displayFocus.toUpperCase()}
            </span>
          </div>
          <p className="font-condensed text-xs font-bold text-[#8e95a5] uppercase tracking-widest pt-2.5">
            {displayMuscle.toUpperCase()}
          </p>
        </div>

        {/* Big Neon Lime Start Workout Button */}
        <div className="relative z-10 pt-6">
          <motion.button
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.97 }}
            transition={FLUTTER_BOUNCE}
            onClick={() => onStartWorkout(activeDaySplit)}
            className="w-full py-4 rounded-2xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-base tracking-wider uppercase transition-colors shadow-xl shadow-[#ccff00]/25 animate-neon-breath flex items-center justify-center gap-2 group"
          >
            <AnimatedDumbbellIcon className="w-5 h-5 text-black" active />
            <span>{activeWorkout ? 'RESUME WORKOUT' : 'START WORKOUT'}</span>
            <ArrowRight className="w-5 h-5 stroke-[3] group-hover:translate-x-1 transition-transform" />
          </motion.button>
        </div>
      </FlutterCard>

      {/* ========================================================================= */}
      {/* WEEKLY SPLIT TAB STRIP (SLIDING FLUTTER INDICATOR + 7 DAYS) */}
      {/* ========================================================================= */}
      <div className="space-y-2">
        <div className="grid grid-cols-7 flutter-card rounded-2xl overflow-hidden divide-x divide-white/[0.06]">
          {effectiveSplit?.slice(0, 7).map((item, idx) => {
            const isSelected = item.day === selectedDay;
            const isCompleted = item.status === 'completed';
            return (
              <motion.button
                key={item.day || idx}
                whileTap={{ scale: 0.93 }}
                onClick={() => setSelectedDay(item.day)}
                className={`py-2.5 px-0.5 flex flex-col items-center justify-center text-center transition-colors relative ${
                  isSelected
                    ? 'bg-white/[0.06] text-white'
                    : 'bg-transparent text-slate-400 hover:text-white'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="splitDayTopIndicator"
                    transition={FLUTTER_SPRING}
                    className="absolute top-0 left-0 right-0 h-[2.5px] bg-[#ccff00] shadow-[0_0_10px_#ccff00]"
                  />
                )}
                <span className="text-[9px] font-condensed font-black uppercase tracking-wider text-slate-400">
                  {item.day}
                </span>
                <span className="text-[10px] font-condensed font-black uppercase mt-0.5 flex items-center gap-0.5 text-white truncate max-w-full px-0.5">
                  <span className="truncate">{item.focus}</span>
                  {isCompleted && (
                    <Check className="w-2.5 h-2.5 text-[#ccff00] stroke-[3.5] shrink-0" />
                  )}
                </span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => {
              setTempSplit(weeklySplit || []);
              setShowSplitEditor(true);
            }}
            className="text-[11px] font-bold text-slate-400 hover:text-[#ccff00] flex items-center gap-1 transition-colors"
          >
            <Edit2 className="w-3 h-3" /> Edit 7-Day Split
          </button>
          <button
            type="button"
            onClick={() => setShowRoutinePreview(true)}
            className="text-[11px] font-bold text-[#ccff00] hover:underline flex items-center gap-1"
          >
            <Eye className="w-3 h-3" /> Preview {displayFocus} Exercises →
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* NUTRITION & MACROS CARD (ANIMATED RING + SPRING BARS) */}
      {/* ========================================================================= */}
      <FlutterCard interactive={false} className="p-5">
        <div className="grid grid-cols-12 gap-4 items-center">
          
          {/* Left: Animated KCAL Radial Ring + Target */}
          <div className="col-span-5 border-r border-white/[0.08] pr-3 flex flex-col items-start">
            <div className="flex items-center gap-2.5">
              <AnimatedProgressRing
                progress={Math.round((totalCals / Math.max(1, calGoal)) * 100)}
                size={68}
                strokeWidth={5.5}
                color="#ccff00"
              >
                <div className="text-center leading-none">
                  <div className="text-xs font-condensed font-black text-white">
                    {Math.min(199, Math.round((totalCals / Math.max(1, calGoal)) * 100))}%
                  </div>
                  <div className="text-[8px] font-mono text-slate-400">KCAL</div>
                </div>
              </AnimatedProgressRing>
              <div>
                <div className="text-[9px] font-mono font-bold text-[#8e95a5] uppercase tracking-widest">
                  TODAY
                </div>
                <div className="text-2xl font-condensed font-black text-white tracking-tight leading-none mt-0.5">
                  {totalCals.toLocaleString()}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setTempMacros({
                  dailyCalorieGoal: calGoal,
                  dailyProteinGoal: proteinGoal,
                  dailyCarbsGoal: carbsGoal,
                  dailyFatGoal: fatGoal,
                  dailyWaterGoalMl: userProfile?.dailyWaterGoalMl || 3500
                });
                setShowMacroModal(true);
              }}
              className="text-[10px] font-mono font-bold text-slate-400 hover:text-[#ccff00] uppercase mt-2.5 flex items-center gap-1 transition-colors"
              title="Edit Nutrition Targets"
            >
              <span>TARGET {calGoal.toLocaleString()}</span>
              <Sliders className="w-2.5 h-2.5 text-[#ccff00]" />
            </button>
          </div>

          {/* Right: 3 Smooth Spring Neon Macro Progress Bars */}
          <div className="col-span-7 space-y-2.5 pl-1">
            {[
              { label: 'PROTEIN', val: totalProtein, goal: proteinGoal, color: '#ccff00' },
              { label: 'CARBS', val: totalCarbs, goal: carbsGoal, color: '#22d3ee' },
              { label: 'FATS', val: totalFat, goal: fatGoal, color: '#a855f7' }
            ].map((macro) => {
              const pct = Math.min(100, Math.round((macro.val / Math.max(1, macro.goal)) * 100));
              return (
                <div key={macro.label}>
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase mb-1">
                    <span className="text-white font-mono font-bold">
                      {macro.val} / {macro.goal} G
                    </span>
                    <span className="text-slate-400 font-condensed font-bold">{macro.label}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#181a24] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: macro.color,
                        boxShadow: `0 0 10px ${macro.color}55`
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

        </div>

        {/* Quick Hydration Strip with Animated Droplet */}
        <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center">
              <AnimatedDropletIcon triggerKey={waterGlasses} className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Hydration</div>
              <div className="text-xs font-mono font-bold text-white">
                <span className="text-[#ccff00]">{(totalWaterMl / 1000).toFixed(2)}L</span> / {(waterGoalMl / 1000).toFixed(1)}L
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.85 }}
              onClick={() => handleQuickWater(-1)}
              className="w-8 h-8 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-white/[0.08] text-slate-300 font-mono font-bold text-xs transition-colors"
              title="Remove 250ml"
            >
              -
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => handleQuickWater(1)}
              className="px-3 py-1.5 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-[11px] uppercase tracking-wider flex items-center gap-1 shadow-sm"
            >
              <Plus className="w-3 h-3 stroke-[3]" /> 250ml
            </motion.button>
          </div>
        </div>
      </FlutterCard>

      {/* ========================================================================= */}
      {/* REAL-TIME STEPS COUNTER & PEDOMETER (INTEGRATED BY DEFAULT) */}
      {/* ========================================================================= */}
      <StepTrackerCard
        todaySteps={todaySteps}
        setTodaySteps={setTodaySteps}
        stepLogs={stepLogs}
        setStepLogs={setStepLogs}
        userProfile={userProfile}
        onOpenMobileModal={onOpenMobileModal}
      />

      {/* ========================================================================= */}
      {/* CONNECTED ECOSYSTEM: SPOTIFY LIVE MONITOR & APPLE WATCH VITALS */}
      {/* ========================================================================= */}
      <SpotifyMonitorCard
        spotifyState={spotifyState}
        setSpotifyState={setSpotifyState}
        onRecordActivity={onRecordActivity}
        compact
      />

      <AppleWatchSyncCard
        appleWatchData={appleWatchData}
        setAppleWatchData={setAppleWatchData}
        todaySteps={todaySteps}
        setTodaySteps={setTodaySteps}
        stepLogs={stepLogs}
        setStepLogs={setStepLogs}
        userProfile={userProfile}
        setWeightLogs={setWeightLogs}
        setUserProfile={setUserProfile}
        onRecordActivity={onRecordActivity}
        compact
      />

      {/* ========================================================================= */}
      {/* AI TRAINING COACH SUGGESTION CARD */}
      {/* ========================================================================= */}
      {aiSuggestion && (
        <FlutterCard interactive={false} className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-[#ccff00]/15 border border-[#ccff00]/30 flex items-center justify-center">
                <AnimatedSparkIcon className="w-3.5 h-3.5 text-[#ccff00]" />
              </div>
              <div>
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ccff00]">
                  AI Coach • {aiSuggestion.priority || 'Smart Adaptation'}
                </div>
                <h3 className="text-xs font-black text-white">{aiSuggestion.title}</h3>
              </div>
            </div>
            {setAiSuggestion && (
              <InteractiveIconButton
                onClick={handleRefreshAiCoach}
                className="p-1.5 rounded-lg bg-[#14161f] hover:bg-[#1a1e2b] border border-white/[0.08] text-slate-400 hover:text-[#ccff00] transition-colors"
                title="Refresh AI Coach Recommendation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </InteractiveIconButton>
            )}
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            {aiSuggestion.reason || aiSuggestion.description}
          </p>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const targetId = aiSuggestion.exerciseId || 'incline_db_press';
                const ex = EXERCISE_LIBRARY.find(e => e.id === targetId);
                if (ex) setSelectedTutorial(ex);
              }}
              className="text-[11px] font-bold text-slate-300 hover:text-[#ccff00] flex items-center gap-1 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[#ccff00]" />
              <span>{aiSuggestion.recommendedExercise || 'Form Tutorial'}</span>
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onStartWorkout(activeDaySplit)}
              className="px-3 py-1.5 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-[11px] uppercase tracking-wider flex items-center gap-1"
            >
              <Play className="w-3 h-3 fill-black" />
              <span>{aiSuggestion.actionText || 'Start Now'}</span>
            </motion.button>
          </div>
        </FlutterCard>
      )}

      {/* ========================================================================= */}
      {/* FOOD LOG SECTION (WITH DISH THUMBNAILS) */}
      {/* ========================================================================= */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-condensed font-black uppercase tracking-widest text-white">
            FOOD LOG
          </h3>
          <button
            onClick={() => onNavigateTab('nutrition')}
            className="text-[11px] font-condensed font-bold uppercase tracking-wider text-slate-400 hover:text-[#ccff00] flex items-center gap-1 transition-colors"
          >
            <span>VIEW ALL</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Meal cards with visual photos */}
        <div className="space-y-2.5">
          {nutritionToday?.meals?.slice(0, 2).map((meal) => {
            const defaultThumb = meal.category === 'Breakfast'
              ? 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80'
              : 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80';
            const resolvedImage = meal.imageUrl && !meal.imageUrl.includes('1517673132405')
              ? meal.imageUrl
              : defaultThumb;
            const subtitle = meal.subtitle || (meal.category === 'Breakfast' ? 'Milk · Oats · Banana' : 'Roti · Dal · Paneer · Curd');

            return (
              <motion.div
                key={meal.id}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigateTab('nutrition')}
                className="p-3.5 rounded-2xl flutter-card hover:border-[#ccff00]/40 flex items-center justify-between gap-3 cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#1c202a] shrink-0 border border-[#232733] flex items-center justify-center">
                    <img 
                      src={resolvedImage}
                      alt={meal.name}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">
                      {meal.name}
                    </h4>
                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                      {subtitle}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-black text-white font-mono">
                    {meal.calories} <span className="text-[10px] text-slate-400">KCAL</span>
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* EXERCISES & VIDEO PREVIEW MODAL */}
      {/* ========================================================================= */}
      {showRoutinePreview && (
        <div 
          onClick={() => setShowRoutinePreview(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0e1015] border border-[#232733] rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-scale-up"
          >
            <div className="p-4 bg-[#141720] border-b border-[#232733] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-[#ccff00] tracking-wider">
                  Workout Tutorials & Biomechanics
                </span>
                <h3 className="text-lg font-black text-white uppercase tracking-tight">
                  {activeDaySplit.focus} Day Routine
                </h3>
              </div>
              <button 
                onClick={() => setShowRoutinePreview(false)}
                className="w-8 h-8 rounded-full bg-[#1f2430] hover:bg-[#282e3d] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {(activeDaySplit.focus === 'Pull'
                ? ['deadlift', 'lat_pulldown', 'barbell_row', 'pullups', 'barbell_curl']
                : activeDaySplit.focus === 'Legs'
                ? ['barbell_squat', 'romanian_deadlift', 'leg_press', 'leg_extension', 'standing_calf_raise']
                : ['bench_press', 'incline_db_press', 'overhead_press', 'lateral_raises', 'tricep_rope_pushdown']
              ).map((exId, idx) => {
                const ex = EXERCISE_LIBRARY.find(e => e.id === exId) || { name: exId, muscle: 'Muscle' };
                return (
                  <div 
                    key={exId}
                    onClick={() => setSelectedTutorial(ex)}
                    className="p-3 rounded-2xl bg-[#141720] border border-[#232733] hover:border-[#ccff00]/40 flex items-center justify-between gap-3 cursor-pointer group transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-950 shrink-0">
                        <img 
                          src={ex.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80'} 
                          alt={ex.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <Play className="w-3.5 h-3.5 text-white fill-white ml-0.5" />
                        </div>
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-white group-hover:text-[#ccff00] transition-colors uppercase">
                          {ex.name}
                        </h4>
                        <span className="text-[10px] text-slate-400 font-bold uppercase">{ex.muscle} • {ex.equipment}</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-black uppercase text-[#ccff00] bg-[#ccff00]/10 border border-[#ccff00]/20 px-2 py-0.5 rounded-full">
                      Watch Video
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-[#141720] border-t border-[#232733] flex items-center justify-between">
              <button
                onClick={() => setShowRoutinePreview(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowRoutinePreview(false);
                  onStartWorkout(activeDaySplit);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#ccff00] text-black font-black text-xs uppercase"
              >
                Start This Workout →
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
        />
      )}

      {/* Split Editor Modal */}
      {showSplitEditor && (
        <div 
          onClick={() => setShowSplitEditor(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0e1015] border border-[#232733] rounded-3xl p-5 shadow-2xl animate-scale-up space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#232733]">
              <h3 className="font-black text-white text-base uppercase">Customize Weekly Training Split</h3>
              <button 
                onClick={() => setShowSplitEditor(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {tempSplit.map((item, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-[#141720] border border-[#232733] flex items-center justify-between gap-3">
                  <span className="font-black text-sm text-white font-mono w-12">{item.day}</span>
                  <input
                    type="text"
                    value={item.focus}
                    onChange={(e) => {
                      const updated = [...tempSplit];
                      updated[idx].focus = e.target.value;
                      setTempSplit(updated);
                    }}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold focus:border-[#ccff00] focus:outline-none"
                    placeholder="Focus (e.g. Push, Pull, Legs)"
                  />
                  <input
                    type="text"
                    value={item.muscleGroup}
                    onChange={(e) => {
                      const updated = [...tempSplit];
                      updated[idx].muscleGroup = e.target.value;
                      setTempSplit(updated);
                    }}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:border-[#ccff00] focus:outline-none"
                    placeholder="Muscle groups"
                  />
                </div>
              ))}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setShowSplitEditor(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setWeeklySplit(tempSplit);
                  setShowSplitEditor(false);
                }}
                className="px-5 py-2 rounded-xl bg-[#ccff00] text-black font-black text-xs uppercase"
              >
                Save Split
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* QUICK MODAL: UPDATE HEIGHT, WEIGHT & RECALCULATE BMI */}
      {/* ========================================================================= */}
      {showHeightWeightModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0c0d12] border border-[#232734] rounded-3xl p-6 max-w-sm w-full shadow-2xl relative">
            <button
              onClick={() => setShowHeightWeightModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="flex items-center gap-2 mb-1">
              <Scale className="w-5 h-5 text-[#ccff00]" />
              <h3 className="text-xl font-condensed font-black text-white uppercase tracking-wider">
                Height, Weight & BMI
              </h3>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Update your body metrics below. BMI recalculates automatically.
            </p>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase text-[#ccff00] mb-1">
                    Height (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={tempHeight}
                    onChange={(e) => setTempHeight(parseFloat(e.target.value) || 0)}
                    className="w-full text-center font-mono font-bold text-xl text-white py-2.5 rounded-xl bg-[#14161f] border border-[#ccff00]/40 focus:border-[#ccff00] focus:outline-none"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={tempWeight}
                    onChange={(e) => setTempWeight(parseFloat(e.target.value) || 0)}
                    className="w-full text-center font-mono font-bold text-xl text-white py-2.5 rounded-xl bg-[#14161f] border border-[#232734] focus:border-[#ccff00] focus:outline-none"
                  />
                </div>
              </div>

              {/* Dynamic Live BMI Preview */}
              {(() => {
                const bmiData = calculateBMI(tempWeight, tempHeight);
                return (
                  <div className="p-3.5 rounded-2xl bg-[#14161f] border border-[#232734] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Calculated BMI</span>
                      <div className="text-3xl font-condensed font-black text-white leading-none mt-0.5">
                        {bmiData.bmi} <span className={`text-xs font-bold ${bmiData.color}`}>• {bmiData.category}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono text-slate-500 block">
                        Formula: kg / m²
                      </span>
                      <span className="text-[11px] font-mono font-bold text-[#ccff00]">
                        {tempWeight} kg / {((tempHeight || 175) / 100).toFixed(2)} m
                      </span>
                    </div>
                  </div>
                );
              })()}

              <button
                onClick={() => {
                  if (tempHeight > 0 && tempWeight > 0) {
                    const prevWeight = userProfile?.currentWeightKg;
                    if (setUserProfile) {
                      setUserProfile(prev => ({
                        ...prev,
                        heightCm: tempHeight,
                        currentWeightKg: tempWeight
                      }));
                    }
                    if (setWeightLogs && tempWeight !== prevWeight) {
                      const todayStr = getLocalDateString();
                      setWeightLogs(prev => [
                        ...(prev || []).filter(w => w.date !== todayStr),
                        { id: `w_${todayStr}_${Date.now()}`, date: todayStr, weightKg: Number(tempWeight.toFixed(1)), notes: 'Updated from Home' }
                      ]);
                    }
                    if (onRecordActivity && tempWeight !== prevWeight) {
                      onRecordActivity({
                        type: 'weight',
                        date: getLocalDateString(),
                        title: 'Updated Body Metrics',
                        description: `${tempWeight} kg • ${tempHeight} cm`,
                        icon: 'Scale',
                        badgeColor: 'lime'
                      });
                    }
                    setShowHeightWeightModal(false);
                  }
                }}
                className="w-full py-3.5 rounded-2xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-sm tracking-wider uppercase transition-all shadow-lg shadow-[#ccff00]/25"
              >
                Save & Update Metrics
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Edit Macros & Nutrition Targets Modal */}
      {showMacroModal && (
        <div
          onClick={() => setShowMacroModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0c0d12] border border-[#232734] rounded-3xl p-6 max-w-sm w-full shadow-2xl relative space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#1a1d26]">
              <h3 className="text-lg font-condensed font-black text-white uppercase tracking-wider">
                Edit Nutrition Targets
              </h3>
              <button
                type="button"
                onClick={() => setShowMacroModal(false)}
                className="w-8 h-8 rounded-full bg-[#14161f] text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#ccff00] mb-1">Calories (kcal)</label>
                <input
                  type="number"
                  value={tempMacros.dailyCalorieGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyCalorieGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">Protein (g)</label>
                <input
                  type="number"
                  value={tempMacros.dailyProteinGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyProteinGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">Carbs (g)</label>
                <input
                  type="number"
                  value={tempMacros.dailyCarbsGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyCarbsGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">Fats (g)</label>
                <input
                  type="number"
                  value={tempMacros.dailyFatGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyFatGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-mono font-bold uppercase text-cyan-400 mb-1">Water Goal (ml)</label>
                <input
                  type="number"
                  step="250"
                  value={tempMacros.dailyWaterGoalMl}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyWaterGoalMl: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (setUserProfile) {
                  setUserProfile(prev => ({ ...prev, ...tempMacros }));
                }
                if (onRecordActivity) {
                  onRecordActivity({
                    type: 'nutrition',
                    date: getLocalDateString(),
                    title: 'Updated Nutrition Targets',
                    description: `${tempMacros.dailyCalorieGoal} kcal • ${tempMacros.dailyProteinGoal}g P • ${tempMacros.dailyCarbsGoal}g C`,
                    icon: 'Sparkles',
                    badgeColor: 'lime'
                  });
                }
                setShowMacroModal(false);
              }}
              className="w-full py-3 rounded-2xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-sm uppercase tracking-wider"
            >
              Save Nutrition Targets
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
