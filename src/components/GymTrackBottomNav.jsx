import React from 'react';
import { Home, Dumbbell, BarChart2, Utensils, User } from 'lucide-react';

export default function GymTrackBottomNav({
  currentTab,
  setCurrentTab,
  onOpenQuickAdd
}) {
  const tabs = [
    { id: 'home', label: 'HOME', icon: Home },
    { id: 'workouts', label: 'TRAIN', icon: Dumbbell },
    { id: 'progress', label: 'PROGRESS', icon: BarChart2 },
    { id: 'nutrition', label: 'FOOD', icon: Utensils },
    { id: 'profile', label: 'PROFILE', icon: User }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#0c0d11]/95 backdrop-blur-xl border-t border-[#1a1d26] px-3 py-2">
      <div className="max-w-md mx-auto flex items-center justify-around relative">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setCurrentTab(tab.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition-all group ${
                isActive ? 'text-[#ccff00] font-black scale-105' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className={`w-5 h-5 transition-transform ${isActive ? 'stroke-[2.8] text-[#ccff00]' : 'stroke-[1.8]'}`} />
              <span className={`text-[10px] mt-1 tracking-wider ${isActive ? 'font-black text-[#ccff00]' : 'font-semibold text-slate-500'}`}>
                {tab.label}
              </span>
              {isActive && (
                <span className="w-3.5 h-0.5 bg-[#ccff00] rounded-full mt-0.5" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
