import React, { useState, useEffect } from 'react';
import {
  Watch,
  HeartPulse,
  Flame,
  Footprints,
  Clock,
  Moon,
  Upload,
  Check,
  X,
  Copy,
  Edit3
} from 'lucide-react';
import { apiSyncAppleWatch, apiSyncSteps, getConfiguredBackendUrl } from '../utils/apiClient';

function extractAttr(tag, name) {
  const m = tag.match(new RegExp(`${name}="([^"]*)"`));
  return m ? m[1] : '';
}

function parseAppleHealthXmlChunked(file) {
  return new Promise((resolve, reject) => {
    const CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB slices for huge export.xml files
    const reader = new FileReader();
    let offset = 0;
    let tail = '';
    const dailyMap = {};

    const ensureDay = (d) => {
      if (!dailyMap[d]) {
        dailyMap[d] = {
          date: d,
          steps: 0,
          activeCalories: 0,
          exerciseMinutes: 0,
          hrSum: 0,
          hrCount: 0,
          hrMax: 0,
          restingHr: 0,
          sleepMins: 0,
          weightKg: null,
          sourceName: 'Apple Watch'
        };
      }
      return dailyMap[d];
    };

    const processText = (text) => {
      const lines = (tail + text).split('\n');
      tail = lines.pop() || '';

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.includes('<Record ')) continue;

        const type = extractAttr(line, 'type');
        const startDate = extractAttr(line, 'startDate');
        if (!startDate || startDate.length < 10) continue;
        const day = startDate.slice(0, 10);

        if (type === 'HKQuantityTypeIdentifierStepCount') {
          const val = parseFloat(extractAttr(line, 'value'));
          if (!Number.isNaN(val)) ensureDay(day).steps += Math.round(val);
        } else if (type === 'HKQuantityTypeIdentifierActiveEnergyBurned') {
          const val = parseFloat(extractAttr(line, 'value'));
          if (!Number.isNaN(val)) ensureDay(day).activeCalories += val;
        } else if (type === 'HKQuantityTypeIdentifierAppleExerciseTime') {
          const val = parseFloat(extractAttr(line, 'value'));
          if (!Number.isNaN(val)) ensureDay(day).exerciseMinutes += val;
        } else if (type === 'HKQuantityTypeIdentifierHeartRate') {
          const val = parseFloat(extractAttr(line, 'value'));
          if (!Number.isNaN(val)) {
            const entry = ensureDay(day);
            entry.hrSum += val;
            entry.hrCount += 1;
            if (val > entry.hrMax) entry.hrMax = Math.round(val);
          }
        } else if (type === 'HKQuantityTypeIdentifierRestingHeartRate') {
          const val = parseFloat(extractAttr(line, 'value'));
          if (!Number.isNaN(val)) ensureDay(day).restingHr = Math.round(val);
        } else if (type === 'HKQuantityTypeIdentifierBodyMass') {
          const val = parseFloat(extractAttr(line, 'value'));
          const unit = extractAttr(line, 'unit');
          if (!Number.isNaN(val)) {
            ensureDay(day).weightKg = Number((unit === 'lb' ? val * 0.453592 : val).toFixed(1));
          }
        } else if (type === 'HKCategoryTypeIdentifierSleepAnalysis') {
          const endDate = extractAttr(line, 'endDate');
          const val = extractAttr(line, 'value');
          if (endDate && !val.includes('InBed') && !val.includes('Awake')) {
            const diffMs = new Date(endDate.replace(' ', 'T')) - new Date(startDate.replace(' ', 'T'));
            if (diffMs > 0 && diffMs < 16 * 3600 * 1000) {
              ensureDay(day).sleepMins += diffMs / 60000;
            }
          }
        }
      }
    };

    const readNext = () => {
      if (offset >= file.size) {
        if (tail) processText('\n');
        const sortedDays = Object.values(dailyMap).sort((a, b) => b.date.localeCompare(a.date));
        resolve(sortedDays.slice(0, 30));
        return;
      }
      const slice = file.slice(offset, offset + CHUNK_SIZE);
      reader.readAsText(slice);
    };

    reader.onload = (e) => {
      processText(e.target.result || '');
      offset += CHUNK_SIZE;
      readNext();
    };
    reader.onerror = () => reject(new Error('Failed reading Apple Health export file.'));
    readNext();
  });
}

