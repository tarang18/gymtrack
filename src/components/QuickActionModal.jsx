import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Sparkles, Scale, Dumbbell, Timer, Camera, Activity, Smartphone, X, ChevronRight } from 'lucide-react';
import { FLUTTER_SPRING } from './MotionPrimitives';

export default function QuickActionModal({
  isOpen,
  onClose,
  onSelectAction
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const actions = [
    {
      id: 'mobile_qr',
      title: 'Open on Mobile Phone & Steps',
      subtitle: 'Scan QR code & install PWA with real-time accelerometer pedometer',
      icon: Smartphone,
      color: 'bg-[#ff5a1f]/20 text-[#ff5a1f] border-[#ff5a1f]/40'
    },
    {
      id: 'ai_food',
      title: 'Log Meal with AI',
      subtitle: 'Speak or type what you ate to auto-calculate calories',
      icon: Sparkles,
      color: 'bg-purple-500/20 text-purple-600 border-purple-500/30'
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
      color: 'bg-emerald-500/20 text-[#0e9f8f] border-emerald-500/30'
    },
    {
      id: 'workout',
      title: 'Start Live Workout',
      subtitle: 'Launch active gym session with progressive overload & PRs',
      icon: Dumbbell,
      color: 'bg-sky-500/20 text-sky-600 border-sky-500/30'
    },
    {
      id: 'photo',
      title: 'Add Progress Photo',
      subtitle: 'Snap physique check-in for before/after comparison',
      icon: Camera,
      color: 'bg-amber-500/20 text-amber-600 border-amber-500/30'
    },
    {
      id: 'timer',
      title: 'Rest Timer',
      subtitle: 'Countdown rest interval between heavy sets',
      icon: Timer,
      color: 'bg-rose-500/20 text-rose-400 border-rose-500/30'
    }
  ];

  const modal = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={FLUTTER_SPRING}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border-t sm:border border-[#efe8dc] rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[85dvh] overflow-y-auto no-scrollbar pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#efe8dc] mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5a1f] animate-pulse" />
            <h3 className="font-black text-[#16151a] text-base uppercase font-['Bebas_Neue',sans-serif] tracking-wider">Quick Action Hub</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick action hub"
            className="p-1.5 rounded-full bg-[#faf5ee] text-[#8a8578] hover:text-[#16151a]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {actions.map((act, idx) => {
            const Icon = act.icon;
            return (
              <motion.button
                key={act.id}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...FLUTTER_SPRING, delay: idx * 0.025 }}
                whileHover={{ scale: 1.01, x: 2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  onSelectAction(act.id);
                  onClose();
                }}
                className="w-full p-3 rounded-2xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] hover:border-[#ff5a1f]/45 flex items-center gap-3.5 transition-colors text-left group"
              >
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${act.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-extrabold text-[#16151a] text-sm">{act.title}</h4>
                  <p className="text-[11px] text-[#8a8578] leading-tight mt-0.5">{act.subtitle}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8a8578] group-hover:text-[#ff5a1f] group-hover:translate-x-0.5 transition-all shrink-0" />
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
