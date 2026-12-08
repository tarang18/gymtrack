import React, { useState, useMemo } from 'react';
import { 
  Scale, 
  TrendingDown, 
  TrendingUp, 
  Target, 
  Plus, 
  Calendar, 
  Download, 
  Trash2, 
  Flame, 
  Sparkles,
  Info,
  Check,
  X
} from 'lucide-react';
import { calculateBMI, kgToLbs, lbsToKg, calculateMovingAverage } from '../utils/helpers';
import { apiLogWeight } from '../utils/apiClient';
import ConfirmDialog from './ConfirmDialog';

export default function WeightTrackerView({ 
  weightLogs, 
  setWeightLogs, 
  userProfile, 
  setUserProfile, 
  unitSystem,
  onRecordActivity
}) {
  const isMetric = unitSystem === 'metric';
  const unitLabel = isMetric ? 'kg' : 'lbs';

  // Modal / Form state
  const [showLogModal, setShowLogModal] = useState(false);
  const [showHeightModal, setShowHeightModal] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [tempHeight, setTempHeight] = useState(userProfile.heightCm || 175);
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formWeight, setFormWeight] = useState('');
  const [formBodyFat, setFormBodyFat] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formEnergy, setFormEnergy] = useState(4);
  const [selectedRange, setSelectedRange] = useState('30d'); // '7d', '30d', '90d', 'all'
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Sorted logs with moving average
  const sortedLogs = useMemo(() => {
    return calculateMovingAverage(weightLogs);
  }, [weightLogs]);

  // Filtered by range for the chart
  const filteredLogs = useMemo(() => {
    if (sortedLogs.length === 0) return [];
    const now = new Date();
    let daysToSubtract = 30;
    if (selectedRange === '7d') daysToSubtract = 7;
    else if (selectedRange === '90d') daysToSubtract = 90;
    else if (selectedRange === 'all') daysToSubtract = 99999;

    const cutoff = new Date(now.setDate(now.getDate() - daysToSubtract));
    return sortedLogs.filter(item => new Date(item.date) >= cutoff);
  }, [sortedLogs, selectedRange]);

  // Latest and starting stats
  const latestLog = sortedLogs[sortedLogs.length - 1] || { weightKg: userProfile.startingWeightKg || userProfile.currentWeightKg || 70 };
  const firstLog = sortedLogs[0] || { weightKg: userProfile.startingWeightKg || userProfile.currentWeightKg || 70 };
  const currentWeightKg = Number(userProfile.currentWeightKg ?? latestLog.weightKg) || 70;
  const targetWeightKg = Number(userProfile.targetWeightKg) || currentWeightKg;
  const startingWeightKg = Number(userProfile.startingWeightKg || firstLog.weightKg) || currentWeightKg;

  // Conversions for display
  const currentDisplay = isMetric ? currentWeightKg : kgToLbs(currentWeightKg);
  const targetDisplay = isMetric ? targetWeightKg : kgToLbs(targetWeightKg);
  const startDisplay = isMetric ? startingWeightKg : kgToLbs(startingWeightKg);

  // Progress metrics
  const totalChangeKg = currentWeightKg - startingWeightKg;
  const totalChangeDisplay = isMetric ? totalChangeKg.toFixed(1) : (totalChangeKg * 2.20462).toFixed(1);

  const goalDiffKg = targetWeightKg - currentWeightKg;
  const goalDiffDisplay = Math.abs(isMetric ? goalDiffKg : kgToLbs(goalDiffKg)).toFixed(1);

  // Progress toward goal percentage
  const totalGoalSpan = Math.abs(targetWeightKg - startingWeightKg) || 1;
  const currentProgressSpan = Math.abs(currentWeightKg - startingWeightKg);
  const progressPercent = Math.min(100, Math.max(0, Math.round((currentProgressSpan / totalGoalSpan) * 100)));

  // Weekly rate of change (over last 14 days)
  const rateWeekly = useMemo(() => {
    if (sortedLogs.length < 3) return 0;
    const recent = sortedLogs.slice(-14);
    if (recent.length < 2) return 0;
    const diffKg = recent[recent.length - 1].weightKg - recent[0].weightKg;
    const days = (new Date(recent[recent.length - 1].date) - new Date(recent[0].date)) / (1000 * 60 * 60 * 24) || 1;
    const perWeek = (diffKg / days) * 7;
    return isMetric ? perWeek.toFixed(2) : (perWeek * 2.20462).toFixed(2);
  }, [sortedLogs, isMetric]);

  const bmiInfo = calculateBMI(currentWeightKg, userProfile.heightCm);

  // Save new log
  const handleSaveLog = (e) => {
    e.preventDefault();
    if (!formWeight) return;

    const enteredWeight = parseFloat(formWeight);
    const weightInKg = isMetric ? enteredWeight : lbsToKg(enteredWeight);

    const newEntry = {
      id: `weight_${formDate}_${Date.now()}`,
      date: formDate,
      weightKg: Number(weightInKg.toFixed(1)),
      bodyFatPercent: formBodyFat ? parseFloat(formBodyFat) : undefined,
      notes: formNotes,
      energyLevel: Number(formEnergy)
    };

    // Filter out existing entry for this date if present, then add new one
    const updated = weightLogs.filter(l => l.date !== formDate);
    updated.push(newEntry);
    setWeightLogs(updated);

    // Sync userProfile current weight & body fat if this is the latest entry
    const latestEntry = [...updated].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (setUserProfile && latestEntry && latestEntry.date === newEntry.date) {
      setUserProfile(prev => ({
        ...prev,
        currentWeightKg: newEntry.weightKg,
        ...(newEntry.bodyFatPercent !== undefined ? { bodyFatPercent: newEntry.bodyFatPercent } : {})
      }));
    }

    if (onRecordActivity) {
      const displayW = isMetric ? `${newEntry.weightKg} kg` : `${kgToLbs(newEntry.weightKg)} lbs`;
      onRecordActivity({
        type: 'weight',
        date: formDate,
        title: 'Recorded Body Weight',
        description: `${displayW}${newEntry.bodyFatPercent !== undefined ? ` • ${newEntry.bodyFatPercent}% Body Fat` : ''}`,
        icon: 'Scale',
        badgeColor: 'lime'
      });
    }

    apiLogWeight(newEntry).catch(() => {});

    // Reset form
    setFormWeight('');
    setFormBodyFat('');
    setFormNotes('');
    setShowLogModal(false);
  };

  const handleDelete = (id) => {
    setPendingDeleteId(id);
  };

  // Export CSV
  const handleExportCSV = () => {
    let csv = 'Date,Weight(kg),Weight(lbs),BodyFat(%),Notes,Energy\n';
    sortedLogs.forEach(l => {
      csv += `${l.date},${l.weightKg},${kgToLbs(l.weightKg)},${l.bodyFatPercent || ''},"${(l.notes || '').replace(/"/g, '""')}",${l.energyLevel || ''}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weight_history_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // SVG Chart computation
  const chartData = useMemo(() => {
    if (filteredLogs.length === 0) return null;
    const weights = filteredLogs.map(l => isMetric ? l.weightKg : kgToLbs(l.weightKg));
    const target = isMetric ? targetWeightKg : kgToLbs(targetWeightKg);
    const minW = Math.floor(Math.min(...weights, target) - 1.5);
    const maxW = Math.ceil(Math.max(...weights, target) + 1.5);

    const width = 800;
    const height = 280;
    const padding = { top: 30, right: 30, bottom: 40, left: 55 };
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    const points = filteredLogs.map((item, index) => {
      const val = isMetric ? item.weightKg : kgToLbs(item.weightKg);
      const x = padding.left + (index / Math.max(1, filteredLogs.length - 1)) * chartW;
      const y = padding.top + chartH - ((val - minW) / (maxW - minW || 1)) * chartH;
      
      const movVal = item.movingAvgKg ? (isMetric ? item.movingAvgKg : kgToLbs(item.movingAvgKg)) : val;
      const movY = padding.top + chartH - ((movVal - minW) / (maxW - minW || 1)) * chartH;

      return { x, y, movY, item, val };
    });

    // Target line Y
    const targetY = padding.top + chartH - ((target - minW) / (maxW - minW || 1)) * chartH;

    // SVG path string for actual weight
    const pathD = points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`, '');
    // Moving average path
    const movPathD = points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.movY.toFixed(1)}`, '');
    // Area fill
    const areaD = `${pathD} L ${points[points.length - 1].x} ${padding.top + chartH} L ${points[0].x} ${padding.top + chartH} Z`;

    return { width, height, padding, chartW, chartH, minW, maxW, points, pathD, movPathD, areaD, targetY, target };
  }, [filteredLogs, isMetric, targetWeightKg]);

  return (
    <div className="space-y-6 pb-12 select-none">
      
      {/* Top Banner & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-condensed font-black text-white tracking-wider uppercase flex items-center gap-2.5">
            <Scale className="w-8 h-8 text-[#ccff00]" />
            Daily Weight & Composition
          </h1>
          <p className="text-xs text-[#8e95a5] mt-0.5 font-sans">
            Track daily bodyweight, detect true trends with 7-day smoothing, and monitor progress toward your goal.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00] text-xs font-mono font-bold text-slate-300 hover:text-[#ccff00] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#ccff00]" /> Export CSV
          </button>
          <button
            onClick={() => setShowLogModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#ccff00]/25 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4 stroke-[3]" /> Log Weigh-In
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Current Weight */}
        <div className="p-4 rounded-2xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl relative overflow-hidden">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">Current Weight</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl sm:text-4xl font-condensed font-black text-white">{currentDisplay}</span>
            <span className="text-xs font-mono font-bold text-[#8e95a5]">{unitLabel}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-2 text-xs font-mono font-bold">
            {totalChangeKg <= 0 ? (
              <span className="text-[#ccff00] inline-flex items-center whitespace-nowrap">
                <TrendingDown className="w-3.5 h-3.5 mr-0.5 shrink-0" /> {totalChangeDisplay} {unitLabel}
              </span>
            ) : (
              <span className="text-[#ccff00] inline-flex items-center whitespace-nowrap">
                <TrendingUp className="w-3.5 h-3.5 mr-0.5 shrink-0" /> +{totalChangeDisplay} {unitLabel}
              </span>
            )}
            <span className="text-slate-500 font-normal whitespace-nowrap">since start</span>
          </div>
        </div>

        {/* Goal Target */}
        <div className="p-4 rounded-2xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl relative overflow-hidden">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1 flex items-center justify-between">
            <span>Goal Target</span>
            <Target className="w-3.5 h-3.5 text-[#ccff00]" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl sm:text-4xl font-condensed font-black text-[#ccff00]">{targetDisplay}</span>
            <span className="text-xs font-mono font-bold text-[#8e95a5]">{unitLabel}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#8e95a5] font-mono font-bold">
            <span>{goalDiffDisplay} {unitLabel} left</span>
            <span className="text-[#ccff00]">{progressPercent}%</span>
          </div>
          <div className="w-full bg-[#14161f] border border-[#232734]/50 h-1.5 rounded-full overflow-hidden mt-1.5">
            <div className="bg-[#ccff00] h-full rounded-full transition-all" style={{ width: `${progressPercent}%` }}></div>
          </div>
        </div>

        {/* Weekly Trend Rate */}
        <div className="p-4 rounded-2xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl relative overflow-hidden">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">Weekly Pace</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl sm:text-4xl font-condensed font-black text-white">
              {rateWeekly > 0 ? `+${rateWeekly}` : rateWeekly}
            </span>
            <span className="text-xs font-mono font-bold text-[#8e95a5]">{unitLabel}/wk</span>
          </div>
          <div className="mt-2 text-xs font-mono font-bold">
            {Math.abs(rateWeekly) > 0.3 && Math.abs(rateWeekly) < 1.0 ? (
              <span className="text-[#ccff00] flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Optimal Pace
              </span>
            ) : Math.abs(rateWeekly) >= 1.0 ? (
              <span className="text-amber-400">Aggressive Pace</span>
            ) : (
              <span className="text-slate-400 font-normal">Steady Maintenance</span>
            )}
          </div>
        </div>

        {/* BMI & Health Category with Editable Height */}
        <div className="p-4 rounded-2xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5]">BMI Score</span>
            <button
              onClick={() => {
                setTempHeight(userProfile.heightCm || 175);
                setShowHeightModal(true);
              }}
              className="text-[10px] font-mono font-bold text-[#ccff00] hover:underline flex items-center gap-1 bg-[#14161f] px-2 py-0.5 rounded border border-[#232734]"
              title="Click to update athlete height"
            >
              <span>{userProfile?.heightCm || 175} cm</span>
              <span className="text-xs">✎</span>
            </button>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-condensed font-black text-white">{bmiInfo.bmi}</span>
            <span className="text-xs font-bold text-slate-500 font-mono">kg/m²</span>
          </div>
          <div className={`mt-1.5 text-xs font-bold truncate ${bmiInfo.color}`}>
            {bmiInfo.category}
          </div>
        </div>

      </div>

      {/* Main Interactive Weight Graph Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#1a1d26] gap-3">
          <div>
            <h3 className="text-lg font-condensed font-black text-white uppercase tracking-wider flex items-center gap-2">
              Weight Progression & 7-Day Trend
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono text-[#8e95a5] mt-1.5">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ccff00]"></span> Daily Weigh-In
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-white"></span> 7-Day Smoothed
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-3 h-0.5 bg-rose-400 border-b border-dashed border-rose-400"></span> Goal Line
              </span>
            </div>
          </div>

          {/* Time range buttons */}
          <div className="flex items-center bg-[#14161f] p-1 rounded-2xl border border-[#232734] self-start sm:self-auto gap-1">
            {['7d', '30d', '90d', 'all'].map((r) => (
              <button
                key={r}
                onClick={() => setSelectedRange(r)}
                className={`px-3 py-1 rounded-xl text-xs font-condensed font-black uppercase tracking-wider transition-all ${
                  selectedRange === r 
                    ? 'bg-[#ccff00] text-black shadow-md' 
                    : 'text-slate-400 hover:text-white hover:bg-[#1a1e2b]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* SVG Canvas Area */}
        <div className="mt-4 relative overflow-x-auto">
          {chartData ? (
            <div className="min-w-[650px] relative">
              <svg 
                viewBox={`0 0 ${chartData.width} ${chartData.height}`} 
                className="w-full h-auto drop-shadow-md select-none"
              >
                <defs>
                  <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ccff00" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#ccff00" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal reference grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                  const y = chartData.padding.top + chartData.chartH * pct;
                  const labelVal = (chartData.maxW - pct * (chartData.maxW - chartData.minW)).toFixed(1);
                  return (
                    <g key={i}>
                      <line 
                        x1={chartData.padding.left} 
                        y1={y} 
                        x2={chartData.width - chartData.padding.right} 
                        y2={y} 
                        stroke="#1a1d26" 
                        strokeDasharray="4 4" 
                      />
                      <text 
                        x={chartData.padding.left - 10} 
                        y={y + 4} 
                        fill="#8e95a5" 
                        fontSize="11" 
                        fontFamily="monospace"
                        textAnchor="end"
                      >
                        {labelVal}
                      </text>
                    </g>
                  );
                })}

                {/* Target Goal Dotted Line */}
                <line 
                  x1={chartData.padding.left} 
                  y1={chartData.targetY} 
                  x2={chartData.width - chartData.padding.right} 
                  y2={chartData.targetY} 
                  stroke="#f43f5e" 
                  strokeWidth="2" 
                  strokeDasharray="6 4" 
                />
                <text 
                  x={chartData.width - chartData.padding.right} 
                  y={chartData.targetY - 6} 
                  fill="#f43f5e" 
                  fontSize="11" 
                  fontWeight="bold"
                  textAnchor="end"
                >
                  Target ({chartData.target} {unitLabel})
                </text>

                {/* Shaded Area */}
                <path d={chartData.areaD} fill="url(#weightAreaGrad)" />

                {/* 7-day moving average curve (white) */}
                <path 
                  d={chartData.movPathD} 
                  fill="none" 
                  stroke="#ffffff" 
                  strokeWidth="2.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                />

                {/* Actual weight line (neon lime) */}
                <path 
                  d={chartData.pathD} 
                  fill="none" 
                  stroke="#ccff00" 
                  strokeWidth="3" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                />

                {/* Interactive Points */}
                {chartData.points.map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={hoveredPoint === i ? 6 : 3.5}
                    fill={hoveredPoint === i ? '#ffffff' : '#ccff00'}
                    stroke="#0c0d12"
                    strokeWidth="2"
                    className="cursor-pointer transition-all hover:scale-150"
                    onMouseEnter={() => setHoveredPoint(i)}
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                ))}

                {/* X-axis date labels */}
                {chartData.points.filter((_, i) => i % Math.max(1, Math.floor(chartData.points.length / 6)) === 0).map((p, i) => (
                  <text
                    key={i}
                    x={p.x}
                    y={chartData.height - 10}
                    fill="#8e95a5"
                    fontSize="11"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {p.item.date.slice(5)}
                  </text>
                ))}
              </svg>

              {/* Tooltip Overlay */}
              {hoveredPoint !== null && chartData.points[hoveredPoint] && (
                <div 
                  className="absolute pointer-events-none p-3 rounded-2xl bg-[#0c0d12] border border-[#232734] shadow-2xl text-xs z-20 space-y-1 backdrop-blur-md font-mono"
                  style={{
                    left: `${Math.min(chartData.points[hoveredPoint].x + 10, chartData.width - 160)}px`,
                    top: `${Math.max(10, chartData.points[hoveredPoint].y - 70)}px`
                  }}
                >
                  <div className="font-bold text-white border-b border-[#232734] pb-1 flex items-center justify-between gap-3">
                    <span>{chartData.points[hoveredPoint].item.date}</span>
                    <span className="text-[#ccff00] font-condensed font-black text-sm">{chartData.points[hoveredPoint].val} {unitLabel}</span>
                  </div>
                  {chartData.points[hoveredPoint].item.bodyFatPercent && (
                    <div className="text-[#8e95a5]">
                      Body Fat: <span className="text-white font-bold">{chartData.points[hoveredPoint].item.bodyFatPercent}%</span>
                    </div>
                  )}
                  {chartData.points[hoveredPoint].item.notes && (
                    <div className="text-slate-300 italic max-w-[180px] truncate">
                      "{chartData.points[hoveredPoint].item.notes}"
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-[#8e95a5]">
              No weight data available for this range. Click "Log Weigh-In" to begin!
            </div>
          )}
        </div>
      </div>

      {/* Weight History Table */}
      <div className="rounded-3xl bg-[#0c0d12] border border-[#1a1d26] overflow-hidden shadow-xl">
        <div className="p-4 sm:p-5 border-b border-[#1a1d26] flex items-center justify-between">
          <h3 className="font-condensed font-black uppercase text-white tracking-wider text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#ccff00]" />
            Weigh-In Log History
          </h3>
          <span className="text-xs text-[#8e95a5] font-mono font-bold">{sortedLogs.length} Entries Recorded</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-[#14161f] text-xs font-mono font-bold text-[#8e95a5] uppercase tracking-wider border-b border-[#1a1d26]">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Weight ({unitLabel})</th>
                <th className="py-3 px-4">7D Smoothed</th>
                <th className="py-3 px-4">Body Fat %</th>
                <th className="py-3 px-4">Energy</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a1d26]">
              {[...sortedLogs].reverse().map((entry) => {
                const displayW = isMetric ? entry.weightKg : kgToLbs(entry.weightKg);
                const displayAvg = entry.movingAvgKg ? (isMetric ? entry.movingAvgKg : kgToLbs(entry.movingAvgKg)) : displayW;
                return (
                  <tr key={entry.id} className="hover:bg-[#14161f]/50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-white">{entry.date}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#ccff00]">{displayW}</td>
                    <td className="py-3 px-4 font-mono text-xs text-white">{displayAvg}</td>
                    <td className="py-3 px-4 text-xs font-mono">{entry.bodyFatPercent ? `${entry.bodyFatPercent}%` : '-'}</td>
                    <td className="py-3 px-4 text-xs">
                      {entry.energyLevel ? '⭐'.repeat(entry.energyLevel) : '-'}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#8e95a5] max-w-xs truncate">{entry.notes || '-'}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDelete(entry.id)}
                        className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-[#14161f] transition-colors"
                        title="Delete log"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Weigh-In Modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl relative">
            <h2 className="text-xl font-condensed font-black uppercase text-white tracking-wider mb-4 flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#ccff00]" /> Log Daily Weigh-In
            </h2>

            <form onSubmit={handleSaveLog} className="space-y-4">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">Date</label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">
                  Weight ({unitLabel})
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder={isMetric ? "e.g. 78.5" : "e.g. 173.0"}
                  value={formWeight}
                  onChange={(e) => setFormWeight(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-xl font-bold focus:border-[#ccff00] focus:outline-none"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">
                  Body Fat % (Optional)
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 15.2"
                  value={formBodyFat}
                  onChange={(e) => setFormBodyFat(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">
                  Energy & Mood (1 to 5)
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      type="button"
                      key={lvl}
                      onClick={() => setFormEnergy(lvl)}
                      className={`flex-1 py-2 rounded-xl text-sm font-bold border transition-all ${
                        formEnergy === lvl 
                          ? 'bg-[#ccff00] text-black border-[#ccff00]' 
                          : 'bg-[#14161f] border-[#232734] text-slate-400 hover:text-white hover:bg-[#1a1e2b]'
                      }`}
                    >
                      {lvl}★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">
                  Notes / Tags
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fasted weigh-in, high sodium yesterday, feeling lean"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1a1d26]">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] text-slate-300 font-semibold text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black uppercase tracking-wider text-sm shadow-lg shadow-[#ccff00]/25 transition-all"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Athlete Height */}
      {showHeightModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0c0d12] border border-[#232734] rounded-3xl p-6 max-w-sm w-full shadow-2xl relative">
            <button
              onClick={() => setShowHeightModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-condensed font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#ccff00]" />
              Update Height & BMI
            </h3>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Enter your height in centimeters. Your BMI updates immediately.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#8e95a5] mb-1.5">
                  Athlete Height (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={tempHeight}
                  onChange={(e) => setTempHeight(parseFloat(e.target.value) || 0)}
                  className="w-full text-center font-mono font-bold text-2xl text-white py-3 rounded-2xl bg-[#14161f] border border-[#232734] focus:border-[#ccff00] focus:outline-none"
                  autoFocus
                />
              </div>

              {/* Preview Live Recalculated BMI */}
              {(() => {
                const previewBmi = calculateBMI(currentWeightKg, tempHeight);
                return (
                  <div className="p-3.5 rounded-2xl bg-[#14161f] border border-[#232734] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Recalculated BMI</span>
                      <div className="text-3xl font-condensed font-black text-white leading-none mt-0.5">
                        {previewBmi.bmi} <span className={`text-xs font-bold ${previewBmi.color}`}>• {previewBmi.category}</span>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-400">
                      @ {currentWeightKg} kg
                    </span>
                  </div>
                );
              })()}

              <button
                onClick={() => {
                  if (tempHeight > 0) {
                    setUserProfile(prev => ({ ...prev, heightCm: tempHeight }));
                    setShowHeightModal(false);
                  }
                }}
                className="w-full py-3.5 rounded-2xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-sm tracking-wider uppercase transition-all shadow-lg shadow-[#ccff00]/25"
              >
                Save & Apply BMI
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteId)}
        title="Delete Weight Entry?"
        message="This will remove the selected weigh-in from your history."
        confirmText="Delete"
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          setWeightLogs(weightLogs.filter(l => l.id !== pendingDeleteId));
          setPendingDeleteId(null);
        }}
      />

    </div>
  );
}
