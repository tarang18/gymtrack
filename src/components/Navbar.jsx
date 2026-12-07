import React from 'react';
import { 
  Flame, 
  Dumbbell, 
  Scale, 
  Camera, 
  Ruler, 
  Apple, 
  BarChart3, 
  LayoutDashboard, 
  Database,
  Play
} from 'lucide-react';

export default function Navbar({ 
  currentTab, 
  setCurrentTab, 
  streak, 
  unitSystem, 
  setUnitSystem, 
  onOpenBackupModal, 
  activeWorkout,
  onOpenActiveWorkout
}) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'weight', label: 'Daily Weight', icon: Scale },
    { id: 'photos', label: 'Body Photos', icon: Camera },
    { id: 'workouts', label: 'Workouts', icon: Dumbbell, hasActive: !!activeWorkout },
    { id: 'measurements', label: 'Measurements', icon: Ruler },
    { id: 'nutrition', label: 'AI Calorie & Food', icon: Apple },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#090d16]/90 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand Logo */}
          <div 
            onClick={() => setCurrentTab('dashboard')}
            className="flex items-center gap-3 cursor-pointer group select-none"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Dumbbell className="w-5 h-5 text-black font-extrabold rotate-[-20deg]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xl tracking-tight text-white">FIT<span className="text-emerald-400">PULSE</span></span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">PRO</span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">Elite Gym & Body Tracker</p>
            </div>
          </div>

          {/* Center Navigation Tabs */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  className={`relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  {item.hasActive && (
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Active Workout Pill */}
            {activeWorkout && (
              <button
                onClick={onOpenActiveWorkout}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500 text-black font-bold text-xs shadow-lg shadow-emerald-500/25 hover:bg-emerald-400 transition-all animate-pulse"
              >
                <Play className="w-3.5 h-3.5 fill-black" />
                <span className="hidden sm:inline">Active Workout</span>
              </button>
            )}

            {/* Streak Counter */}
            <div 
              title="Daily consistency streak"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold"
            >
              <Flame className="w-4 h-4 fill-amber-500 text-amber-500 animate-bounce-short" />
              <span>{streak} Days</span>
            </div>

            {/* Unit Toggle */}
            <button
              onClick={() => setUnitSystem(unitSystem === 'metric' ? 'imperial' : 'metric')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-xs font-mono font-bold text-slate-300 transition-colors"
              title="Toggle Metric (kg, cm) / Imperial (lbs, in)"
            >
              {unitSystem.toUpperCase()}
            </button>

            {/* Data & Backup Modal Toggle */}
            <button
              onClick={onOpenBackupModal}
              title="Data Backup, Demo Data & Settings"
              className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-400 hover:text-white transition-colors"
            >
              <Database className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <div className="lg:hidden border-t border-slate-800/80 bg-[#090d16]/95 backdrop-blur-lg px-2 py-1.5 flex items-center justify-around overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[10px] font-medium transition-all ${
                isActive
                  ? 'text-emerald-400 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-4 h-4" />
                {item.hasActive && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-500"></span>
                )}
              </div>
              <span className="truncate max-w-[55px]">{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
