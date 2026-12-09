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
    { id: 'home', label: 'Home', icon: Home },
    { id: 'workouts', label: 'Train', icon: Dumbbell, dot: hasActiveWorkout },
    { id: 'progress', label: 'Progress', icon: BarChart2 },
    { id: 'nutrition', label: 'Food', icon: Utensils },
    { id: 'profile', label: 'Profile', icon: User }
  ];

  return (
    <nav className="fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none">
      <div className="max-w-md mx-auto pointer-events-auto">
        <div className="flutter-dock rounded-3xl px-1.5 py-1.5 flex items-center justify-around relative">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <motion.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setCurrentTab(tab.id)}
                className="relative flex-1 flex flex-col items-center justify-center py-1.5 rounded-2xl transition-colors z-10 touch-manipulation select-none"
              >
                {isActive && (
                  <motion.span
                    layoutId="flutterDockActivePill"
                    transition={FLUTTER_SPRING}
                    className="absolute inset-0.5 rounded-2xl bg-white/[0.08] -z-10"
                  />
                )}

                <motion.div
                  animate={isActive ? { y: -1, scale: 1.06 } : { y: 0, scale: 1 }}
                  transition={FLUTTER_BOUNCE}
                  className="relative"
                >
                  <Icon
                    className={`w-5 h-5 transition-colors ${
                      isActive ? 'stroke-[2.3] text-[#C8F135]' : 'stroke-[1.75] text-slate-400'
                    }`}
                  />
                  {tab.dot && (
                    <span className="absolute -top-0.5 -right-1 flex h-2 w-2 rounded-full bg-[#C8F135]" />
                  )}
                </motion.div>

                <span
                  className={`text-[10px] mt-1 transition-colors ${
                    isActive ? 'font-bold text-[#C8F135]' : 'font-medium text-slate-400'
                  }`}
                >
                  {tab.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
