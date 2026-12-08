import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Footprints,
  Flame,
  MapPin,
  Clock,
  Sliders,
  Check,
  X,
  Smartphone,
  BarChart3,
  RefreshCw,
  Upload,
  Copy,
  Radio
} from 'lucide-react';
import { apiSyncSteps } from '../utils/apiClient';

function buildStepSnapshot(prev, steps, goal, strideM, source) {
  const safeSteps = Math.max(0, parseInt(steps, 10) || 0);
  const safeGoal = Math.max(500, parseInt(goal ?? prev?.goal, 10) || 10000);
  const today = new Date().toISOString().split('T')[0];
  return {
    ...prev,
    date: today,
    steps: safeSteps,
    goal: safeGoal,
    distanceKm: parseFloat(((safeSteps * strideM) / 1000).toFixed(2)),
    caloriesBurned: Math.round(safeSteps * 0.04),
    activeMinutes: Math.round(safeSteps / 110),
    source: source || prev?.source || 'pedometer'
  };
}

export default function StepTrackerCard({
  todaySteps,
  setTodaySteps,
  stepLogs,
  setStepLogs,
  userProfile,
  onOpenMobileModal
}) {
  const [isSensorActive, setIsSensorActive] = useState(false);
  const [sensorStatus, setSensorStatus] = useState('initializing'); // 'initializing', 'active', 'needs_tap', 'denied', 'unsupported'
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showHealthSyncModal, setShowHealthSyncModal] = useState(false);
  const [tempGoal, setTempGoal] = useState(todaySteps?.goal || 10000);
  const [tempSteps, setTempSteps] = useState(todaySteps?.steps || 8420);
  const [recentStepPulse, setRecentStepPulse] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [copiedShortcutUrl, setCopiedShortcutUrl] = useState(false);
  const [liveSessionSteps, setLiveSessionSteps] = useState(0);
  const [nativeBridgeState, setNativeBridgeState] = useState(null);

  // Stride length formula: height in meters * 0.415
  const heightM = (userProfile?.heightCm || 175) / 100;
  const strideM = heightM * 0.415;

  const currentSteps = todaySteps?.steps || 0;
  const stepGoal = todaySteps?.goal || 10000;
  const progressPct = Math.min(100, Math.round((currentSteps / stepGoal) * 100));
  const distanceKm = todaySteps?.distanceKm ?? parseFloat(((currentSteps * strideM) / 1000).toFixed(2));
  const caloriesBurned = todaySteps?.caloriesBurned ?? Math.round(currentSteps * 0.04);
  const activeMinutes = todaySteps?.activeMinutes ?? Math.round(currentSteps / 110);

  // Adaptive gravity-filtered motion detection refs
  const gravityRef = useRef(9.81);
  const lastStepTimeRef = useRef(0);
  const aboveThresholdRef = useRef(false);
  const wakeLockRef = useRef(null);

  const commitStepsUpdate = useCallback(
    (computeNext) => {
      setTodaySteps((prev) => {
        const updated = computeNext(prev);
        apiSyncSteps(updated);
        if (setStepLogs) {
          setStepLogs((prevLogs) => [
            ...(prevLogs || []).filter((l) => l.date !== updated.date),
            updated
          ]);
        }
        return updated;
      });
    },
    [setTodaySteps, setStepLogs]
  );

  // 1. Direct URL query import (?steps=9540 from iPhone Apple Health Shortcuts or Android Health Connect shortcut)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlStepsRaw = params.get('steps');
    if (urlStepsRaw !== null) {
      const parsed = parseInt(urlStepsRaw, 10);
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 200000) {
        commitStepsUpdate((prev) =>
          buildStepSnapshot(prev, parsed, prev?.goal || 10000, strideM, 'phone-health-sync')
        );
        setSyncNotice(`Synced ${parsed.toLocaleString()} steps from Phone Health`);
        setTimeout(() => setSyncNotice(''), 5000);
      }
      params.delete('steps');
      const cleanSearch = params.toString();
      const nextUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [commitStepsUpdate, strideM]);

  // 1.5 Native Android Health Connect & OnePlus Hardware Step Counter Bridge
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applyNativeSteps = (detail) => {
      if (!detail || !detail.isNativeAndroid) return;
      setNativeBridgeState(detail);
      if (typeof detail.steps === 'number' && detail.steps >= 0) {
        commitStepsUpdate((prev) =>
          buildStepSnapshot(prev, detail.steps, prev?.goal || 10000, strideM, detail.source || 'health-connect')
        );
      }
    };

    const handleNativeEvent = (event) => applyNativeSteps(event.detail);
    window.addEventListener('nativePhoneSteps', handleNativeEvent);

    if (window.TribeAndroidBridge) {
      try {
        const initial = JSON.parse(window.TribeAndroidBridge.getStepStatusJson());
        applyNativeSteps(initial);
      } catch {
        // Ignore parse error
      }
      window.TribeAndroidBridge.refreshStepsNow();
    }

    return () => {
      window.removeEventListener('nativePhoneSteps', handleNativeEvent);
    };
  }, [commitStepsUpdate, strideM]);

  // 2. Auto-start mobile hardware accelerometer on mount when permitted without gesture (Android/Chrome)
  useEffect(() => {
    const savedPref = localStorage.getItem('gymtrack_pedometer_enabled');
    if (savedPref === 'false') {
      setIsSensorActive(false);
      setSensorStatus('idle');
      return;
    }

    if (typeof window === 'undefined' || typeof window.DeviceMotionEvent === 'undefined') {
      setSensorStatus('unsupported');
      return;
    }

    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      // iOS 13+ requires an explicit tap gesture before granting sensor access
      setIsSensorActive(false);
      setSensorStatus('needs_tap');
    } else {
      // Android / Mobile Chrome exposes devicemotion automatically
      setIsSensorActive(true);
      setSensorStatus('active');
    }
  }, []);

  // 3. Hardware Accelerometer Pedometer Listener (band-pass gravity removal + cadence debounce)
  useEffect(() => {
    if (!isSensorActive) return;

    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity;
      const lin = event.acceleration;

      let dynamicDelta = 0;
      if (lin && lin.x !== null && lin.y !== null && lin.z !== null) {
        dynamicDelta = Math.sqrt(lin.x * lin.x + lin.y * lin.y + lin.z * lin.z);
      } else if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
        const rawMag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
        gravityRef.current = 0.9 * gravityRef.current + 0.1 * rawMag;
        dynamicDelta = Math.abs(rawMag - gravityRef.current);
      } else {
        return;
      }

      const now = Date.now();
      const STEP_THRESHOLD = 1.65; // m/s^2 dynamic vertical acceleration impulse
      const MIN_CADENCE_MS = 280; // ~214 spm max human running cadence

      if (dynamicDelta > STEP_THRESHOLD && !aboveThresholdRef.current && now - lastStepTimeRef.current > MIN_CADENCE_MS) {
        aboveThresholdRef.current = true;
        lastStepTimeRef.current = now;

        setRecentStepPulse(true);
        setTimeout(() => setRecentStepPulse(false), 180);
        if (navigator.vibrate) navigator.vibrate(20);

        setLiveSessionSteps((s) => s + 1);
        commitStepsUpdate((prev) =>
          buildStepSnapshot(prev, (prev?.steps || 0) + 1, prev?.goal || 10000, strideM, 'pedometer')
        );
      } else if (dynamicDelta < STEP_THRESHOLD * 0.55) {
        aboveThresholdRef.current = false;
      }
    };

    window.addEventListener('devicemotion', handleMotion, true);

    // Request Screen Wake Lock while sensor is actively tracking on mobile
    if (navigator.wakeLock && navigator.wakeLock.request) {
      navigator.wakeLock
        .request('screen')
        .then((lock) => {
          wakeLockRef.current = lock;
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('devicemotion', handleMotion, true);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [isSensorActive, strideM, commitStepsUpdate]);

  // Handle manual sensor toggle (including iOS DeviceMotion permission request)
  const handleToggleSensor = async () => {
    if (isSensorActive) {
      setIsSensorActive(false);
      setSensorStatus('idle');
      localStorage.setItem('gymtrack_pedometer_enabled', 'false');
      return;
    }

    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const perm = await DeviceMotionEvent.requestPermission();
        if (perm === 'granted') {
          localStorage.setItem('gymtrack_pedometer_enabled', 'true');
          setIsSensorActive(true);
          setSensorStatus('active');
        } else {
          setSensorStatus('denied');
        }
      } catch (err) {
        console.warn('Motion permission error', err);
        setSensorStatus('denied');
      }
    } else if (typeof window.DeviceMotionEvent !== 'undefined') {
      localStorage.setItem('gymtrack_pedometer_enabled', 'true');
      setIsSensorActive(true);
      setSensorStatus('active');
    } else {
      setSensorStatus('unsupported');
    }
  };

  // Quick manual add helper (+500 or +1000)
  const handleAddManualSteps = (amount) => {
    commitStepsUpdate((prev) =>
      buildStepSnapshot(prev, (prev?.steps || 0) + amount, prev?.goal || 10000, strideM, 'manual')
    );
    if (navigator.vibrate) navigator.vibrate(40);
  };

  // Save custom goal or calibrated steps
  const handleSaveGoalModal = (e) => {
    e.preventDefault();
    commitStepsUpdate((prev) =>
      buildStepSnapshot(prev, tempSteps, tempGoal, strideM, 'calibrated')
    );
    setShowGoalModal(false);
  };

  // Parse Apple Health XML, Google Fit JSON/CSV, or plain step export files
  const handleImportHealthFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const today = new Date().toISOString().split('T')[0];
      let extractedSteps = null;

      // 1. JSON (Google Fit / Health Connect / TRIBE backup)
      if (file.name.endsWith('.json')) {
        const parsed = JSON.parse(text);
        if (typeof parsed.steps === 'number') {
          extractedSteps = parsed.steps;
        } else if (parsed.todaySteps?.steps) {
          extractedSteps = parsed.todaySteps.steps;
        } else if (Array.isArray(parsed['Data Points'])) {
          const sum = parsed['Data Points'].reduce(
            (acc, dp) => acc + (dp?.fitValue?.[0]?.value?.intVal || 0),
            0
          );
          if (sum > 0) extractedSteps = sum;
        }
      }

      // 2. Apple Health XML (HKQuantityTypeIdentifierStepCount)
      if (extractedSteps === null && (file.name.endsWith('.xml') || text.includes('HKQuantityTypeIdentifierStepCount'))) {
        const todayRegex = new RegExp(
          `HKQuantityTypeIdentifierStepCount[^>]*startDate="${today}[^"]*"[^>]*value="(\\d+)"`,
          'g'
        );
        let match;
        let total = 0;
        while ((match = todayRegex.exec(text)) !== null) {
          total += parseInt(match[1], 10) || 0;
        }
        if (total > 0) extractedSteps = total;
      }

      // 3. CSV (Google Fit Daily activity metrics / generic date,steps CSV)
      if (extractedSteps === null && file.name.endsWith('.csv')) {
        const lines = text.split(/\r?\n/);
        const todayLine = lines.find((l) => l.includes(today)) || lines[lines.length - 1];
        const nums = todayLine?.match(/\b(\d{2,6})\b/g);
        if (nums && nums.length > 0) {
          extractedSteps = parseInt(nums[nums.length - 1], 10);
        }
      }

      if (extractedSteps !== null && extractedSteps >= 0) {
        commitStepsUpdate((prev) =>
          buildStepSnapshot(prev, extractedSteps, prev?.goal || 10000, strideM, 'health-file-import')
        );
        setSyncNotice(`Imported ${extractedSteps.toLocaleString()} steps from ${file.name}`);
        setShowHealthSyncModal(false);
        setTimeout(() => setSyncNotice(''), 5000);
      } else {
        setSyncNotice(`Could not find today's (${today}) step count inside ${file.name}`);
        setTimeout(() => setSyncNotice(''), 5000);
      }
    } catch {
      setSyncNotice('Invalid health export file format.');
      setTimeout(() => setSyncNotice(''), 4000);
    } finally {
      e.target.value = '';
    }
  };

  const baseAppUrl =
    typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname)
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://tarang18.github.io/gymtrack/';

  const handleCopyShortcutUrl = () => {
    navigator.clipboard.writeText(`${baseAppUrl}?steps=`);
    setCopiedShortcutUrl(true);
    setTimeout(() => setCopiedShortcutUrl(false), 2500);
  };

  return (
    <div className="rounded-3xl bg-[#0c0d12] border border-[#1a1d26] p-5 shadow-xl relative overflow-hidden transition-all">

      {/* Background ambient neon glow */}
      <div className="absolute top-0 right-0 w-36 h-36 bg-[#ccff00]/5 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#1a1d26]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center transition-all ${
              recentStepPulse
                ? 'bg-[#ccff00] text-black scale-110 shadow-lg shadow-[#ccff00]/40'
                : 'bg-[#14161f] border border-[#232734] text-[#ccff00]'
            }`}
          >
            <Footprints className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-condensed font-black uppercase text-white tracking-wider text-base leading-none">
              Daily Steps Counter
            </h3>
            <p className="text-[10px] font-mono text-[#8e95a5] uppercase mt-0.5 truncate">
              {nativeBridgeState?.isNativeAndroid
                ? nativeBridgeState.source === 'health-connect'
                  ? `Health Connect · ${nativeBridgeState.deviceModel || 'Phone Sync'}`
                  : nativeBridgeState.source === 'hardware-step-counter'
                  ? `Hardware Step Sensor · ${nativeBridgeState.deviceModel || 'Live'}`
                  : 'Tap Allow Health to read phone steps'
                : isSensorActive
                ? `Auto Sensor Live${liveSessionSteps > 0 ? ` · +${liveSessionSteps} walked` : ''}`
                : sensorStatus === 'needs_tap'
                ? 'Tap Sensor to Allow iPhone Motion'
                : 'Active Walking & Calorie Burn'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Pedometer Sensor Toggle */}
          <button
            onClick={handleToggleSensor}
            className={`px-2.5 py-1.5 rounded-xl text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
              isSensorActive
                ? 'bg-[#ccff00]/20 border-[#ccff00] text-[#ccff00] shadow-sm shadow-[#ccff00]/30'
                : sensorStatus === 'needs_tap'
                ? 'bg-amber-500/15 border-amber-400/60 text-amber-300 animate-pulse'
                : 'bg-[#14161f] border-[#232734] text-slate-400 hover:text-white hover:border-[#3b4256]'
            }`}
            title="Toggle Live Mobile Accelerometer Sensor"
          >
            <span className={`w-2 h-2 rounded-full ${isSensorActive ? 'bg-[#ccff00] animate-ping' : 'bg-slate-600'}`} />
            <span>
              {isSensorActive
                ? 'Live ON'
                : sensorStatus === 'needs_tap'
                ? 'Allow Sensor'
                : 'Sensor OFF'}
            </span>
          </button>

          {/* Phone Health Sync Button */}
          <button
            onClick={() => {
              if (window.TribeAndroidBridge) {
                window.TribeAndroidBridge.refreshStepsNow();
                setSyncNotice('Refreshing steps from OnePlus / Health Connect...');
                setTimeout(() => setSyncNotice(''), 2500);
              } else {
                setShowHealthSyncModal(true);
              }
            }}
            className="p-1.5 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00]/50 text-[#ccff00] transition-colors"
            title="Fetch Steps from Phone Health (Apple Health / Google Fit)"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          {/* Quick Config Button */}
          <button
            onClick={() => {
              setTempGoal(stepGoal);
              setTempSteps(currentSteps);
              setShowGoalModal(true);
            }}
            className="p-1.5 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] text-slate-400 hover:text-white transition-colors"
            title="Set Daily Step Goal & Calibrate"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sync / Sensor Feedback Banner */}
      {(syncNotice ||
        (nativeBridgeState?.isNativeAndroid && nativeBridgeState.source === 'permission-needed') ||
        (!nativeBridgeState?.isNativeAndroid && (sensorStatus === 'needs_tap' || sensorStatus === 'denied'))) && (
        <div
          className={`mt-3 px-3 py-2 rounded-xl text-[11px] font-mono flex items-center justify-between gap-2 border ${
            syncNotice
              ? 'bg-[#ccff00]/15 border-[#ccff00]/40 text-[#ccff00]'
              : 'bg-amber-500/10 border-amber-400/30 text-amber-300'
          }`}
        >
          <span className="truncate">
            {syncNotice ||
              (nativeBridgeState?.isNativeAndroid
                ? 'Grant Physical Activity & Health Connect permissions to read phone steps.'
                : sensorStatus === 'needs_tap'
                ? 'iOS requires 1 tap to stream live steps from your iPhone motion sensor.'
                : 'Motion access blocked. Enable Motion & Orientation in browser settings or use Phone Health Sync.')}
          </span>
          {!syncNotice && (
            <button
              onClick={
                nativeBridgeState?.isNativeAndroid
                  ? () => window.TribeAndroidBridge?.requestStepPermissions()
                  : sensorStatus === 'needs_tap'
                  ? handleToggleSensor
                  : () => setShowHealthSyncModal(true)
              }
              className="px-2 py-0.5 rounded-lg bg-[#ccff00] text-black font-bold text-[10px] shrink-0"
            >
              {nativeBridgeState?.isNativeAndroid || sensorStatus === 'needs_tap' ? 'Enable' : 'Sync'}
            </button>
          )}
        </div>
      )}

      {/* Main Stats Display */}
      <div className="py-4 space-y-3.5">

        {/* Top: Step Count & Circular Progress */}
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-[#14161f]"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-[#ccff00] transition-all duration-700 ease-out"
                strokeDasharray={`${progressPct}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-condensed font-black text-lg text-white leading-none">
                {progressPct}%
              </span>
              <span className="text-[8px] font-mono text-[#8e95a5] uppercase">
                Goal
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-4xl font-condensed font-black text-white tracking-tight leading-none tabular-nums">
              {currentSteps.toLocaleString()}
            </div>
            <div className="text-[11px] font-mono font-bold text-[#8e95a5] mt-1.5 uppercase">
              / {stepGoal.toLocaleString()} TARGET STEPS
            </div>
            {currentSteps >= stepGoal && (
              <div className="mt-1 text-[10px] font-mono font-bold text-[#ccff00] flex items-center gap-1">
                <Check className="w-3 h-3 stroke-[3]" /> Daily Goal Achieved!
              </div>
            )}
          </div>
        </div>

        {/* Bottom: 3 Companion Badges (Distance, Calories, Active Minutes) */}
        <div className="grid grid-cols-3 gap-2">

          {/* Distance */}
          <div className="p-2.5 rounded-2xl bg-[#14161f] border border-[#232734] flex flex-col justify-between">
            <div className="flex items-center gap-1 text-[#8e95a5] text-[10px] font-mono font-bold uppercase">
              <MapPin className="w-3 h-3 text-[#ccff00]" />
              <span>Dist</span>
            </div>
            <div className="mt-1 font-condensed font-black text-xl text-white">
              {distanceKm}
              <span className="text-[10px] font-mono font-normal text-slate-400 ml-0.5">km</span>
            </div>
          </div>

          {/* Calories */}
          <div className="p-2.5 rounded-2xl bg-[#14161f] border border-[#232734] flex flex-col justify-between">
            <div className="flex items-center gap-1 text-[#8e95a5] text-[10px] font-mono font-bold uppercase">
              <Flame className="w-3 h-3 text-[#ccff00]" />
              <span>Burn</span>
            </div>
            <div className="mt-1 font-condensed font-black text-xl text-white">
              {caloriesBurned}
              <span className="text-[10px] font-mono font-normal text-slate-400 ml-0.5">kcal</span>
            </div>
          </div>

          {/* Active Time */}
          <div className="p-2.5 rounded-2xl bg-[#14161f] border border-[#232734] flex flex-col justify-between">
            <div className="flex items-center gap-1 text-[#8e95a5] text-[10px] font-mono font-bold uppercase">
              <Clock className="w-3 h-3 text-[#ccff00]" />
              <span>Time</span>
            </div>
            <div className="mt-1 font-condensed font-black text-xl text-white">
              {activeMinutes}
              <span className="text-[10px] font-mono font-normal text-slate-400 ml-0.5">min</span>
            </div>
          </div>

        </div>

      </div>

      {/* Bottom Action Strip: Quick Add, History, Health Import & Mobile Phone Link */}
      <div className="pt-3 border-t border-[#1a1d26] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleAddManualSteps(500)}
            className="px-2.5 py-1 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00]/40 text-slate-300 hover:text-white text-[11px] font-mono font-bold transition-colors"
          >
            +500
          </button>
          <button
            onClick={() => handleAddManualSteps(1000)}
            className="px-2.5 py-1 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00]/40 text-slate-300 hover:text-white text-[11px] font-mono font-bold transition-colors"
          >
            +1,000
          </button>
          <button
            onClick={() => setShowHistoryModal(true)}
            className="px-2.5 py-1 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00]/40 text-slate-300 hover:text-white text-[11px] font-mono font-bold flex items-center gap-1 transition-colors"
          >
            <BarChart3 className="w-3 h-3 text-[#ccff00]" />
            <span>7-Day Log</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowHealthSyncModal(true)}
            className="px-2.5 py-1 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00]/40 text-slate-300 hover:text-[#ccff00] text-[11px] font-mono font-bold flex items-center gap-1 transition-colors"
          >
            <Radio className="w-3 h-3 text-[#ccff00]" />
            <span>Phone Health</span>
          </button>

          {onOpenMobileModal && (
            <button
              onClick={onOpenMobileModal}
              className="px-3 py-1 rounded-xl bg-[#ccff00]/15 hover:bg-[#ccff00]/25 border border-[#ccff00]/40 text-[#ccff00] text-[11px] font-condensed font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Sync to Phone</span>
            </button>
          )}
        </div>
      </div>

      {/* Phone Health Bridge Modal (Auto-Sensor + Apple Health / Google Fit Import + Shortcut URL) */}
      {showHealthSyncModal && (
        <div
          onClick={() => setShowHealthSyncModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1a1d26]">
              <div>
                <h3 className="text-lg font-condensed font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#ccff00]" /> Fetch Steps From Phone
                </h3>
                <p className="text-[11px] text-[#8e95a5]">
                  Live accelerometer tracking + Apple Health / Google Fit sync
                </p>
              </div>
              <button
                onClick={() => setShowHealthSyncModal(false)}
                className="w-8 h-8 rounded-full bg-[#14161f] border border-[#232734] text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Method 0 (Inside OnePlus / Android Native App): Direct Health Connect */}
            {nativeBridgeState?.isNativeAndroid && (
              <div className="p-3.5 rounded-2xl bg-[#ccff00]/10 border border-[#ccff00]/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-condensed font-black text-[#ccff00] uppercase tracking-wider">
                    OnePlus / Android Direct Sync
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-[#ccff00]/20 text-[#ccff00]">
                    {nativeBridgeState.source}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Reads today&apos;s total directly from Android Health Connect &amp; hardware step sensor.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => window.TribeAndroidBridge?.refreshStepsNow()}
                    className="py-2 rounded-xl bg-[#ccff00] text-black font-condensed font-black uppercase text-xs tracking-wider"
                  >
                    Fetch Now
                  </button>
                  <button
                    onClick={() => window.TribeAndroidBridge?.requestStepPermissions()}
                    className="py-2 rounded-xl bg-[#0c0d12] border border-[#ccff00]/40 text-[#ccff00] font-condensed font-black uppercase text-xs tracking-wider"
                  >
                    Permissions
                  </button>
                </div>
              </div>
            )}

            {/* Method 1: Live Phone Accelerometer */}
            <div className="p-3.5 rounded-2xl bg-[#14161f] border border-[#232734] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-condensed font-black text-white uppercase tracking-wider">
                  1. Live Hardware Motion Pedometer
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                    isSensorActive
                      ? 'bg-[#ccff00]/20 text-[#ccff00] border border-[#ccff00]/30'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isSensorActive ? 'Active' : sensorStatus}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Counts live walking steps directly from your phone&apos;s built-in accelerometer while open (auto-enabled on Android; tap Enable once on iPhone).
              </p>
              <button
                onClick={handleToggleSensor}
                className="w-full py-2 rounded-xl bg-[#ccff00] text-black font-condensed font-black uppercase text-xs tracking-wider"
              >
                {isSensorActive ? 'Pause Motion Sensor' : 'Enable Live Phone Sensor'}
              </button>
            </div>

            {/* Method 2: Apple Health Shortcuts / Health Connect Auto-URL */}
            <div className="p-3.5 rounded-2xl bg-[#14161f] border border-[#232734] space-y-2">
              <div className="text-xs font-condensed font-black text-white uppercase tracking-wider">
                2. Direct Apple Health / Android Shortcut Sync
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Web browsers sandbox OS health apps, so use a 1-tap <span className="text-white font-semibold">Apple Shortcut</span> (Find Health Samples → Steps → Open URL) to send your exact OS step count straight into TRIBE:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-2.5 py-2 rounded-xl bg-[#0c0d12] border border-[#232734] text-[10px] font-mono text-[#ccff00] truncate">
                  {baseAppUrl}?steps=[Steps]
                </code>
                <button
                  onClick={handleCopyShortcutUrl}
                  className="px-3 py-2 rounded-xl bg-[#0c0d12] border border-[#232734] hover:border-[#ccff00]/50 text-xs font-mono text-white flex items-center gap-1 shrink-0"
                >
                  {copiedShortcutUrl ? <Check className="w-3.5 h-3.5 text-[#ccff00]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedShortcutUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Method 3: Import Export File (Apple Health XML / Google Fit CSV/JSON) */}
            <div className="p-3.5 rounded-2xl bg-[#14161f] border border-[#232734] space-y-2">
              <div className="text-xs font-condensed font-black text-white uppercase tracking-wider">
                3. Import Health Export File
              </div>
              <p className="text-[11px] text-slate-400">
                Upload an <span className="text-white">Apple Health (.xml)</span> or <span className="text-white">Google Fit (.csv / .json)</span> export to pull today&apos;s step total.
              </p>
              <label className="w-full py-2.5 rounded-xl bg-[#0c0d12] border border-dashed border-[#343b50] hover:border-[#ccff00]/60 text-xs font-mono text-slate-300 hover:text-[#ccff00] flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>Choose .xml, .csv, or .json File</span>
                <input
                  type="file"
                  accept=".xml,.csv,.json,text/xml,text/csv,application/json"
                  onChange={handleImportHealthFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Goal & Calibrate Modal */}
      {showGoalModal && (
        <div
          onClick={() => setShowGoalModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl relative"
          >
            <h3 className="text-xl font-condensed font-black text-white uppercase tracking-wider mb-2 flex items-center gap-2">
              <Footprints className="w-5 h-5 text-[#ccff00]" /> Set Daily Step Target
            </h3>
            <p className="text-xs text-[#8e95a5] mb-4">
              Customize your target steps goal and calibrate with your phone&apos;s Health / Fitness app count.
            </p>

            <form onSubmit={handleSaveGoalModal} className="space-y-4">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#8e95a5] mb-1">
                  Daily Step Goal
                </label>
                <div className="grid grid-cols-4 gap-1.5 mb-2">
                  {[6000, 8000, 10000, 12000].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setTempGoal(g)}
                      className={`py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
                        tempGoal === g
                          ? 'bg-[#ccff00] text-black'
                          : 'bg-[#14161f] border border-[#232734] text-slate-400 hover:text-white'
                      }`}
                    >
                      {g / 1000}k
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  step="500"
                  value={tempGoal}
                  onChange={(e) => setTempGoal(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#8e95a5] mb-1">
                  Current Steps Today (Calibrate)
                </label>
                <input
                  type="number"
                  step="1"
                  value={tempSteps}
                  onChange={(e) => setTempSteps(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1a1d26]">
                <button
                  type="button"
                  onClick={() => setShowGoalModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black uppercase text-xs tracking-wider shadow-md shadow-[#ccff00]/25 transition-all"
                >
                  Save Steps
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7-Day History Modal */}
      {showHistoryModal && (
        <div
          onClick={() => setShowHistoryModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1a1d26] mb-4">
              <div>
                <h3 className="text-lg font-condensed font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[#ccff00]" /> 7-Day Step Log
                </h3>
                <p className="text-xs text-[#8e95a5]">Consistency history and active distance</p>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="w-8 h-8 rounded-full bg-[#14161f] border border-[#232734] text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {(stepLogs || []).slice(-7).reverse().map((log) => {
                const pct = Math.min(100, Math.round((log.steps / (log.goal || 10000)) * 100));
                const isMet = log.steps >= (log.goal || 10000);
                return (
                  <div
                    key={log.date}
                    className="p-3 rounded-2xl bg-[#14161f] border border-[#232734] flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-white">{log.date}</span>
                        {isMet && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#ccff00]/20 border border-[#ccff00]/30 text-[#ccff00] text-[9px] font-mono font-bold">
                            Goal Met
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-1 flex items-center gap-2">
                        <span>{log.distanceKm} km</span>
                        <span>•</span>
                        <span>{log.caloriesBurned} kcal</span>
                        <span>•</span>
                        <span>{log.activeMinutes} min</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-condensed font-black text-white">
                        {log.steps.toLocaleString()}
                      </div>
                      <div className="text-[10px] font-mono text-[#8e95a5]">
                        {pct}% of goal
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#1a1d26] mt-4 flex justify-end">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
