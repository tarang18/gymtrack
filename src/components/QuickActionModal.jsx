import React from 'react';
import { Sparkles, Scale, Dumbbell, Timer, Camera, Activity, X } from 'lucide-react';

export default function QuickActionModal({
  isOpen,
  onClose,
  onSelectAction
}) {
  if (!isOpen) return null;

  const actions = [
    {
      id: 'ai_food',
      title: 'Log Meal with AI',
      subtitle: 'Speak or type what you ate to auto-calculate calories',
      icon: Sparkles,
      color: 'bg-purple-500/20 text-purple-400 border-purple-500/30'
    },
    {
      id: 'activity_feed',
      title: 'Activity Feed & Audit Trail',
      subtitle: 'Review every recorded meal, workout, water glass & check-in',
      icon: Activity,
      color: 'bg-violet-500/20 text-violet-400 border-violet-500/30'
    },
    {
      id: 'weight',
      title: 'Log Daily Weight & Fat %',
      subtitle: 'Record morning weigh-in and muscle progress',
      icon: Scale,
      color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    },
    {
      id: 'workout',
      title: 'Start Live Workout',
      subtitle: 'Launch active gym session with progressive overload & PRs',
      icon: Dumbbell,
      color: 'bg-sky-500/20 text-sky-400 border-sky-500/30'
    },
    {
      id: 'photo',
      title: 'Add Progress Photo',
      subtitle: 'Snap physique check-in for before/after comparison',
      icon: Camera,
      color: 'bg-amber-500/20 text-amber-400 border-amber-500/30'
    },
    {
      id: 'timer',
      title: 'Rest Timer',
      subtitle: 'Countdown rest interval between heavy sets',
      icon: Timer,
      color: 'bg-rose-500/20 text-rose-400 border-rose-500/30'
    }
  ];

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#111420] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl animate-slide-up"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
            <h3 className="font-extrabold text-white text-base">Quick Action Hub</h3>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {actions.map(act => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                onClick={() => {
                  onSelectAction(act.id);
                  onClose();
                }}
                className="w-full p-3.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 flex items-center gap-3.5 transition-all text-left active:scale-[0.98]"
              >
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${act.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-white text-sm">{act.title}</h4>
                  <p className="text-[11px] text-slate-400 leading-tight mt-0.5">{act.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
