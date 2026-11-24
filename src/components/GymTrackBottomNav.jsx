import React from 'react';
import { Home, Dumbbell, BarChart2, User, Plus } from 'lucide-react';

export default function GymTrackBottomNav({
  currentTab,
  setCurrentTab,
  onOpenQuickAdd
}) {
  const tabs = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'workouts', label: 'Workout', icon: Dumbbell },
    { id: 'quick', isCenter: true },
    { id: 'progress', label: 'Progress', icon: BarChart2 },
    { id: 'profile', label: 'Profile', icon: User }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#0c0e17]/95 backdrop-blur-xl border-t border-slate-800/80 px-4 py-2">
      <div className="max-w-md mx-auto flex items-center justify-between relative">
        {tabs.map((tab, idx) => {
          if (tab.isCenter) {
            return (
              <button
                key="center-add"
                onClick={onOpenQuickAdd}
                className="relative -top-5 w-14 h-14 rounded-full bg-gradient-to-tr from-purple-600 via-purple-500 to-violet-400 text-white flex items-center justify-center shadow-xl shadow-purple-600/50 hover:scale-105 active:scale-95 transition-all ring-4 ring-[#0a0c14]"
                title="Quick Log Food, Weight or Workout"
              >
                <Plus className="w-7 h-7 stroke-[2.5]" />
              </button>
            );
          }

          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setCurrentTab(tab.id)}
              className={`flex flex-col items-center justify-center py-1 px-3 transition-colors ${
                isActive ? 'text-purple-400 font-bold' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
              <span className="text-[10px] mt-1 font-semibold">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