export default function AppleWatchSyncCard({
  appleWatchData,
  setAppleWatchData,
  todaySteps,
  setTodaySteps,
  stepLogs,
  setStepLogs,
  userProfile,
  setWeightLogs,
  setUserProfile,
  onRecordActivity,
  compact = false
}) {
  const [showExtractModal, setShowExtractModal] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [manualForm, setManualForm] = useState({
    steps: appleWatchData?.steps ?? todaySteps?.steps ?? 8420,
    activeCalories: appleWatchData?.activeCalories ?? 460,
    avgHeartRate: appleWatchData?.avgHeartRate ?? 74,
    restingHeartRate: appleWatchData?.restingHeartRate ?? 58,
    exerciseMinutes: appleWatchData?.exerciseMinutes ?? 42,
    sleepHours: appleWatchData?.sleepHours ?? 7.4
  });

  // Support URL query parameter sync from iPhone Apple Shortcuts (?watchSteps=9800&watchHr=72&watchKcal=510...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hasWatch = params.has('watchSteps') || params.has('watchHr') || params.has('watchKcal');
    if (!hasWatch) return;

    const nextWatch = {
      ...appleWatchData,
      connected: true,
      deviceName: params.get('watchModel') || appleWatchData?.deviceName || 'Apple Watch',
      date: new Date().toISOString().split('T')[0],
      steps: parseInt(params.get('watchSteps') || appleWatchData?.steps || 0, 10),
      activeCalories: parseInt(params.get('watchKcal') || appleWatchData?.activeCalories || 0, 10),
      avgHeartRate: parseInt(params.get('watchHr') || appleWatchData?.avgHeartRate || 0, 10),
      restingHeartRate: parseInt(params.get('watchRhr') || appleWatchData?.restingHeartRate || 58, 10),
      exerciseMinutes: parseInt(params.get('watchMins') || appleWatchData?.exerciseMinutes || 0, 10),
      sleepHours: parseFloat(params.get('watchSleep') || appleWatchData?.sleepHours || 7.2),
      syncedAt: new Date().toISOString(),
      source: 'iphone-shortcut'
    };

    ['watchSteps', 'watchHr', 'watchKcal', 'watchRhr', 'watchMins', 'watchSleep', 'watchModel'].forEach((k) =>
      params.delete(k)
    );
    const clean = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${clean ? `?${clean}` : ''}${window.location.hash}`);

    applyExtractedWatchData(nextWatch);
  }, []);

  const applyExtractedWatchData = (nextData) => {
    if (setAppleWatchData) setAppleWatchData(nextData);
    apiSyncAppleWatch(nextData).catch(() => {});

    // Sync Apple Watch steps directly into StepTrackerCard state
    if (typeof nextData.steps === 'number' && nextData.steps > 0 && setTodaySteps) {
      const heightM = (userProfile?.heightCm || 175) / 100;
      const strideM = heightM * 0.415;
      const updatedSteps = {
        ...todaySteps,
        date: nextData.date || new Date().toISOString().split('T')[0],
        steps: nextData.steps,
        goal: todaySteps?.goal || 10000,
        distanceKm: parseFloat(((nextData.steps * strideM) / 1000).toFixed(2)),
        caloriesBurned: nextData.activeCalories || Math.round(nextData.steps * 0.04),
        activeMinutes: nextData.exerciseMinutes || Math.round(nextData.steps / 110),
        source: 'apple-watch'
      };
      setTodaySteps(updatedSteps);
      apiSyncSteps(updatedSteps).catch(() => {});
      if (setStepLogs) {
        setStepLogs((prev) => [...(prev || []).filter((l) => l.date !== updatedSteps.date), updatedSteps]);
      }
    }

    if (onRecordActivity) {
      onRecordActivity({
        type: 'watch',
        date: nextData.date,
        title: `Apple Watch Synced (${nextData.source || 'Watch'})`,
        description: `${(nextData.steps || 0).toLocaleString()} steps • ${nextData.activeCalories || 0} kcal • ${nextData.avgHeartRate || 0} bpm avg HR`,
        icon: 'Sparkles',
        badgeColor: 'cyan'
      });
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtracting(true);
    setErrorMsg('');

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xml')) {
        const days = await parseAppleHealthXmlChunked(file);
        if (!days.length) {
          setErrorMsg('No Apple Health <Record> step/heart-rate rows found in XML.');
          setExtracting(false);
          return;
        }
        const latest = days[0];
        const avgHr = latest.hrCount > 0 ? Math.round(latest.hrSum / latest.hrCount) : (appleWatchData?.avgHeartRate || 72);
        const extracted = {
          connected: true,
          deviceName: 'Apple Watch (export.xml)',
          date: latest.date,
          steps: latest.steps || appleWatchData?.steps || 0,
          activeCalories: Math.round(latest.activeCalories || 0),
          avgHeartRate: avgHr,
          maxHeartRate: latest.hrMax || avgHr,
          restingHeartRate: latest.restingHr || appleWatchData?.restingHeartRate || 58,
          exerciseMinutes: Math.round(latest.exerciseMinutes || 0),
          sleepHours: Number((latest.sleepMins / 60).toFixed(1)) || 7.2,
          extractedDays: days.length,
          recentDays: days.slice(0, 7).map((d) => ({
            date: d.date,
            steps: d.steps,
            activeCalories: Math.round(d.activeCalories),
            avgHeartRate: d.hrCount > 0 ? Math.round(d.hrSum / d.hrCount) : 0,
            exerciseMinutes: Math.round(d.exerciseMinutes)
          })),
          syncedAt: new Date().toISOString(),
          source: 'apple-health-xml'
        };

        if (latest.weightKg && setWeightLogs && setUserProfile) {
          setWeightLogs((prev) => [
            ...(prev || []).filter((w) => w.date !== latest.date),
            { id: `w_aw_${Date.now()}`, date: latest.date, weightKg: latest.weightKg, notes: 'Extracted from Apple Health' }
          ]);
          setUserProfile((prev) => ({ ...prev, currentWeightKg: latest.weightKg }));
        }

        applyExtractedWatchData(extracted);
        setNotice(`Extracted ${days.length} days from Apple Health (${latest.date}: ${extracted.steps.toLocaleString()} steps)!`);
        setTimeout(() => setNotice(''), 5000);
      } else if (lower.endsWith('.json')) {
        const text = await file.text();
        const json = JSON.parse(text);
        const metrics = json.data?.metrics || json;
        const extracted = {
          connected: true,
          deviceName: json.deviceName || 'Apple Watch (JSON)',
          date: json.date || new Date().toISOString().split('T')[0],
          steps: parseInt(json.steps ?? metrics.steps ?? 0, 10),
          activeCalories: parseInt(json.activeCalories ?? json.activeEnergy ?? metrics.activeEnergy ?? 0, 10),
          avgHeartRate: parseInt(json.avgHeartRate ?? json.heartRate ?? metrics.heartRate ?? 72, 10),
          restingHeartRate: parseInt(json.restingHeartRate ?? metrics.restingHeartRate ?? 58, 10),
          exerciseMinutes: parseInt(json.exerciseMinutes ?? metrics.exerciseMinutes ?? 30, 10),
          sleepHours: parseFloat(json.sleepHours ?? metrics.sleepHours ?? 7.3),
          syncedAt: new Date().toISOString(),
          source: 'apple-health-json'
        };
        applyExtractedWatchData(extracted);
        setNotice(`Imported Apple Watch JSON (${extracted.steps.toLocaleString()} steps)!`);
        setTimeout(() => setNotice(''), 5000);
      } else {
        setErrorMsg('Please select an Apple Health export.xml or Health JSON file.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed parsing Apple Watch export file.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveManual = (e) => {
    e.preventDefault();
    const nextData = {
      connected: true,
      deviceName: 'Apple Watch',
      date: new Date().toISOString().split('T')[0],
      steps: parseInt(manualForm.steps, 10) || 0,
      activeCalories: parseInt(manualForm.activeCalories, 10) || 0,
      avgHeartRate: parseInt(manualForm.avgHeartRate, 10) || 0,
      restingHeartRate: parseInt(manualForm.restingHeartRate, 10) || 0,
      exerciseMinutes: parseInt(manualForm.exerciseMinutes, 10) || 0,
      sleepHours: parseFloat(manualForm.sleepHours) || 0,
      syncedAt: new Date().toISOString(),
      source: 'apple-watch-manual'
    };
    applyExtractedWatchData(nextData);
    setNotice('Apple Watch metrics synced & saved!');
    setTimeout(() => setNotice(''), 4000);
    setShowExtractModal(false);
  };

  const backendOrigin =
    getConfiguredBackendUrl() ||
    (typeof window !== 'undefined' && !window.location.hostname.endsWith('github.io')
      ? window.location.origin
      : 'https://gymtrack-tribe-tarang-s-project.vercel.app');
  const webhookUrl = `${backendOrigin}/api/integrations/apple-watch`;

  const w = appleWatchData || {};

  return (
    <div className={`rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl ${compact ? 'p-4' : 'p-5 space-y-3'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
            <Watch className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-condensed font-black uppercase tracking-wider text-white truncate">
                Apple Watch Health Sync
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border ${
                  w.connected
                    ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {w.connected ? 'Synced' : 'Ready'}
              </span>
            </div>
            <p className="text-[10px] font-mono text-slate-400 truncate">
              {w.syncedAt ? `${w.deviceName || 'Apple Watch'} • ${w.date || 'Today'}` : 'Import export.xml or iPhone Shortcut webhook'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowExtractModal(true)}
          className="px-2.5 py-1.5 rounded-xl bg-[#14161f] hover:bg-[#1b1f2c] border border-[#232734] text-[10px] font-bold uppercase tracking-wider text-cyan-300 hover:text-white flex items-center gap-1 shrink-0 transition-colors"
        >
          <Upload className="w-3 h-3" />
          <span>Extract / Edit</span>
        </button>
      </div>

      {notice && (
        <div className="mt-2 p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" /> {notice}
        </div>
      )}

      {/* Vitals Grid */}
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        <div className="p-2 rounded-xl bg-[#12141c] border border-[#1e222f]">
          <HeartPulse className="w-3.5 h-3.5 text-rose-400 mx-auto mb-1" />
          <div className="text-sm font-condensed font-black text-white leading-none">{w.avgHeartRate || 74}</div>
          <div className="text-[9px] font-mono text-slate-500 uppercase mt-0.5">Avg BPM</div>
        </div>
        <div className="p-2 rounded-xl bg-[#12141c] border border-[#1e222f]">
          <Flame className="w-3.5 h-3.5 text-orange-400 mx-auto mb-1" />
          <div className="text-sm font-condensed font-black text-white leading-none">{w.activeCalories || 460}</div>
          <div className="text-[9px] font-mono text-slate-500 uppercase mt-0.5">Active Cal</div>
        </div>
        <div className="p-2 rounded-xl bg-[#12141c] border border-[#1e222f]">
          <Clock className="w-3.5 h-3.5 text-[#ccff00] mx-auto mb-1" />
          <div className="text-sm font-condensed font-black text-white leading-none">{w.exerciseMinutes || 42}m</div>
          <div className="text-[9px] font-mono text-slate-500 uppercase mt-0.5">Exercise</div>
        </div>
        <div className="p-2 rounded-xl bg-[#12141c] border border-[#1e222f]">
          <Moon className="w-3.5 h-3.5 text-indigo-400 mx-auto mb-1" />
          <div className="text-sm font-condensed font-black text-white leading-none">{w.sleepHours || 7.4}h</div>
          <div className="text-[9px] font-mono text-slate-500 uppercase mt-0.5">Sleep</div>
        </div>
      </div>

      {/* Extract / Shortcuts Modal */}
      {showExtractModal && (
        <div
          onClick={() => setShowExtractModal(false)}
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0c0d12] border border-[#232734] p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1a1d26]">
              <div className="flex items-center gap-2">
                <Watch className="w-5 h-5 text-cyan-400" />
                <h3 className="font-condensed font-black text-lg text-white uppercase tracking-wider">
                  Apple Watch Data Extractor
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExtractModal(false)}
                className="w-8 h-8 rounded-full bg-[#14161f] text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">{errorMsg}</div>
            )}

            {/* 1. File Extractor (Apple Health export.xml or JSON) */}
            <div className="p-3.5 rounded-2xl bg-[#12141c] border border-[#232734] space-y-2.5">
              <div className="text-xs font-black text-white uppercase">1. Extract Apple Health Export (.xml / .json)</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                On iPhone: <strong>Health app → Profile → Export All Health Data</strong>, unzip and pick <code className="text-cyan-300">export.xml</code> to extract Watch Steps, Active Calories, Heart Rate, Exercise Mins, Sleep &amp; Weight.
              </p>
              <label className="w-full py-2.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-all">
                <Upload className="w-4 h-4" />
                <span>{extracting ? 'Parsing Apple Health Records...' : 'Choose export.xml / .json'}</span>
                <input type="file" accept=".xml,.json" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            {/* 2. iPhone Shortcuts Webhook */}
            <div className="p-3.5 rounded-2xl bg-[#12141c] border border-[#232734] space-y-2">
              <div className="text-xs font-black text-white uppercase">2. Automatic iPhone Shortcut Webhook</div>
              <p className="text-[11px] text-slate-400">
                Use Apple Shortcuts (<strong>Get Contents of URL → POST JSON</strong>) to push Apple Watch metrics live:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-black/50 px-2.5 py-1.5 rounded-lg text-[10px] font-mono text-cyan-300 truncate">
                  {webhookUrl}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(webhookUrl);
                    setCopiedWebhook(true);
                    setTimeout(() => setCopiedWebhook(false), 2000);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1a1d28] text-white text-[10px] font-bold flex items-center gap-1 shrink-0"
                >
                  {copiedWebhook ? <Check className="w-3 h-3 text-[#ccff00]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* 3. Direct Manual / Live Edit */}
            <form onSubmit={handleSaveManual} className="p-3.5 rounded-2xl bg-[#12141c] border border-[#232734] space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-white uppercase">
                <Edit3 className="w-3.5 h-3.5 text-[#ccff00]" />
                <span>3. Quick Update Watch Vitals</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[9px] font-mono uppercase text-slate-400 mb-1">Steps</label>
                  <input
                    type="number"
                    value={manualForm.steps}
                    onChange={(e) => setManualForm({ ...manualForm, steps: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#181b25] border border-[#252a38] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-mono uppercase text-slate-400 mb-1">Active Cal</label>
                  <input
                    type="number"
                    value={manualForm.activeCalories}
                    onChange={(e) => setManualForm({ ...manualForm, activeCalories: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#181b25] border border-[#252a38] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-mono uppercase text-slate-400 mb-1">Avg BPM</label>
                  <input
                    type="number"
                    value={manualForm.avgHeartRate}
                    onChange={(e) => setManualForm({ ...manualForm, avgHeartRate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#181b25] border border-[#252a38] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-mono uppercase text-slate-400 mb-1">Rest BPM</label>
                  <input
                    type="number"
                    value={manualForm.restingHeartRate}
                    onChange={(e) => setManualForm({ ...manualForm, restingHeartRate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#181b25] border border-[#252a38] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-mono uppercase text-slate-400 mb-1">Exercise m</label>
                  <input
                    type="number"
                    value={manualForm.exerciseMinutes}
                    onChange={(e) => setManualForm({ ...manualForm, exerciseMinutes: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#181b25] border border-[#252a38] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-mono uppercase text-slate-400 mb-1">Sleep hrs</label>
                  <input
                    type="number"
                    step="0.1"
                    value={manualForm.sleepHours}
                    onChange={(e) => setManualForm({ ...manualForm, sleepHours: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#181b25] border border-[#252a38] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-black text-xs uppercase tracking-wider"
              >
                Save &amp; Sync Watch Vitals
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
