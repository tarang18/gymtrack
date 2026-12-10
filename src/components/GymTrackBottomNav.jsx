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
    { id: 'progress', label: 'PROOF', icon: BarChart2 },
    { id: 'nutrition', label: 'EAT', icon: Utensils },
    { id: 'profile', label: 'PROFILE', icon: User }
  ];

  return (
    <nav className="fixed bottom-[max(10px,env(safe-area-inset-bottom))] left-0 right-0 z-40 px-2.5 sm:px-3 pointer-events-none">
      <div className="max-w-md mx-auto pointer-events-auto flex justify-center">
        <div className="flutter-dock w-full px-1 sm:px-1.5 py-1 sm:py-1.5 flex items-center justify-around relative">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <motion.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setCurrentTab(tab.id)}
                className="relative flex-1 min-w-0 flex flex-col items-center justify-center py-2 rounded-full transition-colors z-10 touch-manipulation select-none"
              >
                {isActive && (
                  <motion.span
                    layoutId="flutterDockActivePill"
                    transition={FLUTTER_SPRING}
                    className="absolute inset-0.5 rounded-full bg-[#ff5a1f] shadow-[0_3px_0_#c73f0e] -z-10"
                  />
                )}

                <motion.div
                  animate={isActive ? { y: -1, scale: 1.06 } : { y: 0, scale: 1 }}
                  transition={FLUTTER_BOUNCE}
                  className="relative"
                >
                  <Icon
                    className={`w-[18px] h-[18px] transition-colors ${
                      isActive ? 'stroke-[2.2] text-white' : 'stroke-[2] text-[#8a8578]'
                    }`}
                  />
                  {tab.dot && !isActive && (
                    <span className="absolute -top-0.5 -right-1 flex h-2 w-2 rounded-full bg-[#ff5a1f]" />
                  )}
                </motion.div>

                <span
                  className={`font-mono text-[8px] sm:text-[8.5px] font-bold tracking-wider mt-0.5 truncate max-w-full px-0.5 transition-colors ${
                    isActive ? 'text-white' : 'text-[#8a8578]'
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
