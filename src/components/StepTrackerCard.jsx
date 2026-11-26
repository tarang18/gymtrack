import React, { useState, useEffect, useRef } from 'react';
import { 
  Footprints, 
  Flame, 
  MapPin, 
  Clock, 
  Plus, 
  Sliders, 
  Check, 
  X, 
  Activity, 
  Smartphone,
  ChevronRight,
  TrendingUp,
  BarChart3
} from 'lucide-react';
import { apiSyncSteps } from '../utils/apiClient';

export default function StepTrackerCard({
  todaySteps,
  setTodaySteps,
  stepLogs,
  setStepLogs,
  userProfile,
  onOpenMobileModal
}) {
  const [isSensorActive, setIsSensorActive] = useState(false);
  const [sensorStatus, setSensorStatus] = useState('idle'); // 'idle', 'active', 'denied', 'unsupported'
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [tempGoal, setTempGoal] = useState(todaySteps?.goal || 10000);
  const [tempSteps, setTempSteps] = useState(todaySteps?.steps || 8420);
  const [recentStepPulse, setRecentStepPulse] = useState(false);

  // Stride length formula: height in meters * 0.415
  const heightM = (userProfile?.heightCm || 175) / 100;
  const strideM = heightM * 0.415;

  const currentSteps = todaySteps?.steps || 0;
  const stepGoal = todaySteps?.goal || 10000;
  const progressPct = Math.min(100, Math.round((currentSteps / stepGoal) * 100));
  const distanceKm = todaySteps?.distanceKm ?? parseFloat(((currentSteps * strideM) / 1000).toFixed(2));
  const caloriesBurned = todaySteps?.caloriesBurned ?? Math.round(currentSteps * 0.04);
  const activeMinutes = todaySteps?.activeMinutes ?? Math.round(currentSteps / 110);

  // Motion Detection algorithm variables
  const lastStepTimeRef = useRef(0);
  const lastMagnitudeRef = useRef(0);
  const thresholdRef = useRef(11.8); // Acceleration threshold in m/s² (gravity is 9.8)

  // Pedometer Motion Listener
  useEffect(() => {
    if (!isSensorActive) return;

    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

      const mag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
      const now = Date.now();

      // Peak detection with min 320ms between steps (~180 steps/min max cadence)
      if (
        mag > thresholdRef.current &&
        lastMagnitudeRef.current <= thresholdRef.current &&
        now - lastStepTimeRef.current > 320
      ) {
        lastStepTimeRef.current = now;
        
        // Trigger visual pulse & haptic vibration if supported
        setRecentStepPulse(true);
        setTimeout(() => setRecentStepPulse(false), 200);
        if (navigator.vibrate) navigator.vibrate(25);

        // Increment steps
        setTodaySteps(prev => {
          const newSteps = (prev?.steps || 0) + 1;
          const newDist = parseFloat(((newSteps * strideM) / 1000).toFixed(2));
          const newCals = Math.round(newSteps * 0.04);
          const newMins = Math.round(newSteps / 110);
          const updated = {
            ...prev,
            date: prev?.date || new Date().toISOString().split('T')[0],
            steps: newSteps,
            distanceKm: newDist,
            caloriesBurned: newCals,
            activeMinutes: newMins,
            source: 'pedometer'
          };
          apiSyncSteps(updated);
          return updated;
        });
      }
      lastMagnitudeRef.current = mag;
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [isSensorActive, strideM, setTodaySteps]);

  // Handle sensor activation with iOS permission flow
  const handleToggleSensor = async () => {
    if (isSensorActive) {
      setIsSensorActive(false);
      setSensorStatus('idle');
      return;
    }

    // Check iOS 13+ permission requirement
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const perm = await DeviceMotionEvent.requestPermission();
        if (perm === 'granted') {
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
      // Standard Android / Chrome / Mobile browsers
      setIsSensorActive(true);
      setSensorStatus('active');
    } else {
      setSensorStatus('unsupported');
    }
  };

  // Quick manual add helper (+500 or +1000)
  const handleAddManualSteps = (amount) => {
    setTodaySteps(prev => {
      const newSteps = Math.max(0, (prev?.steps || 0) + amount);
      const newDist = parseFloat(((newSteps * strideM) / 1000).toFixed(2));
      const newCals = Math.round(newSteps * 0.04);
      const newMins = Math.round(newSteps / 110);
      const updated = {
        ...prev,
        date: prev?.date || new Date().toISOString().split('T')[0],
        steps: newSteps,
        distanceKm: newDist,
        caloriesBurned: newCals,
        activeMinutes: newMins
      };
      apiSyncSteps(updated);
      return updated;
    });
    if (navigator.vibrate) navigator.vibrate(40);
  };

  // Save custom goal or calibrated steps
  const handleSaveGoalModal = (e) => {
    e.preventDefault();
    setTodaySteps(prev => {
      const newSteps = parseInt(tempSteps, 10) || 0;
      const newGoal = parseInt(tempGoal, 10) || 10000;
      const newDist = parseFloat(((newSteps * strideM) / 1000).toFixed(2));
      const newCals = Math.round(newSteps * 0.04);
      const newMins = Math.round(newSteps / 110);
      const updated = {
        ...prev,
        steps: newSteps,
        goal: newGoal,
        distanceKm: newDist,
        caloriesBurned: newCals,
        activeMinutes: newMins
      };
      apiSyncSteps(updated);
      return updated;
    });
    setShowGoalModal(false);
  };

  return (
    <div className="rounded-3xl bg-[#0c0d12] border border-[#1a1d26] p-5 shadow-xl relative overflow-hidden transition-all">
      
      {/* Background ambient neon glow */}
      <div className="absolute top-0 right-0 w-36 h-36 bg-[#ccff00]/5 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Row */}
      <div className="flex items-center justify-between pb-3.5 border-b border-[#1a1d26]">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
            recentStepPulse 
              ? 'bg-[#ccff00] text-black scale-110 shadow-lg shadow-[#ccff00]/40' 
              : 'bg-[#14161f] border border-[#232734] text-[#ccff00]'
          }`}>
            <Footprints className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-condensed font-black uppercase text-white tracking-wider text-base leading-none">
              Daily Steps Counter
            </h3>
            <p className="text-[10px] font-mono text-[#8e95a5] uppercase mt-0.5">
              Active Walking & Calorie Burn
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Pedometer Sensor Toggle */}
          <button
            onClick={handleToggleSensor}
            className={`px-2.5 py-1.5 rounded-xl text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
              isSensorActive 
                ? 'bg-[#ccff00]/20 border-[#ccff00] text-[#ccff00] shadow-sm shadow-[#ccff00]/30' 
                : 'bg-[#14161f] border-[#232734] text-slate-400 hover:text-white hover:border-[#3b4256]'
            }`}
            title="Toggle Live Mobile Accelerometer Sensor"
          >
            <span className={`w-2 h-2 rounded-full ${isSensorActive ? 'bg-[#ccff00] animate-ping' : 'bg-slate-600'}`} />
            <span>{isSensorActive ? 'Live Sensor ON' : 'Pedometer Sensor'}</span>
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

      {/* Main Stats Display */}
      <div className="py-4 grid grid-cols-12 gap-4 items-center">
        
        {/* Left: Step Count & Circular Progress */}
        <div className="col-span-12 sm:col-span-5 flex items-center gap-3.5">
          {/* Circular SVG Ring */}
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

          <div>
            <div className="text-3xl sm:text-4xl font-condensed font-black text-white tracking-tight leading-none">
              {currentSteps.toLocaleString()}
            </div>
            <div className="text-[11px] font-mono font-bold text-[#8e95a5] mt-1 uppercase">
              / {stepGoal.toLocaleString()} TARGET STEPS
            </div>
            {currentSteps >= stepGoal && (
              <div className="mt-1 text-[10px] font-mono font-bold text-[#ccff00] flex items-center gap-1">
                <Check className="w-3 h-3 stroke-[3]" /> Daily Goal Achieved!
              </div>
            )}
          </div>
        </div>

        {/* Right: 3 Companion Badges (Distance, Calories, Active Minutes) */}
        <div className="col-span-12 sm:col-span-7 grid grid-cols-3 gap-2">
          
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

      {/* Bottom Action Strip: Quick Add & History & Mobile Phone Link */}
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

      {/* Goal & Calibrate Modal */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl relative">
            <h3 className="text-xl font-condensed font-black text-white uppercase tracking-wider mb-2 flex items-center gap-2">
              <Footprints className="w-5 h-5 text-[#ccff00]" /> Set Daily Step Target
            </h3>
            <p className="text-xs text-[#8e95a5] mb-4">
              Customize your target steps goal and calibrate your steps count.
            </p>

            <form onSubmit={handleSaveGoalModal} className="space-y-4">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#8e95a5] mb-1">
                  Daily Step Goal
                </label>
                <div className="grid grid-cols-4 gap-1.5 mb-2">
                  {[6000, 8000, 10000, 12000].map(g => (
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
                  step="50"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl relative">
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
