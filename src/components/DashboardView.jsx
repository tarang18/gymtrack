import React from 'react';
import { 
  Dumbbell, 
  Scale, 
  Camera, 
  Timer, 
  Flame, 
  Target, 
  TrendingDown, 
  Play, 
  Plus, 
  Trophy, 
  Droplets, 
  Apple, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { kgToLbs } from '../utils/helpers';

export default function DashboardView({
  setCurrentTab,
  userProfile,
  weightLogs,
  photos,
  workoutLogs,
  nutritionToday,
  personalRecords,
  unitSystem,
  onOpenTimer,
  onStartQuickWorkout
}) {
  const isMetric = unitSystem === 'metric';
  const unitLabel = isMetric ? 'kg' : 'lbs';

  const sortedWeights = [...weightLogs].sort((a, b) => new Date(a.date) - new Date(b.date));
  const latestWeight = sortedWeights[sortedWeights.length - 1] || { weightKg: userProfile.startingWeightKg };
  const currentWeight = latestWeight.weightKg;
  const startWeight = userProfile.startingWeightKg;
  const targetWeight = userProfile.targetWeightKg;

  const displayCurrent = isMetric ? currentWeight : kgToLbs(currentWeight);
  const displayTarget = isMetric ? targetWeight : kgToLbs(targetWeight);
  const totalChange = (currentWeight - startWeight).toFixed(1);

  const latestPhoto = photos[photos.length - 1];

  // Calories & water
  const totalCals = nutritionToday.meals.reduce((s, m) => s + (m.calories || 0), 0);
  const calGoal = userProfile.dailyCalorieGoal || 2350;
  const waterGlasses = nutritionToday.waterGlasses || 0;

  return (
    <div className="space-y-6 pb-12">
      
      {/* Welcome / Mission Control Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-500/30 p-6 sm:p-8 shadow-2xl">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[#0e9f8f] text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" /> READY FOR ACTION
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#16151a] tracking-tight leading-tight">
            Level up your physique & strength today.
          </h1>
          <p className="text-sm sm:text-base text-[#4a463d] mt-2">
            Track daily bodyweight, record lift progressive overload, snap physique check-ins, and crush personal records.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={onStartQuickWorkout}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-sm shadow-xl shadow-emerald-500/25 transition-all hover:scale-[1.02]"
            >
              <Play className="w-4 h-4 fill-black" /> Start Today's Workout
            </button>
            <button
              onClick={() => setCurrentTab('nutrition')}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#faf5ee] hover:bg-[#efe8dc] text-[#16151a] font-bold text-sm border border-emerald-500/30 transition-colors group"
            >
              <Sparkles className="w-4 h-4 text-[#0e9f8f] group-hover:rotate-12 transition-transform" /> AI Calorie Tracker
            </button>
            <button
              onClick={() => setCurrentTab('weight')}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#faf5ee] hover:bg-[#efe8dc] text-[#16151a] font-bold text-sm border border-[#e8e0d2] transition-colors"
            >
              <Scale className="w-4 h-4 text-[#0e9f8f]" /> Log Weigh-In
            </button>
          </div>
        </div>

        {/* Ambient background glow */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-emerald-500/10 blur-3xl pointer-events-none"></div>
      </div>

      {/* Quick Action Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Log Weight Tile */}
        <div 
          onClick={() => setCurrentTab('weight')}
          className="p-4 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-emerald-500/50 cursor-pointer transition-all group shadow-md"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[#0e9f8f] mb-3 group-hover:scale-110 transition-transform">
            <Scale className="w-5 h-5" />
          </div>
          <h3 className="font-extrabold text-[#16151a] text-sm">Daily Weight</h3>
          <p className="text-xs text-[#8a8578] mt-0.5">Current: {displayCurrent} {unitLabel}</p>
        </div>

        {/* Body Photos Tile */}
        <div 
          onClick={() => setCurrentTab('photos')}
          className="p-4 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-emerald-500/50 cursor-pointer transition-all group shadow-md"
        >
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-[#0e9f8f] mb-3 group-hover:scale-110 transition-transform">
            <Camera className="w-5 h-5" />
          </div>
          <h3 className="font-extrabold text-[#16151a] text-sm">Body Photos</h3>
          <p className="text-xs text-[#8a8578] mt-0.5">{photos.length} check-ins logged</p>
        </div>

        {/* Workouts Tile */}
        <div 
          onClick={() => setCurrentTab('workouts')}
          className="p-4 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-emerald-500/50 cursor-pointer transition-all group shadow-md"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 mb-3 group-hover:scale-110 transition-transform">
            <Dumbbell className="w-5 h-5" />
          </div>
          <h3 className="font-extrabold text-[#16151a] text-sm">Gym Workouts</h3>
          <p className="text-xs text-[#8a8578] mt-0.5">{workoutLogs.length} completed</p>
        </div>

        {/* Quick Timer Tile */}
        <div 
          onClick={onOpenTimer}
          className="p-4 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-emerald-500/50 cursor-pointer transition-all group shadow-md"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-3 group-hover:scale-110 transition-transform">
            <Timer className="w-5 h-5" />
          </div>
          <h3 className="font-extrabold text-[#16151a] text-sm">Rest Timer</h3>
          <p className="text-xs text-[#8a8578] mt-0.5">Quick rest countdown</p>
        </div>

      </div>

      {/* Main Grid: Weight & Nutrition Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Weight & Body Summary Card */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#e8e0d2]">
              <div>
                <h3 className="font-extrabold text-[#16151a] text-lg flex items-center gap-2">
                  <Scale className="w-5 h-5 text-[#0e9f8f]" /> Weight & Goal Progress
                </h3>
                <p className="text-xs text-[#8a8578]">Tracking towards your target goal</p>
              </div>
              <button
                onClick={() => setCurrentTab('weight')}
                className="text-xs font-bold text-[#0e9f8f] hover:text-emerald-700 flex items-center gap-1"
              >
                View Full Chart <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 my-6">
              <div>
                <div className="text-xs font-bold text-[#8a8578] uppercase">Starting</div>
                <div className="text-xl sm:text-2xl font-black text-[#16151a] font-mono mt-0.5">
                  {isMetric ? startWeight : kgToLbs(startWeight)} {unitLabel}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-[#0e9f8f] uppercase">Current</div>
                <div className="text-xl sm:text-2xl font-black text-[#0e9f8f] font-mono mt-0.5">
                  {displayCurrent} {unitLabel}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-[#8a8578] uppercase">Target Goal</div>
                <div className="text-xl sm:text-2xl font-black text-[#16151a] font-mono mt-0.5">
                  {displayTarget} {unitLabel}
                </div>
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-[#faf5ee] h-2.5 rounded-full overflow-hidden">
              <div 
                className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all"
                style={{ width: `${Math.min(100, Math.max(0, Math.round((Math.abs(currentWeight - startWeight) / (Math.abs(targetWeight - startWeight) || 1)) * 100)))}%` }}
              ></div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#e8e0d2] flex items-center justify-between text-xs text-[#8a8578]">
            <span>Overall change: <span className="font-bold text-[#16151a] font-mono">{totalChange} {unitLabel}</span></span>
            <span className="text-[#0e9f8f] font-semibold">Consistent daily entries</span>
          </div>
        </div>

        {/* Latest Progress Photo Preview */}
        <div className="p-6 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#e8e0d2] mb-4">
              <h3 className="font-extrabold text-[#16151a] text-base flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#0e9f8f]" /> Latest Physique
              </h3>
              <button
                onClick={() => setCurrentTab('photos')}
                className="text-xs font-bold text-[#0e9f8f] hover:text-emerald-700"
              >
                Compare
              </button>
            </div>

            {latestPhoto ? (
              <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[#faf5ee]">
                <img src={latestPhoto.imageUrl} alt="Physique" className="w-full h-full object-cover" />
                <div className="absolute bottom-2.5 left-2.5 right-2.5 p-2 rounded-lg bg-black/70 backdrop-blur-md text-xs">
                  <div className="font-bold text-[#16151a] flex justify-between">
                    <span>{latestPhoto.pose}</span>
                    <span className="text-[#0e9f8f] font-mono">{isMetric ? latestPhoto.weightKg : kgToLbs(latestPhoto.weightKg)} {unitLabel}</span>
                  </div>
                  <div className="text-[10px] text-[#8a8578] mt-0.5">{latestPhoto.date}</div>
                </div>
              </div>
            ) : (
              <div className="aspect-[4/5] rounded-xl bg-[#faf5ee] flex flex-col items-center justify-center text-[#8a8578]">
                <Camera className="w-8 h-8 mb-2" />
                <span className="text-xs">No photos yet</span>
              </div>
            )}
          </div>

          <button
            onClick={() => setCurrentTab('photos')}
            className="mt-4 w-full py-2 rounded-xl bg-[#faf5ee] hover:bg-[#efe8dc] text-[#16151a] text-xs font-bold transition-colors"
          >
            Add New Check-In Photo
          </button>
        </div>

      </div>

      {/* Daily Nutrition & Hydration Bar */}
      <div className="p-6 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-[#e8e0d2] mb-4">
          <h3 className="font-extrabold text-[#16151a] text-base flex items-center gap-2">
            <Apple className="w-4 h-4 text-[#0e9f8f]" /> Today's Fuel & Hydration
          </h3>
          <button
            onClick={() => setCurrentTab('nutrition')}
            className="text-xs font-bold text-[#0e9f8f] hover:text-emerald-700 flex items-center gap-1"
          >
            Log Food <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Calorie Bar */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <span className="text-[#4a463d]">Calories ({totalCals} / {calGoal} kcal)</span>
              <span className="text-[#0e9f8f]">{Math.round((totalCals / calGoal) * 100)}%</span>
            </div>
            <div className="w-full bg-[#faf5ee] h-2 rounded-full overflow-hidden">
              <div 
                className="bg-emerald-400 h-full rounded-full transition-all"
                style={{ width: `${Math.min(100, (totalCals / calGoal) * 100)}%` }}
              ></div>
            </div>
          </div>

          {/* Water Bar */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <span className="text-[#4a463d]">Water Intake ({waterGlasses * 250}ml / {userProfile.dailyWaterGoalMl}ml)</span>
              <span className="text-[#0e9f8f]">{waterGlasses} glasses</span>
            </div>
            <div className="w-full bg-[#faf5ee] h-2 rounded-full overflow-hidden">
              <div 
                className="bg-cyan-400 h-full rounded-full transition-all"
                style={{ width: `${Math.min(100, ((waterGlasses * 250) / userProfile.dailyWaterGoalMl) * 100)}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
