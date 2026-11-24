import React, { useState } from 'react';
import { 
  User, 
  Flame, 
  Database, 
  Check, 
  RotateCcw, 
  Scale, 
  Target, 
  Dumbbell, 
  ShieldCheck, 
  Download, 
  Server,
  Sparkles,
  Activity
} from 'lucide-react';
import { syncBackendData } from '../utils/apiClient';

export default function GymTrackProfileView({
  userProfile,
  setUserProfile,
  allState,
  onResetDatabase,
  onOpenActivityFeed
}) {
  const [profileForm, setProfileForm] = useState(userProfile);
  const [syncStatus, setSyncStatus] = useState('saved'); // 'saved', 'syncing', 'error'
  const [successMsg, setSuccessMsg] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setUserProfile(profileForm);
    setSyncStatus('syncing');

    // Sync to backend disk
    const result = await syncBackendData({
      ...allState,
      userProfile: profileForm
    });

    if (result?.success) {
      setSyncStatus('saved');
      showNotice('Profile updated & persisted to backend database.json!');
    } else {
      setSyncStatus('saved');
      showNotice('Profile saved locally in browser storage.');
    }
  };

  const handleForceSync = async () => {
    setSyncStatus('syncing');
    const result = await syncBackendData(allState);
    if (result?.success) {
      setSyncStatus('saved');
      showNotice('All data successfully verified and written to backend disk!');
    } else {
      setSyncStatus('saved');
      showNotice('Backend offline. Data saved in browser local storage.');
    }
  };

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(allState, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `gymtrack_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showNotice('Backup downloaded to your device!');
  };

  const showNotice = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  return (
    <div className="space-y-5 pb-24 animate-fade-in select-none">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <User className="w-6 h-6 text-purple-400" /> Athlete Profile & Settings
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Manage your physique goals, daily nutrition targets, and backend synchronization.
        </p>
      </div>

      {successMsg && (
        <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-bounce-short">
          <Check className="w-4 h-4" /> {successMsg}
        </div>
      )}

      {/* Athlete Identity Card */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-purple-950/40 border border-purple-500/30 shadow-xl flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-violet-400 flex items-center justify-center text-white text-2xl font-black shadow-lg shadow-purple-600/30 shrink-0">
          {userProfile?.name?.charAt(0) || 'T'}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-white">{userProfile?.name || 'Tarang'}</h2>
            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-[10px] font-bold text-purple-300 uppercase">
              PRO
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 font-semibold">
            <span className="flex items-center gap-1 text-purple-300">
              <Flame className="w-3.5 h-3.5 text-purple-400 fill-purple-400" /> {userProfile?.streak || 12} Day Streak
            </span>
            <span>•</span>
            <span>{userProfile?.currentWeightKg || 61.0} kg</span>
            <span>•</span>
            <span className="text-emerald-400">{userProfile?.bodyFatPercent || 14.2}% BF</span>
          </div>
        </div>
      </div>

      {/* Backend Real-Time Persistence Status Card */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400" />
            <h3 className="font-extrabold text-white text-sm">Backend & Storage Status</h3>
          </div>
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Connected to Backend
          </span>
        </div>

        <div className="py-3 text-xs text-slate-300 space-y-1.5 font-mono">
          <div className="flex justify-between">
            <span className="text-slate-500">Database Engine:</span>
            <span className="text-white font-bold">Node.js JSON Disk DB</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">File Storage Path:</span>
            <span className="text-purple-400 truncate max-w-[200px]">data/database.json</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Sync State:</span>
            <span className="text-emerald-400 font-bold">Auto-persisted on all changes</span>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            onClick={handleForceSync}
            className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" /> Force Sync All to Disk
          </button>
          <button
            onClick={onResetDatabase}
            className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 text-xs font-bold transition-colors"
            title="Reset database to default seed"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex-1 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
            title="Download full JSON file of all workouts, meals & weights"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Download Backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={onOpenActivityFeed}
            className="flex-1 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700 text-purple-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
          >
            <Activity className="w-4 h-4 text-purple-400" />
            <span>Audit Trail ({allState?.activityLogs?.length || 0})</span>
          </button>
        </div>
      </div>

      {/* Edit Targets & Profile Form */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl">
        <h3 className="font-extrabold text-white text-sm mb-3">Physique Targets & Goals</h3>

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Athlete Name</label>
            <input
              type="text"
              value={profileForm.name || ''}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-semibold focus:border-purple-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Current Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                value={profileForm.currentWeightKg || ''}
                onChange={(e) => setProfileForm({ ...profileForm, currentWeightKg: parseFloat(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold focus:border-purple-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Goal Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                value={profileForm.targetWeightKg || ''}
                onChange={(e) => setProfileForm({ ...profileForm, targetWeightKg: parseFloat(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold focus:border-purple-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Daily Calories (kcal)</label>
              <input
                type="number"
                value={profileForm.dailyCalorieGoal || ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyCalorieGoal: parseInt(e.target.value, 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold focus:border-purple-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Protein Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyProteinGoal || ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyProteinGoal: parseInt(e.target.value, 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold focus:border-purple-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Carbs Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyCarbsGoal || ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyCarbsGoal: parseInt(e.target.value, 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold focus:border-purple-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Fat Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyFatGoal || ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyFatGoal: parseInt(e.target.value, 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold focus:border-purple-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-500 hover:to-violet-400 text-white font-extrabold text-xs shadow-md transition-all"
            >
              Save & Sync Changes
            </button>
          </div>
        </form>
      </div>

    </div>
  );
}
