import React, { useState, useEffect } from 'react';
import { Timer, Play, Pause, RotateCcw, Plus, Minus, X, ChevronDown, ChevronUp, Bell } from 'lucide-react';
import { playBeepSound } from '../utils/helpers';

export default function FloatingRestTimer({ timerState, setTimerState }) {
  const [isMinimized, setIsMinimized] = useState(false);
  const { isRunning, timeLeft, totalTime } = timerState;

  useEffect(() => {
    let interval = null;
    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimerState(prev => {
          if (prev.timeLeft <= 1) {
            playBeepSound(900, 0.4);
            setTimeout(() => playBeepSound(1200, 0.5), 150);
            return { ...prev, timeLeft: 0, isRunning: false };
          }
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, timeLeft, setTimerState]);

  if (!timerState.visible) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  const progressPercent = totalTime > 0 ? ((totalTime - timeLeft) / totalTime) * 100 : 0;

  const setPreset = (sec) => {
    setTimerState({
      ...timerState,
      totalTime: sec,
      timeLeft: sec,
      isRunning: true
    });
  };

  const adjustTime = (delta) => {
    setTimerState(prev => {
      const nextTime = Math.max(0, prev.timeLeft + delta);
      return {
        ...prev,
        timeLeft: nextTime,
        totalTime: Math.max(prev.totalTime, nextTime)
      };
    });
  };

  const toggleRun = () => {
    setTimerState(prev => ({ ...prev, isRunning: !prev.isRunning }));
  };

  const resetTimer = () => {
    setTimerState(prev => ({ ...prev, timeLeft: prev.totalTime, isRunning: false }));
  };

  const closeTimer = () => {
    setTimerState(prev => ({ ...prev, visible: false, isRunning: false }));
  };

  return (
    <div className="fixed bottom-20 right-4 sm:right-6 z-50 transition-all select-none drop-shadow-2xl">
      {isMinimized ? (
        <div 
          onClick={() => setIsMinimized(false)}
          className={`flex items-center gap-3 px-4 py-2.5 rounded-full cursor-pointer border shadow-xl transition-all ${
            timeLeft === 0 
              ? 'bg-rose-500 text-white animate-bounce border-rose-400' 
              : isRunning 
                ? 'bg-[#0c0d11]/95 text-[#ccff00] border-[#ccff00]/50 hover:border-[#ccff00]' 
                : 'bg-[#0c0d11]/95 text-slate-300 border-[#1f2330]'
          }`}
        >
          <Timer className="w-4 h-4 animate-spin-slow text-[#ccff00]" />
          <span className="font-mono font-bold text-sm">{formattedTime}</span>
          <ChevronUp className="w-4 h-4 text-slate-400" />
        </div>
      ) : (
        <div className="w-80 rounded-3xl bg-[#0c0d11]/95 backdrop-blur-xl border border-[#1f2330] shadow-2xl overflow-hidden p-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#1f2330]">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#ccff00]/10 flex items-center justify-center border border-[#ccff00]/20">
                <Timer className="w-4 h-4 text-[#ccff00]" />
              </div>
              <span className="font-bold text-xs uppercase tracking-wider text-slate-300">Rest Timer</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsMinimized(true)}
                className="p-1 text-slate-400 hover:text-white rounded hover:bg-[#181a24] transition-colors"
                title="Minimize"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                onClick={closeTimer}
                className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-[#181a24] transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Time Display with Circular / Linear Progress */}
          <div className="my-4 text-center">
            <div className={`font-mono text-4xl font-extrabold tracking-tight ${timeLeft === 0 ? 'text-rose-400 animate-pulse' : 'text-white'}`}>
              {formattedTime}
            </div>
            {timeLeft === 0 && (
              <p className="text-xs font-semibold text-rose-400 mt-1 flex items-center justify-center gap-1">
                <Bell className="w-3.5 h-3.5 animate-bounce" /> Time's up! Ready for next set!
              </p>
            )}

            {/* Progress bar */}
            <div className="w-full bg-[#181a24] h-2 rounded-full overflow-hidden mt-3">
              <div 
                className={`h-full transition-all duration-300 ${timeLeft === 0 ? 'bg-rose-500' : 'bg-[#ccff00]'}`}
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex items-center justify-center gap-3 mb-4">
            <button
              onClick={() => adjustTime(-15)}
              className="p-2 rounded-xl bg-[#181a24] hover:bg-[#202433] text-slate-300 transition-colors"
              title="-15s"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={toggleRun}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm transition-all shadow-md ${
                isRunning
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
                  : 'bg-[#ccff00] text-black hover:bg-[#bcf000] shadow-[#ccff00]/20 font-black uppercase text-xs tracking-wider'
              }`}
            >
              {isRunning ? <><Pause className="w-4 h-4 fill-current" /> Pause</> : <><Play className="w-4 h-4 fill-current text-black" /> Start</>}
            </button>
            <button
              onClick={resetTimer}
              className="p-2 rounded-xl bg-[#181a24] hover:bg-[#202433] text-slate-300 transition-colors"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => adjustTime(15)}
              className="p-2 rounded-xl bg-[#181a24] hover:bg-[#202433] text-slate-300 transition-colors"
              title="+15s"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Preset Buttons */}
          <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-[#1f2330]">
            {[30, 60, 90, 120, 180].map(sec => (
              <button
                key={sec}
                onClick={() => setPreset(sec)}
                className={`py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                  totalTime === sec
                    ? 'bg-[#ccff00]/20 text-[#ccff00] border border-[#ccff00]/30'
                    : 'bg-[#181a24] text-slate-400 hover:text-white hover:bg-[#202433]'
                }`}
              >
                {sec < 60 ? `${sec}s` : `${sec / 60}m`}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
