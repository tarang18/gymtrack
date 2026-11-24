import React, { useMemo } from 'react';
import { BarChart3, Flame, Award, Dumbbell, Calendar, Target, Sparkles } from 'lucide-react';
import { kgToLbs } from '../utils/helpers';

export default function AnalyticsView({
  workoutLogs,
  weightLogs,
  unitSystem
}) {
  const isMetric = unitSystem === 'metric';
  const unitLabel = isMetric ? 'kg' : 'lbs';

  // Total volume all-time
  const totalVolumeAllTime = useMemo(() => {
    return workoutLogs.reduce((sum, wo) => sum + (wo.totalVolumeKg || 0), 0);
  }, [workoutLogs]);

  // Muscle group frequency
  const muscleDistribution = useMemo(() => {
    const counts = { Chest: 0, Back: 0, Legs: 0, Shoulders: 0, Arms: 0, Core: 0, Cardio: 0 };
    workoutLogs.forEach(wo => {
      wo.exercises.forEach(ex => {
        const muscle = ex.muscle || 'Back';
        if (counts[muscle] !== undefined) {
          counts[muscle] += ex.sets.filter(s => s.completed).length;
        } else {
          counts['Back'] += 1;
        }
      });
    });
    const maxVal = Math.max(1, ...Object.values(counts));
    return Object.entries(counts).map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / maxVal) * 100)
    }));
  }, [workoutLogs]);

  // Generate 52 weeks (365 days) heatmap squares
  const heatmapData = useMemo(() => {
    const squares = [];
    const today = new Date();
    // 52 weeks * 7 days = 364 days
    const totalDays = 52 * 7;
    const workoutDates = new Set(workoutLogs.map(w => w.date));
    const weightDates = new Set(weightLogs.map(w => w.date));

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];

      const hasWorkout = workoutDates.has(dateStr);
      const hasWeight = weightDates.has(dateStr);

      let intensity = 0; // 0 = none, 1 = weight only, 2 = workout, 3 = both
      if (hasWorkout && hasWeight) intensity = 3;
      else if (hasWorkout) intensity = 2;
      else if (hasWeight) intensity = 1;

      squares.push({
        date: dateStr,
        intensity,
        hasWorkout,
        hasWeight
      });
    }
    return squares;
  }, [workoutLogs, weightLogs]);

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
          <BarChart3 className="w-8 h-8 text-emerald-400" />
          Analytics & Consistency Engine
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          High-level insights on progressive overload, training frequency, and muscle group volume balance.
        </p>
      </div>

      {/* Stats Summary Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-md">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Total Workouts</div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono">{workoutLogs.length}</div>
          <div className="text-xs text-emerald-400 font-semibold mt-1 flex items-center gap-1">
            <Award className="w-3.5 h-3.5" /> Logged sessions
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-md">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">All-Time Volume</div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">
            {Math.round(isMetric ? totalVolumeAllTime : kgToLbs(totalVolumeAllTime)).toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 font-semibold mt-1">
            {unitLabel} moved
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-md">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Weigh-Ins Recorded</div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono">{weightLogs.length}</div>
          <div className="text-xs text-cyan-400 font-semibold mt-1">Consistent check-ins</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-md">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Average Duration</div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono">
            {workoutLogs.length > 0 
              ? Math.round(workoutLogs.reduce((s, w) => s + w.durationMinutes, 0) / workoutLogs.length) 
              : 0}
            <span className="text-sm font-bold text-slate-400 ml-1">min</span>
          </div>
          <div className="text-xs text-amber-400 font-semibold mt-1">Per session</div>
        </div>

      </div>

      {/* 365-Day Activity Heatmap */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-800 gap-2 mb-4">
          <div>
            <h3 className="font-extrabold text-white text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              Annual Consistency Heatmap
            </h3>
            <p className="text-xs text-slate-400">Past 52 weeks of workouts and body check-ins</p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Less</span>
            <span className="w-3 h-3 rounded-sm bg-slate-800"></span>
            <span className="w-3 h-3 rounded-sm bg-emerald-900"></span>
            <span className="w-3 h-3 rounded-sm bg-emerald-600"></span>
            <span className="w-3 h-3 rounded-sm bg-emerald-400"></span>
            <span>More</span>
          </div>
        </div>

        {/* Heatmap Grid Container */}
        <div className="overflow-x-auto pb-2">
          <div className="inline-grid grid-rows-7 grid-flow-col gap-1 min-w-[700px]">
            {heatmapData.map((item, idx) => {
              let bg = 'bg-slate-800/60';
              if (item.intensity === 1) bg = 'bg-cyan-800/80';
              else if (item.intensity === 2) bg = 'bg-emerald-600';
              else if (item.intensity === 3) bg = 'bg-emerald-400 shadow-sm shadow-emerald-400/50';

              return (
                <div
                  key={idx}
                  title={`${item.date}: ${item.hasWorkout ? 'Workout Completed' : ''} ${item.hasWeight ? 'Weight Logged' : ''}`}
                  className={`w-3.5 h-3.5 rounded-sm ${bg} transition-colors hover:ring-2 hover:ring-white`}
                ></div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Muscle Group Frequency Distribution */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl">
        <h3 className="font-extrabold text-white text-base mb-1">Muscle Group Training Volume</h3>
        <p className="text-xs text-slate-400 mb-6">Total sets logged per muscle target group</p>

        <div className="space-y-4">
          {muscleDistribution.map(m => (
            <div key={m.name}>
              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                <span className="text-white">{m.name}</span>
                <span className="font-mono text-emerald-400">{m.count} sets</span>
              </div>
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${m.pct}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
