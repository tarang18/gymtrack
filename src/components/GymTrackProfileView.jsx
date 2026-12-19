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
  Activity,
  Users,
  Plus,
  Mail,
  Phone,
  Send,
  Archive,
  Sun,
  Moon,
  Laptop
} from 'lucide-react';
import { useAppTheme } from '../utils/theme';
import { getAutoOtaEnabled, getInstalledNativeShellInfo, setAutoOtaEnabled } from '../utils/otaUpdater';
import { showSunriseToast } from '../utils/celebrate';
import {
  syncBackendData,
  getConfiguredBackendUrl,
  setConfiguredBackendUrl,
  checkBackendHealth,
  isStaticOnlyHost,
  DEFAULT_CLOUD_BACKEND_URL
} from '../utils/apiClient';
import { calculateBMI, kgToLbs, lbsToKg } from '../utils/helpers';
import SpotifyMonitorCard from './SpotifyMonitorCard';
import AppleWatchSyncCard from './AppleWatchSyncCard';
import { FlutterCard, AnimatedFlameIcon } from './MotionPrimitives';

export default function GymTrackProfileView({
  userProfile,
  setUserProfile,
  profiles = [],
  activeProfileId,
  onSwitchProfile,
  onDeleteProfile,
  onOpenProfileModal,
  accountSession = null,
  dailyArchives = {},
  onOpenAccountModal,
  allState,
  onResetDatabase,
  onOpenActivityFeed,
  spotifyProps,
  appleWatchProps,
  otaStatus = null,
  onCheckOnlineUpdate,
  onApplyOnlineUpdate
}) {
  const [profileForm, setProfileForm] = useState(userProfile);

  useEffect(() => {
    setProfileForm(userProfile);
  }, [userProfile]);
  const [syncStatus, setSyncStatus] = useState('saved'); // 'saved', 'syncing', 'error'
  const [successMsg, setSuccessMsg] = useState('');
  const [backendUrlInput, setBackendUrlInput] = useState(() => getConfiguredBackendUrl());
  const [backendLive, setBackendLive] = useState(null); // null = checking, true = online, false = offline/static
  const [showCloudConfig, setShowCloudConfig] = useState(false);
  const [autoOtaOn, setAutoOtaOn] = useState(() => getAutoOtaEnabled());
  const nativeShell = getInstalledNativeShellInfo();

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

  const isImperialProfile = (userProfile?.unitSystem || 'metric') === 'imperial';
  const isImperialForm = (profileForm?.unitSystem || 'metric') === 'imperial';
  const { themeMode, systemIsDark, setThemeMode } = useAppTheme();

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
  const effectiveCloudUrl = configuredUrl || ((host.endsWith('github.io') || isAndroidNative) ? DEFAULT_CLOUD_BACKEND_URL : '');
  const isStaticCloud = host.endsWith('github.io') && backendLive === false;

  return (
    <div className="space-y-5 pb-24 animate-fade-in select-none">
      
      {/* Header */}
      <div>
        <h1 className="text-3xl sm:text-4xl font-condensed font-black text-[#16151a] tracking-wider uppercase flex items-center gap-2.5">
          <User className="w-8 h-8 text-[#ff5a1f]" /> Athlete Profile & Settings
        </h1>
        <p className="text-xs text-[#8a8578] mt-0.5 font-sans">
          Manage your physique goals, daily nutrition targets, and backend synchronization.
        </p>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-[#ff5a1f]/15 border border-[#ff5a1f]/40 text-[#ff5a1f] text-xs font-bold flex items-center gap-2 animate-bounce-short">
          <Check className="w-4 h-4 stroke-[3]" /> {successMsg}
        </div>
      )}

      {/* Athlete Identity Card */}
      <FlutterCard interactive={false} className="p-5 flex items-center gap-4">
        {accountSession?.account?.avatarUrl ? (
          <img
            src={accountSession.account.avatarUrl}
            alt={userProfile?.name || 'Athlete'}
            className="w-16 h-16 rounded-2xl object-cover shadow-lg shrink-0 border-2 border-[#ff5a1f]/60"
          />
        ) : (
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-black text-3xl shadow-lg shrink-0 font-condensed font-black"
            style={{ backgroundColor: profiles.find((p) => p.id === activeProfileId)?.avatarColor || '#ff5a1f' }}
          >
            {(userProfile?.name || 'A').charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold text-[#16151a] tracking-tight">{userProfile?.name || 'Athlete'}</h2>
          </div>
          {accountSession?.account?.gmail && (
            <div className="text-xs text-[#8a8578] mt-0.5 truncate">
              {accountSession.account.gmail}
            </div>
          )}
          <div className="flex items-center gap-2.5 mt-1.5 text-xs text-[#8a8578] font-semibold flex-wrap">
            <span className="flex items-center gap-1 text-[#ff5a1f]">
              <AnimatedFlameIcon className="w-3.5 h-3.5 text-[#ff5a1f] fill-current" /> {userProfile?.streak || 1} Day Streak
            </span>
            <span>•</span>
            <span className="font-mono text-[#16151a] font-bold">
              {isImperialProfile ? `${kgToLbs(userProfile?.currentWeightKg || 70)} lbs` : `${userProfile?.currentWeightKg || 70} kg`}
            </span>
            <span>•</span>
            <span className="font-mono text-[#4a463d] font-bold">
              {isImperialProfile ? `${((userProfile?.heightCm || 175) / 2.54).toFixed(1)} in` : `${userProfile?.heightCm || 175} cm`}
            </span>
            <span>•</span>
            <span className="text-[#ff5a1f] font-mono font-bold">
              BMI {calculateBMI(userProfile?.currentWeightKg || 70, userProfile?.heightCm || 175).bmi}
            </span>
            <span>•</span>
            <span className="text-[#8a8578] font-mono">{userProfile?.bodyFatPercent || 15}% BF</span>
          </div>
        </div>
      </FlutterCard>

      {/* Appearance & Theme Switcher */}
      <FlutterCard interactive={false} className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#efe8dc]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#ff5a1f]" />
            <h3 className="font-bold text-[#16151a] text-base">
              Appearance &amp; Theme
            </h3>
          </div>
          <span className="font-mono text-[10px] font-bold uppercase text-[#ff5a1f]">
            {themeMode === 'dark'
              ? 'Night Ember'
              : themeMode === 'system'
                ? `Auto · Phone is ${systemIsDark ? 'Dark' : 'Light'}`
                : 'Sunrise Light'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'system', label: 'Auto', sub: 'Phone', icon: Laptop },
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon }
          ].map((opt) => {
            const Icon = opt.icon;
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemeMode(opt.id)}
                className={`py-2.5 px-2 rounded-2xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                  active
                    ? 'bg-[#ff5a1f] border-[#ff5a1f] text-white shadow-md shadow-[#ff5a1f]/20'
                    : 'bg-[#faf5ee] border-[#efe8dc] text-[#4a463d] hover:text-[#16151a]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">{opt.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[#8a8578] leading-relaxed">
          {themeMode === 'system'
            ? `Auto-synced with your phone's system theme (${systemIsDark ? 'Dark Mode' : 'Light Mode'}). Switches instantly when your phone changes.`
            : 'Using manual theme override. Select Auto anytime to follow your phone automatically.'}
        </p>
      </FlutterCard>

      {/* Online Auto-Updates Card */}
      <FlutterCard interactive={false} className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#efe8dc]">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#0e9f8f]" />
            <h3 className="font-bold text-[#16151a] text-base">
              Online Auto-Updates
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0e9f8f]/15 text-[#0e9f8f] font-mono text-[10px] font-bold uppercase flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0e9f8f] animate-pulse" />
            <span>
              {otaStatus?.status === 'ready_deferred' || otaStatus?.status === 'applying'
                ? 'Update Ready'
                : autoOtaOn
                ? 'Auto · Live'
                : 'Manual'}
            </span>
          </span>
        </div>

        <p className="text-[11px] text-[#8a8578] leading-relaxed">
          TRIBE downloads only changed web chunks quietly over the air—never forcing an APK redownload or uninstall for normal UI updates.
        </p>

        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#faf5ee] border border-[#efe8dc] text-[11px] font-mono text-[#4a463d]">
          <span className="truncate">
            {otaStatus?.message || 'App is up to date online.'}
          </span>
          <span className="shrink-0 font-bold text-[#16151a]">
            #{otaStatus?.buildId || 'live'}
          </span>
        </div>

        {nativeShell && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#faf5ee] border border-[#efe8dc] text-[10.5px] font-mono text-[#4a463d]">
            <span>
              Android Shell v{nativeShell.versionName} (#{nativeShell.versionCode})
            </span>
            <span
              className={`font-bold ${
                nativeShell.signingScheme === 'release-persistent' ? 'text-[#0e9f8f]' : 'text-[#ff5a1f]'
              }`}
            >
              {nativeShell.signingScheme === 'release-persistent'
                ? 'In-Place Signing Ready'
                : 'Legacy Debug Key'}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 py-1">
          <div>
            <div className="text-xs font-bold text-[#16151a]">Auto-apply web updates</div>
            <div className="text-[10.5px] text-[#8a8578]">
              Syncs latest UI automatically when not mid-workout
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoOtaOn}
            onClick={() => {
              const next = !autoOtaOn;
              setAutoOtaOn(next);
              setAutoOtaEnabled(next);
              showSunriseToast(next ? 'Auto-updates enabled' : 'Manual update mode enabled');
            }}
            className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
              autoOtaOn ? 'bg-[#0e9f8f]' : 'bg-[#e8e0d2]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                autoOtaOn ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onCheckOnlineUpdate && (
            <button
              type="button"
              disabled={otaStatus?.status === 'checking'}
              onClick={onCheckOnlineUpdate}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#faf5ee] hover:bg-white border border-[#efe8dc] text-[#16151a] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <RotateCcw className={`w-3.5 h-3.5 text-[#ff5a1f] ${otaStatus?.status === 'checking' ? 'animate-spin' : ''}`} />
              <span>{otaStatus?.status === 'checking' ? 'Checking...' : 'Check Updates Online'}</span>
            </button>
          )}
          {otaStatus?.status === 'ready_deferred' && onApplyOnlineUpdate && (
            <button
              type="button"
              onClick={onApplyOnlineUpdate}
              className="py-2.5 px-4 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-bold text-xs"
            >
              Apply Now
            </button>
          )}
        </div>
      </FlutterCard>

      {/* Account & Profiles */}
      <FlutterCard interactive={false} className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#efe8dc]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#ff5a1f]" />
            <h3 className="font-bold text-[#16151a] text-base">
              Account &amp; Profiles
            </h3>
          </div>
          {onOpenProfileModal && (
            <button
              type="button"
              onClick={() => onOpenProfileModal('list')}
              className="px-3 py-1.5 rounded-xl bg-[#faf5ee] hover:bg-[#faf5ee] border border-[#efe8dc] text-[#ff5a1f] font-semibold text-xs"
            >
              Manage
            </button>
          )}
        </div>
        <p className="text-xs text-[#8a8578] leading-relaxed">
          Signed in as <strong className="text-[#16151a]">{accountSession?.account?.gmail || 'your Gmail'}</strong>. Changes save only to your account.
        </p>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {profiles.map((prof) => {
            const isActive = prof.id === activeProfileId;
            const pName = prof.data?.userProfile?.name || prof.name || 'Athlete';
            const color = prof.avatarColor || '#ff5a1f';
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => !isActive && onSwitchProfile?.(prof.id)}
                className={`px-3 py-2 rounded-2xl border flex items-center gap-2 shrink-0 transition-all ${
                  isActive
                    ? 'bg-white border-[#ff5a1f] text-[#16151a]'
                    : 'bg-white border-[#efe8dc] text-[#4a463d] hover:border-slate-500'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-black text-xs font-black"
                  style={{ backgroundColor: color }}
                >
                  {pName.charAt(0).toUpperCase()}
                </span>
                <span className="text-xs font-bold whitespace-nowrap">{pName}</span>
                {isActive && <Check className="w-3.5 h-3.5 text-[#ff5a1f]" />}
              </button>
            );
          })}
          {onOpenProfileModal && (
            <button
              type="button"
              onClick={() => onOpenProfileModal('list')}
              className="px-3 py-2 rounded-2xl bg-[#faf5ee] border border-[#efe8dc] text-xs font-medium text-[#4a463d] hover:text-[#16151a] shrink-0"
            >
              Manage All
            </button>
          )}
        </div>
      </FlutterCard>

      {/* Daily Summary & Email Export Card */}
      {onOpenAccountModal && (
        <FlutterCard interactive={false} className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#efe8dc]">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#ff5a1f]" />
              <h3 className="font-bold text-[#16151a] text-base">
                Daily Reports &amp; Backup
              </h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#ff5a1f]/12 text-[#ff5a1f] text-xs font-medium">
              {(() => {
                const savedCount = Object.keys(dailyArchives || {}).length || 1;
                return `${savedCount} ${savedCount === 1 ? 'day' : 'days'} saved`;
              })()}
            </span>
          </div>

          {accountSession?.account ? (
            <div className="text-xs font-mono text-[#4a463d] space-y-1">
              {accountSession.account.gmail && (
                <div className="flex items-center gap-2 text-[#16151a]">
                  <Mail className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="truncate">{accountSession.account.gmail}</span>
                </div>
              )}
              {accountSession.account.phone && (
                <div className="flex items-center gap-2 text-[#16151a]">
                  <Phone className="w-3.5 h-3.5 text-[#0e9f8f] shrink-0" />
                  <span>{accountSession.account.phone}</span>
                </div>
              )}
              <p className="text-[11px] text-[#8a8578] pt-1">
                Every day&apos;s calories, macros, workouts &amp; steps auto-archive to your account vault for anytime access.
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#8a8578]">
              Sign in with your <strong className="text-[#16151a]">Gmail</strong> or <strong className="text-[#16151a]">Mobile Number</strong> to save your daily data in your private cloud vault and send structured daily reports anytime.
            </p>
          )}

          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenAccountModal('account')}
              className="py-2.5 px-2 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] active:scale-95 text-white font-condensed font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{accountSession?.account ? 'Account' : 'Login / Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAccountModal('send')}
              className="py-2.5 px-2 rounded-xl bg-white hover:bg-[#faf5ee] active:scale-95 border border-[#efe8dc] text-[#16151a] font-bold text-[11px] flex items-center justify-center gap-1 transition-all"
            >
              <Send className="w-3.5 h-3.5 text-[#0e9f8f]" />
              <span>Send Daily</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAccountModal('vault')}
              className="py-2.5 px-2 rounded-xl bg-[#faf5ee] hover:bg-[#efe8dc] active:scale-95 border border-[#efe8dc] text-[#16151a] font-semibold text-xs flex items-center justify-center gap-1 transition-all"
            >
              <Archive className="w-3.5 h-3.5 text-[#ff5a1f]" />
              <span>Saved Days</span>
            </button>
          </div>
        </FlutterCard>
      )}

      {/* Persistence & Sync Status Card */}
      <div className="p-5 rounded-3xl bg-white border border-[#efe8dc] shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#efe8dc]">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#ff5a1f]" />
            <h3 className="font-condensed font-black uppercase text-[#16151a] tracking-wider text-base">Storage &amp; Sync Status</h3>
          </div>
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ff5a1f]/10 border border-[#ff5a1f]/30 text-[#ff5a1f] text-[11px] font-bold">
            <span className={`w-2 h-2 rounded-full ${backendLive === false && !isAndroidNative && !isStaticCloud ? 'bg-amber-400' : 'bg-[#ff5a1f] animate-pulse'}`}></span>
            {backendLive === null
              ? 'Checking Sync...'
              : backendLive
              ? (effectiveCloudUrl ? 'Cloud API Synced' : 'Backend Connected')
              : isAndroidNative
              ? 'OnePlus Native Active'
              : isStaticCloud
              ? 'Offline Cloud Cache'
              : 'Local Mode'}
          </span>
        </div>

        <div className="py-3 text-xs text-[#4a463d] space-y-1.5 font-mono">
          <div className="flex justify-between gap-2">
            <span className="text-[#8a8578]">Storage Engine:</span>
            <span className="text-[#16151a] font-bold text-right">
              {backendLive === null
                ? 'Connecting to Cloud Vault...'
                : backendLive
                ? (effectiveCloudUrl ? 'TRIBE Cloud Vault' : 'TRIBE Cloud DB')
                : isAndroidNative
                ? 'On-Device + Health Connect'
                : isStaticCloud
                ? 'Browser LocalStorage (Offline)'
                : 'LocalStorage Fallback'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#8a8578]">Data Scope:</span>
            <span className="text-[#ff5a1f] truncate max-w-[200px]">
              {effectiveCloudUrl ? effectiveCloudUrl : backendLive ? 'Cloud Account Vault' : isAndroidNative ? 'Android App Sandbox' : 'This Device / Browser'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#8a8578]">Sync State:</span>
            <span className="text-[#ff5a1f] font-bold">Auto-persisted on all changes</span>
          </div>
        </div>

        <div className="pb-3">
          <button
            type="button"
            onClick={() => setShowCloudConfig(v => !v)}
            className="text-[11px] font-bold text-[#8a8578] hover:text-[#ff5a1f] underline decoration-dotted transition-colors"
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
                className="flex-1 bg-white border border-[#efe8dc] rounded-xl px-3 py-2 text-xs text-[#16151a] font-mono focus:outline-none focus:border-[#ff5a1f]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-black text-xs uppercase tracking-wider transition-all shrink-0"
              >
                {syncStatus === 'syncing' ? 'Testing...' : 'Connect & Sync'}
              </button>
            </form>
          )}
        </div>

        <div className="pt-3 border-t border-[#efe8dc] flex items-center justify-between gap-3">
          <button
            onClick={handleForceSync}
            className="flex-1 py-2.5 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] hover:border-[#ff5a1f] text-[#16151a] font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4 text-[#ff5a1f]" /> {backendLive ? 'Force Sync All to Backend' : 'Save & Verify Local Data'}
          </button>
          <button
            onClick={onResetDatabase}
            className="py-2.5 px-3 rounded-xl bg-white hover:bg-rose-500/20 text-[#8a8578] hover:text-rose-400 border border-[#efe8dc] text-xs font-bold transition-colors"
            title="Reset database to default seed"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex-1 py-2.5 rounded-xl bg-white hover:bg-[#faf5ee] active:scale-95 border border-[#efe8dc] text-[#ff5a1f] font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
            title="Download full JSON file of all workouts, meals & weights"
          >
            <Download className="w-4 h-4 text-[#ff5a1f]" />
            <span>Download Backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={onOpenActivityFeed}
            className="flex-1 py-2.5 rounded-xl bg-white hover:bg-[#faf5ee] active:scale-95 border border-[#efe8dc] text-[#4a463d] font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
          >
            <Activity className="w-4 h-4 text-[#8a8578]" />
            <span>Audit Trail ({allState?.activityLogs?.length || 0})</span>
          </button>
        </div>
      </div>

      {/* Edit Targets & Profile Form */}
      <div className="p-5 rounded-3xl bg-white border border-[#efe8dc] shadow-xl">
        <h3 className="font-condensed font-black uppercase text-[#16151a] tracking-wider text-base mb-3">Physique Targets & Goals</h3>

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#8a8578] mb-1">Athlete Name</label>
              <input
                type="text"
                value={profileForm.name || ''}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] text-xs font-semibold focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#8a8578] mb-1">Display Units</label>
              <select
                value={profileForm.unitSystem || 'metric'}
                onChange={(e) => setProfileForm({ ...profileForm, unitSystem: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] text-xs font-semibold focus:border-[#ff5a1f] focus:outline-none"
              >
                <option value="metric">Metric (kg / cm)</option>
                <option value="imperial">Imperial (lbs / in)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-1">
                Weight ({isImperialForm ? 'lbs' : 'kg'})
              </label>
              <input
                type="number"
                step="0.1"
                value={
                  isImperialForm
                    ? Number(kgToLbs(profileForm.currentWeightKg || 70)).toFixed(1)
                    : (profileForm.currentWeightKg || '')
                }
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setProfileForm({
                    ...profileForm,
                    currentWeightKg: isImperialForm ? Number(lbsToKg(val).toFixed(2)) : val
                  });
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-[#ff5a1f] mb-1">
                Height ({isImperialForm ? 'in' : 'cm'})
              </label>
              <input
                type="number"
                step="0.5"
                value={
                  isImperialForm
                    ? Number(((profileForm.heightCm || 175) / 2.54).toFixed(1))
                    : (profileForm.heightCm || '')
                }
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setProfileForm({
                    ...profileForm,
                    heightCm: isImperialForm ? Number((val * 2.54).toFixed(1)) : val
                  });
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#ff5a1f]/50 text-[#16151a] font-mono text-xs font-bold focus:border-[#ff5a1f] focus:outline-none shadow-sm shadow-[#ff5a1f]/10"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-1">
                Goal ({isImperialForm ? 'lbs' : 'kg'})
              </label>
              <input
                type="number"
                step="0.1"
                value={
                  isImperialForm
                    ? Number(kgToLbs(profileForm.targetWeightKg || 70)).toFixed(1)
                    : (profileForm.targetWeightKg || '')
                }
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setProfileForm({
                    ...profileForm,
                    targetWeightKg: isImperialForm ? Number(lbsToKg(val).toFixed(2)) : val
                  });
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
          </div>

          {/* Live Dynamic BMI Calculator Card */}
          {(() => {
            const calculated = calculateBMI(profileForm.currentWeightKg, profileForm.heightCm);
            return (
              <div className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono font-bold text-[#8a8578] uppercase tracking-widest flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-[#ff5a1f]" />
                    <span>Real-Time BMI Calculator</span>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-condensed font-black text-[#16151a] leading-none">
                      {calculated.bmi || '--'}
                    </span>
                    <span className="text-[10px] font-mono text-[#8a8578]">kg/m²</span>
                    <span className={`text-xs font-bold ${calculated.color}`}>
                      • {calculated.category}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] font-mono text-[#8a8578] whitespace-nowrap">
                    Formula: kg / m²
                  </div>
                  <div className="text-[11px] font-mono font-bold text-[#ff5a1f] mt-0.5 whitespace-nowrap">
                    {profileForm.currentWeightKg || 0} kg / ({((profileForm.heightCm || 175) / 100).toFixed(2)} m)²
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#8a8578] mb-1">Daily Calories (kcal)</label>
              <input
                type="number"
                value={profileForm.dailyCalorieGoal ?? ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyCalorieGoal: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#8a8578] mb-1">Protein Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyProteinGoal ?? ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyProteinGoal: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#8a8578] mb-1">Carbs Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyCarbsGoal ?? ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyCarbsGoal: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#8a8578] mb-1">Fat Goal (g)</label>
              <input
                type="number"
                value={profileForm.dailyFatGoal ?? ''}
                onChange={(e) => setProfileForm({ ...profileForm, dailyFatGoal: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] active:scale-[0.98] text-white font-condensed font-black text-sm uppercase tracking-wider shadow-xl shadow-[#ff5a1f]/25 transition-all"
            >
              Save & Sync Changes
            </button>
          </div>
        </form>
      </div>

      {/* Connected Apps & Wearables Hub */}
      {spotifyProps && (
        <SpotifyMonitorCard {...spotifyProps} />
      )}
      {appleWatchProps && (
        <AppleWatchSyncCard {...appleWatchProps} />
      )}

    </div>
  );
}
