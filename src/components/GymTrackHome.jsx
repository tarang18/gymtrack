import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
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
  ShieldCheck,
  Mail,
  Sun,
  Moon
} from 'lucide-react';
import { useAppTheme } from '../utils/theme';
import {
  FlutterCard,
  InteractiveIconButton,
  AnimatedTribeLogo,
  AnimatedProgressRing,
  AnimatedDropletIcon,
  AnimatedDumbbellIcon,
  AnimatedCounter,
  FLUTTER_SPRING,
  FLUTTER_BOUNCE
} from './MotionPrimitives';
import { showSunriseToast, launchSunriseConfetti } from '../utils/celebrate';
const ExerciseTutorialModal = lazy(() => import('./ExerciseTutorialModal'));

function LiveHeaderClock() {
  const [timeStr, setTimeStr] = useState(() => new Date().toTimeString().slice(0, 5));

  useEffect(() => {
    const syncTime = () => {
      if (document.visibilityState === 'hidden') return;
      const next = new Date().toTimeString().slice(0, 5);
      setTimeStr((prev) => (prev === next ? prev : next));
    };
    const timer = setInterval(syncTime, 10000);
    document.addEventListener('visibilitychange', syncTime);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', syncTime);
    };
  }, []);

  return (
    <span className="bg-[#16151a] text-white rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5 font-mono text-[10.5px] sm:text-[11px] font-bold shrink-0">
      {timeStr}
    </span>
  );
}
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
  const [selectedMacro, setSelectedMacro] = useState(null);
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

  useEffect(() => {
    if (!showRoutinePreview && !showSplitEditor && !showHeightWeightModal && !showMacroModal) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowRoutinePreview(false);
        setShowSplitEditor(false);
        setShowHeightWeightModal(false);
        setShowMacroModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showRoutinePreview, showSplitEditor, showHeightWeightModal, showMacroModal]);

  // Check date rollover only once per minute or when app returns to foreground (avoids 1Hz full-Home re-renders!)
  const [realTodayKey, setRealTodayKey] = useState(() => getTodayDayKey(new Date()));

  useEffect(() => {
    const syncDay = () => {
      if (document.visibilityState === 'hidden') return;
      const nextDay = getTodayDayKey(new Date());
      setRealTodayKey((prev) => (prev === nextDay ? prev : nextDay));
    };
    const timer = setInterval(syncDay, 60000);
    document.addEventListener('visibilitychange', syncDay);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', syncDay);
    };
  }, []);

  const [selectedDay, setSelectedDay] = useState(realTodayKey);

  // Sync selected day whenever real day changes
  useEffect(() => {
    setSelectedDay(realTodayKey);
  }, [realTodayKey]);

  // Synchronize weekly split dynamically only when split or calendar day changes
  const effectiveSplit = useMemo(() => {
    return syncWeeklySplitWithRealDate(weeklySplit, new Date());
  }, [weeklySplit, realTodayKey]);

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
  const realTodayStr = getLocalDateString(new Date());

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
    apiUpdateWater(delta, realTodayStr, nextWater).catch(() => {});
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
  const activeProfileColor = activeProfileMeta?.avatarColor || '#ff5a1f';
  const hourNow = new Date().getHours();
  const greetingLine = hourNow < 12 ? 'Good morning,' : hourNow < 17 ? 'Good afternoon,' : 'Good evening,';
  const currentStepsNum =
    typeof todaySteps === 'number'
      ? todaySteps
      : (todaySteps?.steps ?? todaySteps?.count ?? appleWatchData?.steps ?? 0);
  const stepGoalNum = todaySteps?.goal || userProfile?.dailyStepGoal || 10000;
  const streakNum = Number(userProfile?.streak || 1);
  const glassTargetCount = Math.min(10, Math.max(6, Math.round((waterGoalMl || 3000) / 350)));
  const { isDark, isAuto, toggleTheme } = useAppTheme();

  return (
    <div className="space-y-3.5 pb-24 animate-fade-in select-none text-[#16151a] font-['Archivo',sans-serif]">
      
      {/* TOP HEADER: TRIBE.ENERGY + CLOCK PILL + PROFILE */}
      <header className="flex items-center justify-between pt-2 pb-1 gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          <div
            onClick={() => onNavigateTab?.('home')}
            className="flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <AnimatedTribeLogo size="md" />
            <span className="font-black text-[15px] sm:text-[18px] tracking-[-0.03em] text-[#16151a] whitespace-nowrap">
              TRIBE<b className="text-[#ff5a1f]">.</b><span className="hidden sm:inline">ENERGY</span>
            </span>
          </div>

          {onOpenProfileModal && (
            <InteractiveIconButton
              onClick={() => onOpenProfileModal('list')}
              className="flex items-center gap-1 pl-1 pr-2 sm:pr-2.5 py-0.5 sm:py-1 rounded-full bg-white hover:bg-[#faf5ee] border border-[#efe8dc] shadow-sm transition-colors max-w-[116px] sm:max-w-[140px] min-w-0 shrink overflow-hidden"
              title="Account & profiles"
            >
              {accountSession?.account?.avatarUrl ? (
                <img
                  src={accountSession.account.avatarUrl}
                  alt={activeProfileName}
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              ) : (
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-black shrink-0"
                  style={{ backgroundColor: activeProfileColor }}
                >
                  {activeProfileName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden min-[360px]:inline text-[11px] sm:text-xs font-bold text-[#16151a] truncate">
                {activeProfileName.split(' ')[0]}
              </span>
              <ChevronDown className="w-3 h-3 text-[#8a8578] shrink-0" />
            </InteractiveIconButton>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <LiveHeaderClock />
          <InteractiveIconButton
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => {
              const nextIsDark = !isDark;
              toggleTheme();
              showSunriseToast(nextIsDark ? 'Night Ember Dark Mode' : 'Sunrise Light Mode');
            }}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white hover:bg-[#faf5ee] border border-[#efe8dc] shadow-sm flex items-center justify-center text-[#16151a] transition-colors"
            title={isAuto ? 'Auto-Synced with Phone (Tap to override)' : isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ffd23f]" /> : <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#16151a]" />}
            {isAuto && (
              <span
                className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff5a1f] border-2 border-white"
                title="Auto-synced with phone theme"
              />
            )}
          </InteractiveIconButton>
          {onOpenAccountModal && (
            <InteractiveIconButton
              onClick={() => onOpenAccountModal(accountSession?.account ? 'send' : 'account')}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white hover:bg-[#faf5ee] border border-[#efe8dc] shadow-sm flex items-center justify-center text-[#16151a] transition-colors"
              title={accountSession?.account ? `Signed in: ${accountSession.account.gmail || accountSession.account.phone}` : 'Account & Daily Reports'}
            >
              <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </InteractiveIconButton>
          )}

          <InteractiveIconButton
            onClick={onOpenActivityFeed}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white hover:bg-[#faf5ee] border border-[#efe8dc] shadow-sm flex items-center justify-center text-[#16151a] transition-colors relative"
            title="Recent activity"
          >
            <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </InteractiveIconButton>
        </div>
      </header>

      {/* DISPLAY HERO GREETING + DATE / WEIGHT SUBTITLE */}
      <div className="pt-1">
        <h1 className="font-black text-[clamp(1.95rem,9vw,2.85rem)] leading-[0.98] tracking-[-0.03em] uppercase text-[#16151a] break-words">
          {greetingLine}<br />
          <span className="text-[#ff5a1f]">{activeProfileName.split(' ')[0]}.</span>
        </h1>
        <div
          onClick={() => {
            setTempHeight(userProfile?.heightCm || 175);
            setTempWeight(currentWeight);
            setShowHeightWeightModal(true);
          }}
          className="font-mono text-[10.5px] tracking-[0.12em] text-[#8a8578] uppercase font-bold mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 cursor-pointer hover:text-[#ff5a1f] transition-colors"
          title="Tap to update weight & height"
        >
          <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', day: '2-digit', month: 'short' })}</span>
          <span>·</span>
          <span className="text-[#16151a]">{displayHeaderWeight} {weightUnit.toLowerCase()}</span>
          <span>·</span>
          <span>BMI {calculateBMI(currentWeight, userProfile?.heightCm || 175).bmi}</span>
        </div>
      </div>

      {/* STREAK FLAME CARD */}
      <FlutterCard interactive accent="coral" onClick={() => onNavigateTab?.('progress')} className="p-4 sm:p-5">
        <div
          className="absolute -right-8 -top-8 w-32 h-32 rounded-full pointer-events-none blur-2xl opacity-45"
          style={{ background: 'radial-gradient(circle, rgba(255,90,31,0.22) 0%, transparent 72%)' }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center gap-3">
          <motion.span
            animate={{ scale: [1, 1.08, 1], rotate: [-2, 2, -2] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="streak-flame text-4xl leading-none"
            role="img"
            aria-label="streak"
          >
            🔥
          </motion.span>
          <div>
            <div className="font-black text-4xl tracking-[-0.03em] leading-none text-[#16151a]">
              <AnimatedCounter value={streakNum} />
            </div>
            <div className="font-mono text-[10px] tracking-[0.12em] text-[#8a8578] uppercase font-bold mt-1">
              Day Streak · Tap to view consistency
            </div>
          </div>
          <span className="sunrise-badge ml-auto shrink-0">ON FIRE</span>
        </div>
      </FlutterCard>

      {/* 3-UP LIVE STAT COUNTERS */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        <FlutterCard interactive accent="teal" delay={0.05} onClick={() => onNavigateTab?.('workouts')} className="p-2.5 sm:p-3.5 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-[9px] sm:text-[9.5px] tracking-[0.1em] text-[#8a8578] uppercase font-bold truncate">Sessions</span>
            <span className="font-mono text-[8.5px] px-1.5 py-0.5 rounded-full bg-[#0e9f8f]/12 text-[#0e9f8f] font-bold shrink-0">
              {Math.min(100, Math.max(15, workoutLogs.length * 14))}%
            </span>
          </div>
          <div className="font-black text-xl sm:text-3xl tracking-[-0.03em] text-[#16151a] mt-1">
            <AnimatedCounter value={workoutLogs.length} />
          </div>
          <div className="font-mono text-[8.5px] sm:text-[9px] text-[#0e9f8f] font-bold uppercase mt-0.5 truncate">{displayFocus} Day</div>
          <div className="w-full h-1.5 rounded-full bg-[#efe8dc] mt-2 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.max(15, workoutLogs.length * 14))}%` }}
              transition={FLUTTER_SPRING}
              className="h-full rounded-full bg-gradient-to-r from-[#0e9f8f] to-[#34d399]"
            />
          </div>
        </FlutterCard>

        <FlutterCard interactive accent="coral" delay={0.1} onClick={() => onNavigateTab?.('progress')} className="p-2.5 sm:p-3.5 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-[9px] sm:text-[9.5px] tracking-[0.1em] text-[#8a8578] uppercase font-bold truncate">Steps</span>
            <span className="font-mono text-[8.5px] px-1.5 py-0.5 rounded-full bg-[#ff5a1f]/12 text-[#ff5a1f] font-bold shrink-0">
              {Math.min(100, Math.round((currentStepsNum / Math.max(1, stepGoalNum)) * 100))}%
            </span>
          </div>
          <div className="font-black text-xl sm:text-3xl tracking-[-0.03em] text-[#16151a] mt-1">
            <AnimatedCounter value={currentStepsNum} />
          </div>
          <div className="font-mono text-[8.5px] sm:text-[9px] text-[#8a8578] font-bold uppercase mt-0.5 truncate">
            Goal {(stepGoalNum / 1000).toFixed(stepGoalNum % 1000 === 0 ? 0 : 1)}k
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#efe8dc] mt-2 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.round((currentStepsNum / Math.max(1, stepGoalNum)) * 100))}%` }}
              transition={FLUTTER_SPRING}
              className="h-full rounded-full bg-gradient-to-r from-[#ff5a1f] to-[#fb923c]"
            />
          </div>
        </FlutterCard>

        <FlutterCard interactive accent="gold" delay={0.15} onClick={() => onNavigateTab?.('nutrition')} className="p-2.5 sm:p-3.5 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-[9px] sm:text-[9.5px] tracking-[0.1em] text-[#8a8578] uppercase font-bold truncate">Kcal</span>
            <span className="font-mono text-[8.5px] px-1.5 py-0.5 rounded-full bg-[#ffd23f]/25 text-[#9a6b00] font-bold shrink-0">
              {Math.min(100, Math.round((totalCals / Math.max(1, calGoal)) * 100))}%
            </span>
          </div>
          <div className="font-black text-xl sm:text-3xl tracking-[-0.03em] text-[#16151a] mt-1">
            <AnimatedCounter value={totalCals} />
          </div>
          <div className="font-mono text-[8.5px] sm:text-[9px] text-[#ff5a1f] font-bold uppercase mt-0.5 truncate">
            Of {calGoal.toLocaleString()}
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#efe8dc] mt-2 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.round((totalCals / Math.max(1, calGoal)) * 100))}%` }}
              transition={FLUTTER_SPRING}
              className="h-full rounded-full bg-gradient-to-r from-[#ffd23f] to-[#f59e0b]"
            />
          </div>
        </FlutterCard>
      </div>

      {/* TODAY'S SESSION HERO CARD */}
      <FlutterCard interactive={false} accent="coral" delay={0.18} className="p-5 space-y-4">
        <div
          className="absolute -right-10 -bottom-10 w-40 h-40 rounded-full pointer-events-none blur-2xl opacity-45"
          style={{
            background: activeWorkout
              ? 'radial-gradient(circle, rgba(14,159,143,0.28) 0%, transparent 72%)'
              : 'radial-gradient(circle, rgba(255,90,31,0.22) 0%, transparent 72%)'
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-[#ff5a1f]/12 text-[#ff5a1f]">
                {isViewingToday ? 'Today' : selectedDay} · {displayFocus}
              </span>
              <span className="font-mono text-[9.5px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578]">
                {activeWorkout ? 'LIVE SESSION' : `${Math.max(4, (selectedSplitItem?.exercises?.length || 6))} EXERCISES`}
              </span>
              {activeWorkout && (
                <span className="w-2 h-2 rounded-full bg-[#0e9f8f] animate-ping" />
              )}
            </div>
            <h2 className="font-black text-2xl text-[#16151a] tracking-tight mt-2">
              {displayFocus} Day
            </h2>
            <p className="text-xs font-medium text-[#8a8578] mt-0.5">
              {displayMuscle}
            </p>
          </div>
          <AnimatedDumbbellIcon className="w-6 h-6 text-[#ff5a1f]" active={Boolean(activeWorkout)} />
        </div>

        <motion.button
          whileTap={{ scale: 0.98 }}
          transition={FLUTTER_BOUNCE}
          onClick={() => onStartWorkout(activeDaySplit)}
          className="sunrise-btn tribe-interactive-shimmer relative z-10 w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 group"
        >
          <span>{activeWorkout ? 'Resume Workout ▸' : 'Start Workout ▸'}</span>
        </motion.button>
      </FlutterCard>

      {/* WEEKLY SPLIT STRIP */}
      <div className="space-y-2">
        <div className="grid grid-cols-7 flutter-card overflow-hidden divide-x divide-[#efe8dc]">
          {effectiveSplit?.slice(0, 7).map((item, idx) => {
            const isSelected = item.day === selectedDay;
            const isCompleted = item.status === 'completed';
            return (
              <motion.button
                key={item.day || idx}
                whileTap={{ scale: 0.94 }}
                onClick={() => setSelectedDay(item.day)}
                className={`py-2.5 px-0.5 flex flex-col items-center justify-center text-center transition-colors relative ${
                  isSelected
                    ? 'bg-[#faf5ee] text-[#16151a]'
                    : 'bg-white text-[#8a8578] hover:text-[#16151a]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="splitDayTopIndicator"
                    transition={FLUTTER_SPRING}
                    className="absolute top-0 left-0 right-0 h-[3px] bg-[#ff5a1f]"
                  />
                )}
                <span className="font-mono text-[9px] font-bold uppercase text-[#8a8578]">
                  {item.day}
                </span>
                <span className="text-[11px] font-extrabold mt-0.5 flex items-center gap-0.5 text-[#16151a] truncate max-w-full px-0.5">
                  <span className="truncate">{item.focus}</span>
                  {isCompleted && (
                    <Check className="w-2.5 h-2.5 text-[#0e9f8f] stroke-[3] shrink-0" />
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
            className="text-xs font-bold text-[#8a8578] hover:text-[#16151a] flex items-center gap-1 transition-colors"
          >
            <Edit2 className="w-3 h-3" /> Edit split
          </button>
          <button
            type="button"
            onClick={() => setShowRoutinePreview(true)}
            className="text-xs font-bold text-[#ff5a1f] hover:underline flex items-center gap-1"
          >
            <Eye className="w-3 h-3" /> Preview {displayFocus} Exercises →
          </button>
        </div>
      </div>

      {/* NUTRITION & ANIMATED HYDRATION CUPS CARD */}
      <FlutterCard interactive={false} className="p-5">
        <div className="grid grid-cols-12 gap-4 items-center">
          
          {/* Left: Animated KCAL Radial Ring + Target */}
          <div className="col-span-6 border-r-2 border-dashed border-[#efe8dc] pr-3 flex flex-col items-start min-w-0">
            <div className="flex items-center gap-2">
              <AnimatedProgressRing
                progress={Math.round((totalCals / Math.max(1, calGoal)) * 100)}
                size={58}
                strokeWidth={5.5}
                color="#ff5a1f"
                trackColor="#efe8dc"
              >
                <div className="text-center leading-none">
                  <div className="font-mono text-[11px] font-bold text-[#16151a] tabular-nums">
                    {Math.min(199, Math.round((totalCals / Math.max(1, calGoal)) * 100))}%
                  </div>
                  <div className="font-mono text-[8px] text-[#8a8578] uppercase">kcal</div>
                </div>
              </AnimatedProgressRing>
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold uppercase text-[#8a8578]">
                  Eaten
                </div>
                <div className="font-black text-xl sm:text-2xl text-[#0e9f8f] tracking-tight leading-none mt-0.5 tabular-nums">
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
              className="font-mono text-[10px] font-bold text-[#8a8578] hover:text-[#ff5a1f] mt-2.5 flex items-center gap-1 transition-colors"
              title="Edit Nutrition Targets"
            >
              <span>Target {calGoal.toLocaleString()}</span>
              <Sliders className="w-3 h-3" />
            </button>
          </div>

          {/* Right: Interactive Macro Bars */}
          <div className="col-span-6 space-y-2 pl-1">
            {[
              { label: 'Protein', val: totalProtein, goal: proteinGoal, color: '#ff5a1f' },
              { label: 'Carbs', val: totalCarbs, goal: carbsGoal, color: '#0e9f8f' },
              { label: 'Fats', val: totalFat, goal: fatGoal, color: '#ffd23f' }
            ].map((macro) => {
              const pct = Math.min(100, Math.round((macro.val / Math.max(1, macro.goal)) * 100));
              const isPicked = selectedMacro === macro.label;
              const remaining = Math.max(0, macro.goal - macro.val);
              return (
                <motion.button
                  key={macro.label}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setSelectedMacro((prev) => (prev === macro.label ? null : macro.label))}
                  className={`w-full text-left rounded-xl px-1.5 py-1 transition-colors ${
                    isPicked ? 'bg-[#faf5ee] ring-1 ring-[#ff5a1f]/35' : 'hover:bg-[#faf5ee]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                    <span className="font-mono text-[#16151a] tabular-nums">
                      {macro.val}/{macro.goal}g
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[#8a8578]">{macro.label}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#f0e9dd] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.65, ease: [0.3, 1.4, 0.4, 1] }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: macro.color }}
                    />
                  </div>
                  {isPicked && (
                    <div className="font-mono text-[9.5px] font-bold mt-1 flex items-center justify-between" style={{ color: macro.color }}>
                      <span>{remaining === 0 ? 'Target hit!' : `${remaining}g left`}</span>
                      <span>{pct}%</span>
                    </div>
                  )}
                </motion.button>
              );
            })}
          </div>

        </div>

        {/* Interactive Hydration Strip + Animated Water Cups */}
        <div className="mt-4 pt-3.5 border-t-2 border-dashed border-[#efe8dc] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-sky-100 flex items-center justify-center">
                <AnimatedDropletIcon triggerKey={waterGlasses} className="w-4 h-4 text-sky-600" />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase font-bold text-[#8a8578]">Hydration</div>
                <div className="text-xs font-extrabold text-[#16151a] tabular-nums">
                  <span className="text-[#0e9f8f]">{(totalWaterMl / 1000).toFixed(2)} L</span> / {(waterGoalMl / 1000).toFixed(1)} L
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => handleQuickWater(-1)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] hover:bg-[#efe8dc] border border-[#e8e0d2] text-[#16151a] font-bold text-xs transition-colors"
                title="Remove 250ml"
              >
                -
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  const nextWater = totalWaterMl + 250;
                  handleQuickWater(1);
                  if (totalWaterMl < waterGoalMl && nextWater >= waterGoalMl) {
                    launchSunriseConfetti(14);
                    showSunriseToast('Hydration goal smashed! 💧');
                  } else {
                    showSunriseToast(`${nextWater}ml — hydration banked 💧`);
                  }
                }}
                className="sunrise-btn-te px-3 py-1.5 text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> 250 ml
              </motion.button>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:flex sm:flex-wrap items-center gap-2 justify-items-center">
            {Array.from({ length: glassTargetCount }, (_, idx) => {
              const isFull = idx < waterGlasses;
              return (
                <motion.button
                  key={idx}
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  whileHover={{ scale: 1.08 }}
                  onClick={() => {
                    const delta = (idx + 1) - waterGlasses;
                    if (delta !== 0) {
                      handleQuickWater(delta);
                      if (delta > 0) showSunriseToast(`${(idx + 1) * 250}ml banked 💧`);
                    }
                  }}
                  aria-label={`Set hydration to ${idx + 1} glasses`}
                  className={`sunrise-cup ${isFull ? 'full' : ''}`}
                >
                  <div className="fill" />
                </motion.button>
              );
            })}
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
      {/* TRAINING TIP */}
      {/* ========================================================================= */}
      {aiSuggestion && (
        <FlutterCard interactive={false} className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#faf5ee] flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-[#ff5a1f]" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-[#8a8578]">
                  {aiSuggestion.priority || 'Training focus'}
                </div>
                <h3 className="text-sm font-semibold text-[#16151a]">{aiSuggestion.title}</h3>
              </div>
            </div>
            {setAiSuggestion && (
              <InteractiveIconButton
                onClick={handleRefreshAiCoach}
                className="p-1.5 rounded-xl bg-[#faf5ee] hover:bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] transition-colors"
                title="Refresh suggestion"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </InteractiveIconButton>
            )}
          </div>

          <p className="text-xs text-[#4a463d] leading-relaxed">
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
              className="text-xs font-medium text-[#4a463d] hover:text-[#16151a] flex items-center gap-1.5 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[#ff5a1f]" />
              <span>{aiSuggestion.recommendedExercise || 'Form guide'}</span>
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => onStartWorkout(activeDaySplit)}
              className="px-3.5 py-1.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-bold text-xs flex items-center gap-1"
            >
              <Play className="w-3 h-3 fill-white" />
              <span>{aiSuggestion.actionText || 'Start'}</span>
            </motion.button>
          </div>
        </FlutterCard>
      )}

      {/* ========================================================================= */}
      {/* MEALS TODAY */}
      {/* ========================================================================= */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#16151a]">
            Meals today
          </h3>
          <button
            onClick={() => onNavigateTab('nutrition')}
            className="text-xs font-medium text-[#8a8578] hover:text-[#16151a] flex items-center gap-1 transition-colors"
          >
            <span>See all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2">
          {(!nutritionToday?.meals || nutritionToday.meals.length === 0) ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={() => onNavigateTab('nutrition')}
              className="w-full p-3.5 rounded-2xl flutter-card hover:border-[#ff5a1f]/40 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#faf5ee] shrink-0 flex items-center justify-center text-[#ff5a1f]">
                  <Utensils className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#16151a]">No meals logged yet today</h4>
                  <p className="text-xs text-[#8a8578] mt-0.5 truncate">Tap to type or log your first meal with AI</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#ff5a1f] shrink-0" />
            </motion.button>
          ) : nutritionToday.meals.slice(0, 2).map((meal) => {
            const subtitle = meal.subtitle || `${meal.protein || 0}g P · ${meal.carbs || 0}g C · ${meal.fat || 0}g F`;

            return (
              <motion.div
                key={meal.id}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigateTab('nutrition')}
                className="p-3.5 rounded-2xl flutter-card hover:border-[#ff5a1f]/40 flex items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#faf5ee] shrink-0 flex items-center justify-center text-[#ff5a1f]">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-[#16151a]">
                      {meal.name}
                    </h4>
                    <p className="text-xs text-[#8a8578] mt-0.5">
                      {subtitle}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-semibold text-[#16151a] tabular-nums">
                    {meal.calories} <span className="text-[11px] text-[#8a8578]">kcal</span>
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
      {showRoutinePreview && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowRoutinePreview(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-3xl shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col animate-scale-up"
          >
            <div className="p-4 bg-white border-b border-[#efe8dc] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-[#ff5a1f] tracking-wider">
                  Workout Tutorials &amp; Biomechanics
                </span>
                <h3 className="text-lg font-black text-[#16151a] uppercase tracking-tight">
                  {activeDaySplit.focus} Day Routine
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close workout preview"
                onClick={() => setShowRoutinePreview(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#4a463d] hover:text-[#16151a] flex items-center justify-center transition-colors"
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
                    className="p-3 rounded-2xl bg-[#faf5ee]/60 border border-[#efe8dc] hover:border-[#ff5a1f]/40 flex items-center justify-between gap-3 cursor-pointer group transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#faf5ee] shrink-0">
                        <img
                          src={ex.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80'}
                          alt={ex.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <Play className="w-3.5 h-3.5 text-[#16151a] fill-white ml-0.5" />
                        </div>
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-[#16151a] group-hover:text-[#ff5a1f] transition-colors uppercase">
                          {ex.name}
                        </h4>
                        <span className="text-[10px] text-[#8a8578] font-bold uppercase">{ex.muscle} • {ex.equipment}</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-black uppercase text-[#ff5a1f] bg-[#ff5a1f]/10 border border-[#ff5a1f]/20 px-2 py-0.5 rounded-full">
                      Watch Video
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-white border-t border-[#efe8dc] flex items-center justify-between">
              <button
                onClick={() => setShowRoutinePreview(false)}
                className="px-4 py-2 rounded-xl bg-[#faf5ee] text-[#4a463d] font-bold text-xs"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowRoutinePreview(false);
                  onStartWorkout(activeDaySplit);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#ff5a1f] text-white font-black text-xs uppercase"
              >
                Start This Workout →
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* Tutorial Video Modal */}
      {selectedTutorial && (
        <Suspense fallback={null}>
          <ExerciseTutorialModal
            exercise={selectedTutorial}
            onClose={() => setSelectedTutorial(null)}
          />
        </Suspense>
      )}

      {/* Split Editor Modal */}
      {showSplitEditor && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowSplitEditor(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-3xl p-5 shadow-2xl animate-scale-up space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efe8dc]">
              <h3 className="font-black text-[#16151a] text-base uppercase">Customize Weekly Training Split</h3>
              <button
                type="button"
                aria-label="Close weekly split editor"
                onClick={() => setShowSplitEditor(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto overflow-x-hidden pr-1">
              {tempSplit.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 sm:p-3 rounded-2xl bg-[#faf5ee]/60 border border-[#efe8dc] grid grid-cols-[40px_minmax(0,1fr)] sm:grid-cols-[44px_minmax(0,0.8fr)_minmax(0,1.4fr)] items-center gap-2"
                >
                  <span className="font-black text-xs sm:text-sm text-[#16151a] font-mono">{item.day}</span>
                  <input
                    type="text"
                    value={item.focus}
                    onChange={(e) => {
                      const updated = [...tempSplit];
                      updated[idx].focus = e.target.value;
                      setTempSplit(updated);
                    }}
                    className="min-w-0 w-full px-2.5 sm:px-3 py-1.5 rounded-xl bg-white border border-[#e8e0d2] text-[#16151a] text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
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
                    className="col-start-2 sm:col-start-auto min-w-0 w-full px-2.5 sm:px-3 py-1.5 rounded-xl bg-white border border-[#e8e0d2] text-[#16151a] text-xs focus:border-[#ff5a1f] focus:outline-none"
                    placeholder="Muscle groups"
                  />
                </div>
              ))}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setShowSplitEditor(false)}
                className="px-4 py-2 rounded-xl bg-[#faf5ee] text-[#4a463d] font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setWeeklySplit(tempSplit);
                  showSunriseToast('Weekly split updated!');
                  setShowSplitEditor(false);
                }}
                className="px-5 py-2 rounded-xl bg-[#ff5a1f] text-white font-black text-xs uppercase"
              >
                Save Split
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* ========================================================================= */}
      {/* QUICK MODAL: UPDATE HEIGHT, WEIGHT & RECALCULATE BMI */}
      {/* ========================================================================= */}
      {showHeightWeightModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowHeightWeightModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#efe8dc] rounded-3xl p-6 max-w-sm w-full shadow-2xl relative"
          >
            <button
              type="button"
              aria-label="Close body metrics modal"
              onClick={() => setShowHeightWeightModal(false)}
              className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] absolute top-4 right-4 text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            
            <div className="flex items-center gap-2 mb-1 pr-10">
              <Scale className="w-5 h-5 text-[#ff5a1f] shrink-0" />
              <h3 className="text-xl font-condensed font-black text-[#16151a] uppercase tracking-wider">
                Height, Weight &amp; BMI
              </h3>
            </div>
            <p className="text-xs text-[#8a8578] mb-4">
              Update your body metrics below. BMI recalculates automatically.
            </p>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase text-[#ff5a1f] mb-1">
                    Height (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={tempHeight}
                    onChange={(e) => setTempHeight(parseFloat(e.target.value) || 0)}
                    className="w-full text-center font-mono font-bold text-xl text-[#16151a] py-2.5 rounded-xl bg-white border border-[#ff5a1f]/40 focus:border-[#ff5a1f] focus:outline-none"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={tempWeight}
                    onChange={(e) => setTempWeight(parseFloat(e.target.value) || 0)}
                    className="w-full text-center font-mono font-bold text-xl text-[#16151a] py-2.5 rounded-xl bg-white border border-[#efe8dc] focus:border-[#ff5a1f] focus:outline-none"
                  />
                </div>
              </div>

              {/* Dynamic Live BMI Preview */}
              {(() => {
                const bmiData = calculateBMI(tempWeight, tempHeight);
                return (
                  <div className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-[#8a8578] uppercase">Calculated BMI</span>
                      <div className="text-3xl font-condensed font-black text-[#16151a] leading-none mt-0.5">
                        {bmiData.bmi} <span className={`text-xs font-bold ${bmiData.color}`}>• {bmiData.category}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono text-[#8a8578] block">
                        Formula: kg / m²
                      </span>
                      <span className="text-[11px] font-mono font-bold text-[#ff5a1f]">
                        {tempWeight} kg / ({((tempHeight || 175) / 100).toFixed(2)} m)²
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
                    showSunriseToast('Body metrics updated!');
                    setShowHeightWeightModal(false);
                  }
                }}
                className="w-full py-3.5 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-sm tracking-wider uppercase transition-all shadow-lg shadow-[#ff5a1f]/25"
              >
                Save & Update Metrics
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* Quick Edit Macros & Nutrition Targets Modal */}
      {showMacroModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowMacroModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#efe8dc] rounded-3xl p-6 max-w-sm w-full shadow-2xl relative space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#efe8dc]">
              <h3 className="text-lg font-condensed font-black text-[#16151a] uppercase tracking-wider">
                Edit Nutrition Targets
              </h3>
              <button
                type="button"
                aria-label="Close nutrition targets modal"
                onClick={() => setShowMacroModal(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#ff5a1f] mb-1">Calories (kcal)</label>
                <input
                  type="number"
                  value={tempMacros.dailyCalorieGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyCalorieGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-1">Protein (g)</label>
                <input
                  type="number"
                  value={tempMacros.dailyProteinGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyProteinGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-1">Carbs (g)</label>
                <input
                  type="number"
                  value={tempMacros.dailyCarbsGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyCarbsGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-1">Fats (g)</label>
                <input
                  type="number"
                  value={tempMacros.dailyFatGoal}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyFatGoal: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-mono font-bold uppercase text-[#0e9f8f] mb-1">Water Goal (ml)</label>
                <input
                  type="number"
                  step="250"
                  value={tempMacros.dailyWaterGoalMl}
                  onChange={(e) => setTempMacros({ ...tempMacros, dailyWaterGoalMl: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (setUserProfile) {
                  setUserProfile(prev => ({ ...prev, ...tempMacros }));
                }
                if (setAiSuggestion) {
                  setAiSuggestion((prev) =>
                    prev
                      ? {
                          ...prev,
                          reason: `Targeting ${tempMacros.dailyCalorieGoal.toLocaleString()} kcal & ${tempMacros.dailyProteinGoal}g protein/day — fuel consistently around today's ${displayFocus} session.`
                        }
                      : prev
                  );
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
                showSunriseToast('Daily macro targets updated!');
                setShowMacroModal(false);
              }}
              className="w-full py-3 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-sm uppercase tracking-wider"
            >
              Save Nutrition Targets
            </button>
          </div>
        </div>,
        document.body
      ) : null)}

    </div>
  );
}
