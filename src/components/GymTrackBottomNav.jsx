import React from 'react';
import { motion } from 'framer-motion';
import { Home, Dumbbell, BarChart2, Utensils, User } from 'lucide-react';
import { FLUTTER_BOUNCE, FLUTTER_SPRING } from './MotionPrimitives';

export default function GymTrackBottomNav({
  currentTab,
  setCurrentTab,
  hasActiveWorkout = false
}) {
  const tabs = [
    { id: 'home', label: 'HOME', icon: Home },
    { id: 'workouts', label: 'TRAIN', icon: Dumbbell, dot: hasActiveWorkout },
    { id: 'progress', label: 'PROGRESS', icon: BarChart2 },
    { id: 'nutrition', label: 'FOOD', icon: Utensils },
    { id: 'profile', label: 'PROFILE', icon: User }
  ];

  return (
    <div className="fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none">
      <div className="max-w-md mx-auto pointer-events-auto">
        <div className="flutter-dock rounded-[28px] px-2 py-1.5 flex items-center justify-around relative">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <motion.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setCurrentTab(tab.id)}
                className="relative flex-1 flex flex-col items-center justify-center py-1.5 rounded-2xl transition-colors z-10 touch-manipulation select-none"
              >
                {isActive && (
                  <motion.span
                    layoutId="flutterDockActivePill"
                    transition={FLUTTER_SPRING}
                    className="absolute inset-0.5 rounded-[20px] bg-gradient-to-b from-[#ccff00]/18 to-[#ccff00]/8 border border-[#ccff00]/35 shadow-[0_0_16px_rgba(204,255,0,0.18)] -z-10"
                  />
                )}

                <motion.div
                  animate={isActive ? { y: -1.5, scale: 1.12 } : { y: 0, scale: 1 }}
                  transition={FLUTTER_BOUNCE}
                  className="relative"
                >
                  <Icon
                    className={`w-[19px] h-[19px] transition-colors ${
                      isActive ? 'stroke-[2.5] text-[#ccff00]' : 'stroke-[1.9] text-slate-400'
                    }`}
                  />
                  {tab.dot && (
                    <span className="absolute -top-1 -right-1.5 flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ccff00] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#ccff00] border border-[#0e1018]" />
                    </span>
                  )}
                </motion.div>

                <span
                  className={`text-[9.5px] mt-1 tracking-wider transition-colors ${
                    isActive ? 'font-black text-[#ccff00]' : 'font-semibold text-slate-500'
                  }`}
                >
                  {tab.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
