import React, { useState, useEffect } from 'react';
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
import {
  syncBackendData,
  getConfiguredBackendUrl,
  setConfiguredBackendUrl,
  checkBackendHealth,
  isStaticOnlyHost
} from '../utils/apiClient';
import { calculateBMI } from '../utils/helpers';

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
  const [backendUrlInput, setBackendUrlInput] = useState(() => getConfiguredBackendUrl());
  const [backendLive, setBackendLive] = useState(null); // null = checking, true = online, false = offline/static
  const [showCloudConfig, setShowCloudConfig] = useState(false);

  useEffect(() => {
    let active = true;
    if (isStaticOnlyHost()) {
      setBackendLive(false);
      return;
    }
    checkBackendHealth().then((res) => {
      if (active) setBackendLive(Boolean(res && res.status === 'ok'));
    });
    return () => { active = false; };
  }, []);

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

  const handleTestAndSaveBackendUrl = async (e) => {
    e.preventDefault();
    const cleaned = backendUrlInput.trim().replace(/\/+$/, '');
    setConfiguredBackendUrl(cleaned);
    setBackendUrlInput(cleaned);
    if (!cleaned) {
      if (isStaticOnlyHost()) {
        setBackendLive(false);
        showNotice('Cleared custom backend URL — using local device storage.');
      } else {
        const res = await checkBackendHealth();
        setBackendLive(Boolean(res?.status === 'ok'));
        showNotice(res?.status === 'ok' ? 'Connected to default /api backend!' : 'Default /api backend offline.');
      }
      return;
    }
    setSyncStatus('syncing');
    const health = await checkBackendHealth();
    if (health?.status === 'ok') {
      setBackendLive(true);
      await syncBackendData(allState);
      setSyncStatus('saved');
      showNotice(`Connected & synced to ${cleaned}!`);
    } else {
      setBackendLive(false);
      setSyncStatus('error');
      showNotice(`Could not reach ${cleaned}/api/health — saved offline locally.`);
    }
  };

  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isAndroidNative = typeof window !== 'undefined' && (Boolean(window.TribeAndroidBridge) || host === 'appassets.androidplatform.net');
  const configuredUrl = getConfiguredBackendUrl();
  const isStaticCloud = host.endsWith('github.io') && !configuredUrl;

  return (
    <div className="space-y-5 pb-24 animate-fade-in select-none">
      
      {/* Header */}
      <div>
        <h1 className="text-3xl sm:text-4xl font-condensed font-black text-white tracking-wider uppercase flex items-center gap-2.5">
          <User className="w-8 h-8 text-[#ccff00]" /> Athlete Profile & Settings
        </h1>
        <p className="text-xs text-[#8e95a5] mt-0.5 font-sans">
          Manage your physique goals, daily nutrition targets, and backend synchronization.
        </p>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-[#ccff00]/15 border border-[#ccff00]/40 text-[#ccff00] text-xs font-bold flex items-center gap-2 animate-bounce-short">
          <Check className="w-4 h-4 stroke-[3]" /> {successMsg}
        </div>
      )}

      {/* Athlete Identity Card */}
      <div className="p-5 rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[#ccff00] flex items-center justify-center text-black text-3xl font-black shadow-lg shadow-[#ccff00]/25 shrink-0 font-condensed font-black">
          {userProfile?.name?.charAt(0) || 'T'}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-condensed font-black text-white uppercase tracking-wider">{userProfile?.name || 'Tarang'}</h2>
            <span className="px-2 py-0.5 rounded-full bg-[#ccff00]/20 border border-[#ccff00]/40 text-[10px] font-black text-[#ccff00] uppercase tracking-wider">
              TRIBE PRO
            </span>
          </div>
          <div className="flex items-center gap-2.5 mt-1.5 text-xs text-slate-400 font-semibold flex-wrap">
            <span className="flex items-center gap-1 text-[#ccff00]">
              <Flame className="w-3.5 h-3.5 text-[#ccff00] fill-current" /> {userProfile?.streak || 12} Day Streak
            </span>
            <span>•</span>
            <span className="font-mono text-white font-bold">{userProfile?.currentWeightKg || 61.4} kg</span>
            <span>•</span>
            <span className="font-mono text-slate-300 font-bold">{userProfile?.heightCm || 175} cm</span>
            <span>•</span>
            <span className="text-[#ccff00] font-mono font-bold">
              BMI {calculateBMI(userProfile?.currentWeightKg || 61.4, userProfile?.heightCm || 175).bmi}
            </span>
            <span>•</span>
            <span className="text-[#8e95a5] font-mono">{userProfile?.bodyFatPercent || 14.1}% BF</span>
          </div>
        </div>
      </div>

      {/* Persistence & Sync Status Card */}
      <div className="p-5 rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1a1d26]">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#ccff00]" />
            <h3 className="font-condensed font-black uppercase text-white tracking-wider text-base">Storage &amp; Sync Status</h3>
          </div>
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ccff00]/10 border border-[#ccff00]/30 text-[#ccff00] text-[11px] font-bold">
            <span className={`w-2 h-2 rounded-full ${backendLive === false && !isAndroidNative && !isStaticCloud ? 'bg-amber-400' : 'bg-[#ccff00] animate-pulse'}`}></span>
            {backendLive ? (configuredUrl ? 'Cloud API Synced' : 'Backend Connected') : isAndroidNative ? 'OnePlus Native Active' : isStaticCloud ? 'Cloud PWA Active' : 'Local Mode'}
          </span>
        </div>

        <div className="py-3 text-xs text-slate-300 space-y-1.5 font-mono">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Storage Engine:</span>
            <span className="text-white font-bold text-right">
              {backendLive ? (configuredUrl ? 'Custom Cloud API' : 'Node / Vercel Cloud DB') : isAndroidNative ? 'On-Device + Health Connect' : isStaticCloud ? 'Browser LocalStorage (Offline)' : 'LocalStorage Fallback'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Data Scope:</span>
            <span className="text-[#ccff00] truncate max-w-[200px]">
              {configuredUrl ? configuredUrl : backendLive ? 'data/database.json' : isAndroidNative ? 'Android App Sandbox' : 'This Device / Browser'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Sync State:</span>
            <span className="text-[#ccff00] font-bold">Auto-persisted on all changes</span>
          </div>
        </div>

        <div className="pb-3">
          <button
            type="button"
            onClick={() => setShowCloudConfig(v => !v)}
            className="text-[11px] font-bold text-slate-400 hover:text-[#ccff00] underline decoration-dotted transition-colors"
          >
            {showCloudConfig ? 'Hide Cloud Backend URL settings' : 'Configure Custom Cloud Backend URL (optional)'}
          </button>

          {showCloudConfig && (
            <form onSubmit={handleTestAndSaveBackendUrl} className="mt-2.5 flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={backendUrlInput}
                onChange={(e) => setBackendUrlInput(e.target.value)}
                placeholder="https://your-backend.vercel.app"
                className="flex-1 bg-[#14161f] border border-[#232734] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#ccff00]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#ccff00] hover:bg-[#b5e600] text-black font-black text-xs uppercase tracking-wider transition-all shrink-0"
              >
                {syncStatus === 'syncing' ? 'Testing...' : 'Connect & Sync'}
              </button>
            </form>
          )}
        </div>

        <div className="pt-3 border-t border-[#1a1d26] flex items-center justify-between gap-3">
          <button
            onClick={handleForceSync}
            className="flex-1 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00] text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4 text-[#ccff00]" /> {backendLive ? 'Force Sync All to Backend' : 'Save & Verify Local Data'}
          </button>
          <button
            onClick={onResetDatabase}
            className="py-2.5 px-3 rounded-xl bg-[#14161f] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-[#232734] text-xs font-bold transition-colors"
            title="Reset database to default seed"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex-1 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] text-[#ccff00] font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
            title="Download full JSON file of all workouts, meals & weights"
          >
            <Download className="w-4 h-4 text-[#ccff00]" />
            <span>Download Backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={onOpenActivityFeed}
            className="flex-1 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
          >
            <Activity className="w-4 h-4 text-slate-400" />
            <span>Audit Trail ({allState?.activityLogs?.length || 0})</span>
          </button>
        </div>
      </div>

      {/* Edit Targets & Profile Form */}
      <div className="p-5 rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl">
        <h3 className="font-condensed font-black uppercase text-white tracking-wider text-base mb-3">Physique Targets & Goals</h3>

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Athlete Name</label>
            <input
              type="text"
              value={profileForm.name || ''}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white text-xs font-semibold focus:border-[#ccff00] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                value={profileForm.currentWeightKg || ''}
                onChange={(e) => setProfileForm({ ...profileForm, currentWeightKg: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-xs font-bold focus:border-[#ccff00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-[#ccff00] mb-1">Height (cm)</label>
              <input
                type="number"
                step="0.5"
                value={profileForm.heightCm || ''}
                onChange={(e) => setProfileForm({ ...profileForm, heightCm: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#14161f] border border-[#ccff00]/50 text-white font-mono text-xs font-bold focus:border-[#ccff00] focus:outline-none shadow-sm shadow-[#ccff00]/10"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">Goal (kg)</label>
              <input
                type="number"
                step="0.1"
                value={profileForm.targetWeightKg || ''}
                onChange={(e) => setProfileForm({ ...profileForm, targetWeightKg: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-xs font-bold focus:border-[#ccff00] focus:outline-none"
              />
            </div>
          </div>

          {/* Live Dynamic BMI Calculator Card */}
          {(() => {
            const calculated = calculateBMI(profileForm.currentWeightKg, profileForm.heightCm);
            const handleTestAndSaveBackendUrl = async (e) => {
    e.preventDefault();
    const cleaned = backendUrlInput.trim().replace(/\/+$/, '');
    setConfiguredBackendUrl(cleaned);
    setBackendUrlInput(cleaned);
    if (!cleaned) {
      if (isStaticOnlyHost()) {
        setBackendLive(false);
        showNotice('Cleared custom backend URL — using local device storage.');
      } else {
        const res = await checkBackendHealth();
        setBackendLive(Boolean(res?.status === 'ok'));
        showNotice(res?.status === 'ok' ? 'Connected to default /api backend!' : 'Default /api backend offline.');
      }
      return;
    }
    setSyncStatus('syncing');
    const health = await checkBackendHealth();
    if (health?.status === 'ok') {
      setBackendLive(true);
      await syncBackendData(allState);
      setSyncStatus('saved');
      showNotice(`Connected & synced to ${cleaned}!`);
    } else {
      setBackendLive(false);
      setSyncStatus('error');
      showNotice(`Could not reach ${cleaned}/api/health — saved offline locally.`);
    }
  };

  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isAndroidNative = typeof window !== 'undefined' && (Boolean(window.TribeAndroidBridge) || host === 'appassets.androidplatform.net');
  const configuredUrl = getConfiguredBackendUrl();
  const isStaticCloud = host.endsWith('github.io') && !configuredUrl;

  return (
              <div className="p-3.5 rounded-2xl bg-[#14161f] border border-[#232734] flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono font-bold text-[#8e95a5] uppercase tracking-widest flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-[#ccff00]" />
                    <span>Real-Time BMI Calculator</span>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-condensed font-black text-white leading-none">
                      {calculated.bmi || '--'}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">kg/m²</span>
                    <span className={`text-xs font-bold ${calculated.color}`}>
                      • {calculated.category}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                    Formula: kg / m²
                  </div>
                  <div className="text-[11px] font-mono font-bold text-[#ccff00] mt-0.5 whitespace-nowrap">
                    {profileForm.currentWeightKg || 0} kg / {((profileForm.heightCm || 175) / 100).toFixed(2)} m
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Daily Calories (kcal)</label>
              <input
                type="number"
                value={profileForm.dailyCalorieGoal || ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyCalorieGoal: parseInt(e.target.value, 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-xs font-bold focus:border-[#ccff00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Protein Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyProteinGoal || ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyProteinGoal: parseInt(e.target.value, 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-xs font-bold focus:border-[#ccff00] focus:outline-none"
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-xs font-bold focus:border-[#ccff00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Fat Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyFatGoal || ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyFatGoal: parseInt(e.target.value, 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-xs font-bold focus:border-[#ccff00] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-[#ccff00] hover:bg-[#bcf000] active:scale-[0.98] text-black font-condensed font-black text-sm uppercase tracking-wider shadow-xl shadow-[#ccff00]/25 transition-all"
            >
              Save & Sync Changes
            </button>
          </div>
        </form>
      </div>

    </div>
  );
}
