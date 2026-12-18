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
        <h1 className="text-3xl sm:text-4xl font-condensed font-black text-[#16151a] tracking-wider uppercase flex items-center gap-2.5">
          <BarChart3 className="w-8 h-8 text-[#ff5a1f]" />
          Analytics & Consistency Engine
        </h1>
        <p className="text-xs text-[#8a8578] mt-0.5 font-sans">
          High-level insights on progressive overload, training frequency, and muscle group volume balance.
        </p>
      </div>

      {/* Stats Summary Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        
        <div className="p-4 rounded-2xl bg-white border border-[#efe8dc] shadow-xl">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8a8578] mb-1">Total Workouts</div>
          <div className="text-3xl sm:text-4xl font-condensed font-black text-[#16151a]">{workoutLogs.length}</div>
          <div className="text-xs text-[#ff5a1f] font-mono font-bold mt-1 flex items-center gap-1">
            <Award className="w-3.5 h-3.5" /> Logged sessions
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#efe8dc] shadow-xl">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8a8578] mb-1">All-Time Volume</div>
          <div className="text-3xl sm:text-4xl font-condensed font-black text-[#ff5a1f]">
            {Math.round(isMetric ? totalVolumeAllTime : kgToLbs(totalVolumeAllTime)).toLocaleString()}
          </div>
          <div className="text-xs text-[#8a8578] font-semibold mt-1">
            {unitLabel} moved
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#efe8dc] shadow-xl">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8a8578] mb-1">Weigh-Ins Recorded</div>
          <div className="text-3xl sm:text-4xl font-condensed font-black text-[#16151a]">{weightLogs.length}</div>
          <div className="text-xs text-[#ff5a1f] font-mono font-bold mt-1">Consistent check-ins</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#efe8dc] shadow-xl">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8a8578] mb-1">Average Duration</div>
          <div className="text-3xl sm:text-4xl font-condensed font-black text-[#16151a]">
            {workoutLogs.length > 0 
              ? Math.round(workoutLogs.reduce((s, w) => s + w.durationMinutes, 0) / workoutLogs.length) 
              : 0}
            <span className="text-sm font-bold text-[#8a8578] ml-1">min</span>
          </div>
          <div className="text-xs text-[#8a8578] font-mono mt-1">Per session</div>
        </div>

      </div>

      {/* 365-Day Activity Heatmap */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-[#efe8dc] shadow-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#efe8dc] gap-2 mb-4">
          <div>
            <h3 className="font-condensed font-black uppercase text-[#16151a] tracking-wider text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#ff5a1f]" />
              Annual Consistency Heatmap
            </h3>
            <p className="text-xs text-[#8a8578]">Past 52 weeks of workouts and body check-ins</p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#8a8578]">
            <span>Less</span>
            <span className="w-3 h-3 rounded-sm bg-white border border-[#efe8dc]"></span>
            <span className="w-3 h-3 rounded-sm bg-[#ff5a1f]/25"></span>
            <span className="w-3 h-3 rounded-sm bg-[#ff5a1f]/60"></span>
            <span className="w-3 h-3 rounded-sm bg-[#ff5a1f]"></span>
            <span>More</span>
          </div>
        </div>

        {/* Heatmap Grid Container */}
        <div className="overflow-x-auto no-scrollbar pb-2">
          <div className="inline-grid grid-rows-7 grid-flow-col gap-1 min-w-[660px]">
            {heatmapData.map((item, idx) => {
              let bg = 'bg-white border border-[#efe8dc]/50';
              if (item.intensity === 1) bg = 'bg-[#ff5a1f]/25 border border-[#ff5a1f]/30';
              else if (item.intensity === 2) bg = 'bg-[#ff5a1f]/60 border border-[#ff5a1f]/50';
              else if (item.intensity === 3) bg = 'bg-[#ff5a1f] shadow-sm shadow-[#ff5a1f]/50';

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
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-[#efe8dc] shadow-xl">
        <h3 className="font-condensed font-black uppercase text-[#16151a] tracking-wider text-base mb-1">Muscle Group Training Volume</h3>
        <p className="text-xs text-[#8a8578] mb-6">Total sets logged per muscle target group</p>

        <div className="space-y-4">
          {muscleDistribution.map(m => (
            <div key={m.name}>
              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                <span className="text-[#16151a]">{m.name}</span>
                <span className="font-mono text-[#ff5a1f] font-bold">{m.count} sets</span>
              </div>
              <div className="w-full bg-white border border-[#efe8dc]/50 h-2.5 rounded-full overflow-hidden">
                <div 
                  className="bg-[#ff5a1f] h-full rounded-full transition-all duration-500"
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
