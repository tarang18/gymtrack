import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { FlutterScreen, SpringPillTabs } from './components/MotionPrimitives';
import GymTrackHome from './components/GymTrackHome';
import GymTrackBottomNav from './components/GymTrackBottomNav';
import FloatingRestTimer from './components/FloatingRestTimer';
import SpotifyMiniPlayer from './components/SpotifyMiniPlayer';
import ConfirmDialog from './components/ConfirmDialog';
import AuthGateScreen from './components/AuthGateScreen';
import LiveWaveBackground from './components/LiveWaveBackground';

const QuickActionModal = lazy(() => import('./components/QuickActionModal'));
const GymTrackProfileView = lazy(() => import('./components/GymTrackProfileView'));
const ActivityFeedModal = lazy(() => import('./components/ActivityFeedModal'));
const MobilePhoneConnectModal = lazy(() => import('./components/MobilePhoneConnectModal'));
const NutritionTrackerView = lazy(() => import('./components/NutritionTrackerView'));
const WorkoutTrackerView = lazy(() => import('./components/WorkoutTrackerView'));
const WeightTrackerView = lazy(() => import('./components/WeightTrackerView'));
const BodyImageView = lazy(() => import('./components/BodyImageView'));
const BodyMeasurementsView = lazy(() => import('./components/BodyMeasurementsView'));
const AnalyticsView = lazy(() => import('./components/AnalyticsView'));
const ProfileManagerModal = lazy(() => import('./components/ProfileManagerModal'));
const AccountSyncModal = lazy(() => import('./components/AccountSyncModal'));

function TabLoadingSkeleton() {
  return (
    <div className="flutter-card p-6 space-y-3 animate-pulse">
      <div className="h-3 w-24 rounded-full bg-[#efe8dc]" />
      <div className="h-6 w-48 rounded-xl bg-[#f4eee4]" />
      <div className="grid grid-cols-3 gap-2 pt-2">
        <div className="h-16 rounded-2xl bg-[#faf5ee]" />
        <div className="h-16 rounded-2xl bg-[#faf5ee]" />
        <div className="h-16 rounded-2xl bg-[#faf5ee]" />
      </div>
    </div>
  );
}

import {
  fetchBackendData,
  syncBackendData,
  logActivityToBackend,
  apiResetDatabase,
  apiGetAuthConfig,
  apiFetchSpotifyLive,
  apiSendDailyReport,
  getStoredAccountSession,
  clearAllUserDataStorage
} from './utils/apiClient';
import { createFreshProfileSnapshot } from './data/defaultData';
import { buildDailyReport, getTodayIsoDate } from './utils/dailyReportFormatter';
import { getLocalDateString } from './utils/dateUtils';
import { showSunriseToast } from './utils/celebrate';
import { useAppTheme } from './utils/theme';
import {
  registerOnlineServiceWorker,
  stripOtaQueryParam,
  getRunningBundleInfo,
  checkAndSyncOnlineUpdate,
  applySyncedOnlineUpdate,
  checkNativeShellRequirement
} from './utils/otaUpdater';

const CLEAN_BASELINE = createFreshProfileSnapshot({ name: 'Athlete' });

function readUserKey(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  if (!getStoredAccountSession()) return fallback;
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  useAppTheme();
  // Master State loaded strictly from signed-in user's account vault or clean baseline
  const [userProfile, setUserProfile] = useState(() => readUserKey('gymtrack_profile', CLEAN_BASELINE.userProfile));

  const [weeklySplit, setWeeklySplit] = useState(() => readUserKey('gymtrack_weekly_split', CLEAN_BASELINE.weeklySplit));

  const [aiSuggestion, setAiSuggestion] = useState(() => readUserKey('gymtrack_ai_suggestion', CLEAN_BASELINE.aiSuggestion));

  const [nutritionToday, setNutritionToday] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    const parsed = readUserKey('gymtrack_nutrition', null);
    if (parsed && parsed.date === today) return parsed;
    return { date: today, waterGlasses: 0, meals: [] };
  });

  const [nutritionLogs, setNutritionLogs] = useState(() => readUserKey('gymtrack_nutrition_logs', CLEAN_BASELINE.nutritionLogs || []));

  const [weightLogs, setWeightLogs] = useState(() => readUserKey('gymtrack_weight_logs', CLEAN_BASELINE.weightLogs || []));

  const [workoutLogs, setWorkoutLogs] = useState(() => readUserKey('gymtrack_workout_logs', CLEAN_BASELINE.workoutLogs || []));

  const [personalRecords, setPersonalRecords] = useState(() => readUserKey('gymtrack_prs', CLEAN_BASELINE.personalRecords || {}));

  const [activityLogs, setActivityLogs] = useState(() => readUserKey('gymtrack_activity_logs', CLEAN_BASELINE.activityLogs || []));

  const [measurements, setMeasurements] = useState(() => readUserKey('gymtrack_measurements', []));

  const [photos, setPhotos] = useState(() => readUserKey('gymtrack_photos', CLEAN_BASELINE.photos || []));

  // Real-time Steps Counter state
  const [todaySteps, setTodaySteps] = useState(() => readUserKey('gymtrack_today_steps', CLEAN_BASELINE.todaySteps));

  const [stepLogs, setStepLogs] = useState(() => readUserKey('gymtrack_step_logs', CLEAN_BASELINE.stepLogs || []));

  const [customRoutines, setCustomRoutines] = useState(() => readUserKey('gymtrack_custom_routines', []));

  const [spotifyState, setSpotifyState] = useState(() => readUserKey('gymtrack_spotify_state', CLEAN_BASELINE.spotifyState));

  const [appleWatchData, setAppleWatchData] = useState(() => readUserKey('gymtrack_apple_watch', CLEAN_BASELINE.appleWatchData));

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [otaStatus, setOtaStatus] = useState(() => ({
    status: 'idle',
    buildId: getRunningBundleInfo().buildId || 'live',
    webVersion: '1.6.0',
    checkedAt: null,
    message: 'Auto-updates enabled online.',
    newAssetsCount: 0
  }));
  const [apkUpdate, setApkUpdate] = useState(null);
  const [profileModalState, setProfileModalState] = useState({ isOpen: false, mode: 'list' });
  const [accountModalState, setAccountModalState] = useState({ isOpen: false, tab: 'account' });
  const [accountSession, setAccountSession] = useState(() => getStoredAccountSession());
  const [dailyArchives, setDailyArchives] = useState(() => {
    try {
      const saved = localStorage.getItem('gymtrack_daily_archives');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [activeProfileId, setActiveProfileId] = useState(() => localStorage.getItem('gymtrack_active_profile_id') || 'profile_1');
  const [profiles, setProfiles] = useState(() => {
    try {
      const saved = localStorage.getItem('gymtrack_profiles');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore malformed stored profiles
    }
    return [];
  });

  // Current navigation tab: 'home', 'workouts', 'nutrition', 'progress', 'profile'
  const [currentTab, setCurrentTab] = useState('home');
  const [progressSubTab, setProgressSubTab] = useState('weight'); // 'weight', 'photos', 'measurements', 'analytics'

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    resetScroll();
    const raf = window.requestAnimationFrame(resetScroll);
    return () => window.cancelAnimationFrame(raf);
  }, [currentTab, progressSubTab]);

  // Modals
  const [showQuickActionModal, setShowQuickActionModal] = useState(false);
  const [showActivityFeed, setShowActivityFeed] = useState(false);
  const [showMobileConnectModal, setShowMobileConnectModal] = useState(false);

  // Active Live Workout State
  const [activeWorkout, setActiveWorkout] = useState(() => {
    const saved = localStorage.getItem('gymtrack_active_workout');
    return saved ? JSON.parse(saved) : null;
  });

  // Floating Rest Timer State
  const [timerState, setTimerState] = useState({
    visible: false,
    isRunning: false,
    timeLeft: 60,
    totalTime: 60
  });

  // Activity Logger Helper
  const recordActivity = (act) => {
    const newAct = {
      id: `act_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      date: act.date || new Date().toISOString().split('T')[0],
      type: act.type || 'general',
      title: act.title,
      description: act.description,
      icon: act.icon || 'Sparkles',
      badgeColor: act.badgeColor || 'purple'
    };
    setActivityLogs(prev => [newAct, ...(prev || [])].slice(0, 250));
    logActivityToBackend(newAct).catch(() => {});
  };

  // 1. Live Cloud Synchronization (Initial load + foreground/resume + 15s polling)
  const hasHydratedRef = useRef(false);
  const suppressNextUploadRef = useRef(false);
  const lastSyncedFingerprintRef = useRef('');
  const syncTimerRef = useRef(null);
  const persistedSliceRefs = useRef({});

  const activeProfileIdRef = useRef(activeProfileId);
  activeProfileIdRef.current = activeProfileId;
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;
  const dailyArchivesRef = useRef(dailyArchives);
  dailyArchivesRef.current = dailyArchives;

  const computeSyncFingerprint = useCallback((obj) => {
    try {
      return JSON.stringify({
        activeProfileId: obj.activeProfileId || activeProfileIdRef.current,
        profiles: obj.profiles || profilesRef.current,
        userProfile: obj.userProfile,
        weeklySplit: obj.weeklySplit,
        nutritionToday: obj.nutritionToday,
        nutritionLogs: obj.nutritionLogs,
        aiSuggestion: obj.aiSuggestion,
        weightLogs: obj.weightLogs,
        workoutLogs: obj.workoutLogs,
        personalRecords: obj.personalRecords,
        activityLogs: obj.activityLogs,
        measurements: obj.measurements,
        photos: obj.photos,
        todaySteps: obj.todaySteps,
        stepLogs: obj.stepLogs,
        customRoutines: obj.customRoutines,
        spotifyState: obj.spotifyState,
        appleWatchData: obj.appleWatchData
      });
    } catch {
      return '';
    }
  }, []);

  const buildCurrentSnapshot = useCallback(
    () => ({
      userProfile,
      weeklySplit,
      nutritionToday,
      nutritionLogs,
      aiSuggestion,
      weightLogs,
      workoutLogs,
      personalRecords,
      activityLogs,
      measurements,
      photos,
      todaySteps,
      stepLogs,
      customRoutines,
      spotifyState,
      appleWatchData
    }),
    [
      userProfile,
      weeklySplit,
      nutritionToday,
      nutritionLogs,
      aiSuggestion,
      weightLogs,
      workoutLogs,
      personalRecords,
      activityLogs,
      measurements,
      photos,
      todaySteps,
      stepLogs,
      customRoutines,
      spotifyState,
      appleWatchData
    ]
  );

  const applySnapshotToState = useCallback((data, { skipSteps = false } = {}) => {
    if (!data) return;
    if (data.userProfile) setUserProfile(data.userProfile);
    if (data.weeklySplit) setWeeklySplit(data.weeklySplit);
    if (data.nutritionToday) setNutritionToday(data.nutritionToday);
    if (data.nutritionLogs) setNutritionLogs(data.nutritionLogs);
    if (data.aiSuggestion) setAiSuggestion(data.aiSuggestion);
    if (data.weightLogs) setWeightLogs(data.weightLogs);
    if (data.workoutLogs) setWorkoutLogs(data.workoutLogs);
    if (data.personalRecords) setPersonalRecords(data.personalRecords);
    if (data.activityLogs) setActivityLogs(data.activityLogs);
    if (data.measurements) setMeasurements(data.measurements);
    if (data.photos) setPhotos(data.photos);
    if (data.customRoutines) setCustomRoutines(data.customRoutines);
    if (data.spotifyState) setSpotifyState(data.spotifyState);
    if (data.appleWatchData) {
      setAppleWatchData((prev) => {
        const localToday = getLocalDateString();
        if (
          prev?.connected &&
          prev?.source === 'health-connect' &&
          prev?.date === localToday &&
          (!data.appleWatchData?.connected || data.appleWatchData?.date !== localToday)
        ) {
          return prev;
        }
        return data.appleWatchData;
      });
    }
    if (!skipSteps && data.todaySteps) {
      setTodaySteps((prev) => {
        const localToday = getLocalDateString();
        const remote = data.todaySteps;
        if (
          prev?.date === localToday &&
          remote?.date === localToday &&
          typeof prev?.steps === 'number' &&
          typeof remote?.steps === 'number' &&
          remote.steps < prev.steps &&
          ['health-connect', 'hardware-step-counter', 'phone-health-sync', 'pedometer'].includes(prev.source)
        ) {
          return prev;
        }
        return remote;
      });
    }
    if (!skipSteps && data.stepLogs) setStepLogs(data.stepLogs);
  }, []);

  const mergeActiveIntoProfiles = useCallback((list, actId, profileObj, snapshotObj) => {
    if (!Array.isArray(list) || list.length === 0) {
      return [
        {
          id: actId || 'profile_1',
          name: profileObj?.name || 'Athlete 1',
          avatarColor: '#ff5a1f',
          goal: 'lean_bulk',
          createdAt: new Date().toISOString(),
          data: snapshotObj
        }
      ];
    }
    const exists = list.some((p) => p.id === actId);
    if (!exists) {
      return [
        ...list,
        {
          id: actId || 'profile_1',
          name: profileObj?.name || 'Athlete 1',
          avatarColor: '#ff5a1f',
          goal: 'maintain',
          createdAt: new Date().toISOString(),
          data: snapshotObj
        }
      ];
    }
    return list.map((p) =>
      p.id === actId ? { ...p, name: profileObj?.name || p.name, data: snapshotObj } : p
    );
  }, []);

  // Ensure initial profile list wraps active Gmail user's data once authenticated
  useEffect(() => {
    if (!accountSession?.token) return;
    if (profiles.length === 0) {
      const initialList = mergeActiveIntoProfiles([], activeProfileId, userProfile, buildCurrentSnapshot());
      profilesRef.current = initialList;
      setProfiles(initialList);
      localStorage.setItem('gymtrack_profiles', JSON.stringify(initialList));
      localStorage.setItem('gymtrack_active_profile_id', activeProfileId);
    }
  }, [accountSession?.token, profiles.length, activeProfileId, userProfile, buildCurrentSnapshot, mergeActiveIntoProfiles]);

  const handleSwitchProfile = useCallback(
    (targetId) => {
      if (!targetId || targetId === activeProfileIdRef.current) return;
      const currentSnap = buildCurrentSnapshot();
      const updatedList = mergeActiveIntoProfiles(
        profilesRef.current,
        activeProfileIdRef.current,
        userProfile,
        currentSnap
      );
      const targetProf = updatedList.find((p) => p.id === targetId);
      if (!targetProf?.data) return;

      localMutationEpochRef.current += 1;
      profilesRef.current = updatedList;
      activeProfileIdRef.current = targetId;
      setProfiles(updatedList);
      setActiveProfileId(targetId);
      setActiveWorkout(null);
      localStorage.setItem('gymtrack_profiles', JSON.stringify(updatedList));
      localStorage.setItem('gymtrack_active_profile_id', targetId);
      localStorage.removeItem('gymtrack_active_workout');

      applySnapshotToState(targetProf.data);
    },
    [applySnapshotToState, buildCurrentSnapshot, mergeActiveIntoProfiles, userProfile]
  );

  const handleCreateProfile = useCallback(
    (form) => {
      const currentSnap = buildCurrentSnapshot();
      const syncedList = mergeActiveIntoProfiles(
        profilesRef.current,
        activeProfileIdRef.current,
        userProfile,
        currentSnap
      );
      const newId = `profile_${Date.now()}`;
      const freshSnap = createFreshProfileSnapshot(form);
      const newEntry = {
        id: newId,
        name: freshSnap.userProfile.name,
        avatarColor: form.avatarColor || '#22d3ee',
        goal: form.goal || 'maintain',
        createdAt: new Date().toISOString(),
        data: freshSnap
      };
      const updatedList = [...syncedList, newEntry];
      localMutationEpochRef.current += 1;
      profilesRef.current = updatedList;
      activeProfileIdRef.current = newId;
      setProfiles(updatedList);
      setActiveProfileId(newId);
      setActiveWorkout(null);
      localStorage.setItem('gymtrack_profiles', JSON.stringify(updatedList));
      localStorage.setItem('gymtrack_active_profile_id', newId);
      localStorage.removeItem('gymtrack_active_workout');

      applySnapshotToState(freshSnap);
    },
    [applySnapshotToState, buildCurrentSnapshot, mergeActiveIntoProfiles, userProfile]
  );

  const handleDeleteProfile = useCallback(
    (targetId) => {
      const list = profilesRef.current || [];
      if (list.length <= 1) return;
      const remaining = list.filter((p) => p.id !== targetId);
      localMutationEpochRef.current += 1;
      profilesRef.current = remaining;
      setProfiles(remaining);
      localStorage.setItem('gymtrack_profiles', JSON.stringify(remaining));

      if (targetId === activeProfileIdRef.current && remaining[0]) {
        const nextProf = remaining[0];
        activeProfileIdRef.current = nextProf.id;
        setActiveProfileId(nextProf.id);
        setActiveWorkout(null);
        localStorage.setItem('gymtrack_active_profile_id', nextProf.id);
        applySnapshotToState(nextProf.data);
      }
    },
    [applySnapshotToState]
  );

  const accountSessionRef = useRef(accountSession);
  accountSessionRef.current = accountSession;
  const localMutationEpochRef = useRef(0);

  const handleSignOut = useCallback(() => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    hasHydratedRef.current = false;
    suppressNextUploadRef.current = false;
    lastSyncedFingerprintRef.current = '';
    clearAllUserDataStorage({ clearSession: true });

    const blank = createFreshProfileSnapshot({ name: 'Athlete' });
    profilesRef.current = [];
    dailyArchivesRef.current = {};
    setProfiles([]);
    setDailyArchives({});
    setActiveWorkout(null);
    setAccountSession(null);
    setProfileModalState({ isOpen: false, mode: 'list' });
    setAccountModalState({ isOpen: false, tab: 'account' });
    setCurrentTab('home');
    applySnapshotToState(blank);
  }, [applySnapshotToState]);

  const pullFromBackend = useCallback(async () => {
    // Only authenticated Gmail accounts may read/sync cloud vaults
    if (!accountSessionRef.current?.token) return;
    // Wait until any pending local debounced edit finishes pushing
    if (syncTimerRef.current) return;
    const hasUrlStepsOverride =
      typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('steps');
    const epochAtStart = localMutationEpochRef.current;
    try {
      const data = await fetchBackendData({ cacheBust: true });
      if (!data) return;
      if (data.__unauthorized) {
        handleSignOut();
        return;
      }
      if (syncTimerRef.current || localMutationEpochRef.current !== epochAtStart) {
        return;
      }

      const remoteFingerprint = computeSyncFingerprint(data);
      if (hasHydratedRef.current && remoteFingerprint === lastSyncedFingerprintRef.current) {
        return;
      }

      suppressNextUploadRef.current = true;
      lastSyncedFingerprintRef.current = remoteFingerprint;

      if (Array.isArray(data.profiles) && data.profiles.length > 0) {
        profilesRef.current = data.profiles;
        setProfiles(data.profiles);
        localStorage.setItem('gymtrack_profiles', JSON.stringify(data.profiles));
      }
      if (data.dailyArchives && typeof data.dailyArchives === 'object') {
        const merged = { ...(dailyArchivesRef.current || {}), ...data.dailyArchives };
        dailyArchivesRef.current = merged;
        setDailyArchives(merged);
        localStorage.setItem('gymtrack_daily_archives', JSON.stringify(merged));
      }
      if (data.activeProfileId) {
        activeProfileIdRef.current = data.activeProfileId;
        setActiveProfileId(data.activeProfileId);
        localStorage.setItem('gymtrack_active_profile_id', data.activeProfileId);
      }

      applySnapshotToState(data, { skipSteps: hasUrlStepsOverride });
    } finally {
      hasHydratedRef.current = true;
    }
  }, [applySnapshotToState, computeSyncFingerprint, handleSignOut]);

  const handleHydrateDatabaseFromAccount = useCallback(
    (accountDb) => {
      if (!accountDb || typeof accountDb !== 'object') return;
      hasHydratedRef.current = true;
      suppressNextUploadRef.current = true;
      lastSyncedFingerprintRef.current = computeSyncFingerprint(accountDb);

      if (Array.isArray(accountDb.profiles) && accountDb.profiles.length > 0) {
        profilesRef.current = accountDb.profiles;
        setProfiles(accountDb.profiles);
        localStorage.setItem('gymtrack_profiles', JSON.stringify(accountDb.profiles));
      }
      if (accountDb.activeProfileId) {
        activeProfileIdRef.current = accountDb.activeProfileId;
        setActiveProfileId(accountDb.activeProfileId);
        localStorage.setItem('gymtrack_active_profile_id', accountDb.activeProfileId);
      }
      if (accountDb.dailyArchives && typeof accountDb.dailyArchives === 'object') {
        dailyArchivesRef.current = accountDb.dailyArchives;
        setDailyArchives(accountDb.dailyArchives);
        localStorage.setItem('gymtrack_daily_archives', JSON.stringify(accountDb.dailyArchives));
      } else {
        dailyArchivesRef.current = {};
        setDailyArchives({});
      }
      applySnapshotToState(accountDb);
    },
    [applySnapshotToState, computeSyncFingerprint]
  );

  const handleUpsertDailyArchive = useCallback((dateKey, reportObj) => {
    if (!dateKey || !reportObj) return;
    const next = { ...(dailyArchivesRef.current || {}), [dateKey]: reportObj };
    dailyArchivesRef.current = next;
    setDailyArchives(next);
    localStorage.setItem('gymtrack_daily_archives', JSON.stringify(next));
  }, []);

  useEffect(() => {
    pullFromBackend();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        pullFromBackend();
      }
    };
    const handleOnline = () => pullFromBackend();

    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        pullFromBackend();
      }
    }, 15000);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      clearInterval(pollInterval);
    };
  }, [pullFromBackend, accountSession?.token]);

  // 1B. Live Online Delta Auto-Updater (detects newly deployed builds & recovers offline fallback)
  const activeWorkoutRef = useRef(activeWorkout);
  activeWorkoutRef.current = activeWorkout;
  const otaBusyRef = useRef(false);

  const runOnlineUpdateCheck = useCallback(async ({ manual = false } = {}) => {
    if (otaBusyRef.current) return null;
    otaBusyRef.current = true;
    if (manual) {
      setOtaStatus((prev) => ({ ...prev, status: 'checking', message: 'Checking for online updates...' }));
    }
    try {
      const result = await checkAndSyncOnlineUpdate({
        activeWorkout: Boolean(activeWorkoutRef.current),
        isBusy: Boolean(syncTimerRef.current),
        manual
      });
      setOtaStatus(result);
      if (result.status === 'applying') {
        setIsApplyingUpdate(true);
        setTimeout(() => applySyncedOnlineUpdate(result.buildId), 900);
      } else if (manual && result.status === 'up_to_date') {
        showSunriseToast(result.message || `Up to date (#${result.buildId || 'live'})`);
      }
      return result;
    } finally {
      otaBusyRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!activeWorkout && otaStatus?.status === 'ready_deferred') {
      setIsApplyingUpdate(true);
      const t = setTimeout(() => applySyncedOnlineUpdate(otaStatus.buildId), 1000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [activeWorkout, otaStatus?.status, otaStatus?.buildId]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    stripOtaQueryParam();
    registerOnlineServiceWorker();

    const host = window.location.hostname;
    if (host === 'appassets.androidplatform.net' && window.TribeAndroidBridge) {
      const tryGoLive = async () => {
        if (!navigator.onLine) return;
        try {
          const ping = await fetch(`https://tarang18.github.io/gymtrack/app-version.json?_t=${Date.now()}`, {
            cache: 'no-store'
          });
          if (ping.ok) {
            window.location.replace('https://tarang18.github.io/gymtrack/');
          }
        } catch {
          // Stay on offline bundle until GitHub Pages is reachable
        }
      };
      tryGoLive();
      window.addEventListener('online', tryGoLive);
      const retryTimer = setInterval(tryGoLive, 10000);
      return () => {
        window.removeEventListener('online', tryGoLive);
        clearInterval(retryTimer);
      };
    }

    const checkNativeApkRequirement = async () => {
      try {
        const req = await checkNativeShellRequirement();
        if (req) {
          setApkUpdate((prev) => {
            if (prev?.dismissed && prev?.versionCode === req.versionCode) return prev;
            return {
              ...req,
              progress: prev?.progress || 0,
              status: prev?.status || 'idle',
              statusMsg: prev?.statusMsg || '',
              dismissed: false
            };
          });
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const onApkProgress = (ev) => {
      const d = ev?.detail;
      if (!d) return;
      setApkUpdate((prev) =>
        prev
          ? {
              ...prev,
              status: d.status || prev.status,
              progress: typeof d.progress === 'number' ? d.progress : prev.progress,
              statusMsg: d.message || prev.statusMsg
            }
          : prev
      );
    };

    window.addEventListener('nativeApkUpdateProgress', onApkProgress);
    runOnlineUpdateCheck();
    checkNativeApkRequirement();

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        runOnlineUpdateCheck();
        checkNativeApkRequirement();
      }
    };
    window.addEventListener('focus', onVisible);
    window.addEventListener('online', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    const otaTimer = setInterval(() => {
      if (document.visibilityState === 'visible') runOnlineUpdateCheck();
    }, 45000);

    return () => {
      window.removeEventListener('nativeApkUpdateProgress', onApkProgress);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('online', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(otaTimer);
    };
  }, [runOnlineUpdateCheck]);

  // 1C. Idle chunk warmup after authenticated boot so secondary tabs open instantaneously
  useEffect(() => {
    if (!accountSession?.token || typeof window === 'undefined') return undefined;
    if (navigator.connection?.saveData) return undefined;
    const warm = () => {
      import('./components/WorkoutTrackerView').catch(() => {});
      import('./components/NutritionTrackerView').catch(() => {});
    };
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(warm, { timeout: 2500 });
      } else {
        warm();
      }
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [accountSession?.token]);

  // 1D. Keep Spotify live state updated for the floating Mini-Player across non-Home tabs
  const refreshSpotifyLiveGlobal = useCallback(async () => {
    try {
      const res = await apiFetchSpotifyLive();
      if (res?.status === 401 || res?.data?.code === 'SPOTIFY_RECONNECT_REQUIRED') {
        setSpotifyState((prev) => ({
          ...(prev || {}),
          connected: false,
          mode: 'needs-reconnect',
          reconnectRequired: true,
          hasServerToken: false
        }));
        return;
      }
      if (res?.ok && res.data && !res.data.unauthorized) {
        setSpotifyState((prev) => ({ ...(prev || {}), ...res.data }));
      }
    } catch {
      // Non-fatal background poll error
    }
  }, []);

  useEffect(() => {
    if (!accountSession?.token) return undefined;
    if (spotifyState?.mode !== 'server-oauth' || !spotifyState?.connected) return undefined;
    if (currentTab === 'home') return undefined;
    const poll = () => {
      if (document.visibilityState === 'visible') {
        refreshSpotifyLiveGlobal();
      }
    };
    const timer = setInterval(poll, 6500);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [accountSession?.token, spotifyState?.mode, spotifyState?.connected, currentTab, refreshSpotifyLiveGlobal]);

  // 2. Differential localStorage persistence (skips unchanged slices like base64 photos) & debounced backend sync
  useEffect(() => {
    if (!accountSession?.token) return;
    const snapshot = buildCurrentSnapshot();
    const slicePairs = [
      ['gymtrack_profile', userProfile],
      ['gymtrack_weekly_split', weeklySplit],
      ['gymtrack_nutrition', nutritionToday],
      ['gymtrack_nutrition_logs', nutritionLogs],
      ['gymtrack_ai_suggestion', aiSuggestion],
      ['gymtrack_weight_logs', weightLogs],
      ['gymtrack_workout_logs', workoutLogs],
      ['gymtrack_prs', personalRecords],
      ['gymtrack_activity_logs', activityLogs],
      ['gymtrack_measurements', measurements],
      ['gymtrack_photos', photos],
      ['gymtrack_today_steps', todaySteps],
      ['gymtrack_step_logs', stepLogs],
      ['gymtrack_custom_routines', customRoutines],
      ['gymtrack_spotify_state', spotifyState],
      ['gymtrack_apple_watch', appleWatchData]
    ];
    for (const [storageKey, sliceVal] of slicePairs) {
      if (!Object.is(persistedSliceRefs.current[storageKey], sliceVal)) {
        persistedSliceRefs.current[storageKey] = sliceVal;
        localStorage.setItem(storageKey, JSON.stringify(sliceVal));
      }
    }

    const syncedProfiles = mergeActiveIntoProfiles(
      profilesRef.current,
      activeProfileIdRef.current,
      userProfile,
      snapshot
    );
    profilesRef.current = syncedProfiles;
    localStorage.setItem('gymtrack_profiles', JSON.stringify(syncedProfiles));
    localStorage.setItem('gymtrack_active_profile_id', activeProfileIdRef.current);

    // Maintain daily saved ledger snapshot for today without feedback loops
    const todayKey = getTodayIsoDate();
    const todayBuilt = buildDailyReport(snapshot, todayKey, accountSession?.account || {});
    const prevToday = dailyArchivesRef.current?.[todayKey];
    const nextArchives = { ...(dailyArchivesRef.current || {}), [todayKey]: todayBuilt };
    const stripSavedAt = (obj) => {
      if (!obj?.structured) return '';
      const { savedAt: _ignored, ...rest } = obj.structured;
      return JSON.stringify(rest);
    };
    if (stripSavedAt(prevToday) !== stripSavedAt(todayBuilt)) {
      dailyArchivesRef.current = nextArchives;
      setDailyArchives(nextArchives);
      localStorage.setItem('gymtrack_daily_archives', JSON.stringify(nextArchives));
    }

    if (!hasHydratedRef.current) return;

    const fullSnapshot = {
      ...snapshot,
      activeProfileId: activeProfileIdRef.current,
      profiles: syncedProfiles,
      dailyArchives: dailyArchivesRef.current
    };
    const localFingerprint = computeSyncFingerprint(fullSnapshot);
    if (suppressNextUploadRef.current) {
      suppressNextUploadRef.current = false;
      lastSyncedFingerprintRef.current = localFingerprint;
      return;
    }

    lastSyncedFingerprintRef.current = localFingerprint;
    localMutationEpochRef.current += 1;

    // Debounced sync to backend / Vercel Blob / disk
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(async () => {
      try {
        await syncBackendData({
          ...fullSnapshot,
          lastUpdated: new Date().toISOString()
        });
      } finally {
        syncTimerRef.current = null;
      }
    }, 900);
  }, [userProfile, weeklySplit, nutritionToday, nutritionLogs, aiSuggestion, weightLogs, workoutLogs, personalRecords, activityLogs, measurements, photos, todaySteps, stepLogs, customRoutines, spotifyState, appleWatchData, activeProfileId, buildCurrentSnapshot, computeSyncFingerprint, mergeActiveIntoProfiles]);

  // 2B. Autonomous Daily Email Report Scheduler (no prompts — silently mails daily summary to linked Gmail)
  const autoEmailInFlightRef = useRef({});
  useEffect(() => {
    const acc = accountSession?.account;
    if (!accountSession?.token || !acc?.id || !acc?.gmail) return undefined;
    if (acc.autoDailySave === false || acc.autoDailyEmail === false) return undefined;

    const tryAutonomousDailyEmail = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const cfgRes = await apiGetAuthConfig().catch(() => null);
      const caps = cfgRes?.data?.capabilities || {};
      const canDispatch = Boolean(caps.serverEmailConfigured || caps.serverWebhookConfigured || acc.customWebhookUrl);
      if (!canDispatch) return;

      const snapshot = {
        ...buildCurrentSnapshot(),
        activeProfileId: activeProfileIdRef.current,
        profiles: profilesRef.current
      };
      const now = new Date();
      const todayKey = getTodayIsoDate();
      const yesterdayKey = getLocalDateString(new Date(Date.now() - 86400000));
      const candidateDates = now.getHours() >= 21 ? [yesterdayKey, todayKey] : [yesterdayKey];

      for (const dateKey of candidateDates) {
        const lockKey = `tribe_auto_mail_${acc.id}_${dateKey}`;
        if (autoEmailInFlightRef.current[dateKey]) continue;
        if (dailyArchivesRef.current?.[dateKey]?.autoEmailedAt) continue;
        if (typeof localStorage !== 'undefined' && localStorage.getItem(lockKey)) continue;

        const built = buildDailyReport(snapshot, dateKey, acc);
        const st = built?.structured || {};
        const hasActivity =
          (st.nutrition?.calories || 0) > 0 ||
          (st.nutrition?.waterMl || 0) > 0 ||
          (st.workouts?.count || 0) > 0 ||
          (st.activity?.steps || 0) > 0 ||
          Boolean(st.body?.weightKg);
        if (dateKey === yesterdayKey && !hasActivity) continue;

        autoEmailInFlightRef.current[dateKey] = true;
        try {
          const res = await apiSendDailyReport({
            date: dateKey,
            channel: 'gmail',
            gmail: acc.gmail,
            customWebhookUrl: acc.customWebhookUrl || '',
            auto: true,
            snapshot
          });
          if (res?.ok && (res.data?.delivery?.serverEmailSent || res.data?.delivery?.webhookSent || res.data?.alreadySent)) {
            if (typeof localStorage !== 'undefined') {
              localStorage.setItem(lockKey, new Date().toISOString());
            }
            if (res.data?.report) {
              handleUpsertDailyArchive(dateKey, res.data.report);
            }
          }
        } finally {
          autoEmailInFlightRef.current[dateKey] = false;
        }
      }
    };

    const bootTimer = window.setTimeout(tryAutonomousDailyEmail, 2800);
    const interval = window.setInterval(tryAutonomousDailyEmail, 15 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tryAutonomousDailyEmail();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [accountSession, buildCurrentSnapshot, handleUpsertDailyArchive]);

  // Start Workout helper dynamically synced with today's real routine
  const handleStartWorkout = (targetSplit) => {
    const todayKey = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
    const split = targetSplit || weeklySplit?.find(s => s.day === todayKey) || weeklySplit?.[0] || { focus: 'Pull', muscleGroup: 'Back · Biceps' };
    const focus = split.focus || 'Push';
    const muscleGroup = split.muscleGroup || 'Chest · Shoulders · Triceps';

    let exercises = [];
    if (focus === 'Pull') {
      exercises = [
        {
          exerciseId: 'deadlift',
          exerciseName: 'Conventional Barbell Deadlift',
          muscle: 'Back / Hamstrings',
          defaultRest: 120,
          sets: [
            { setNum: 1, weightKg: 80, reps: 8, rpe: 7, type: 'warmup', completed: false },
            { setNum: 2, weightKg: 100, reps: 6, rpe: 8, type: 'normal', completed: false },
            { setNum: 3, weightKg: 110, reps: 5, rpe: 8.5, type: 'normal', completed: false }
          ]
        },
        {
          exerciseId: 'lat_pulldown',
          exerciseName: 'Wide Grip Lat Pulldown',
          muscle: 'Lats',
          defaultRest: 75,
          sets: [
            { setNum: 1, weightKg: 50, reps: 10, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 55, reps: 8, rpe: 8.5, type: 'normal', completed: false }
          ]
        },
        {
          exerciseId: 'barbell_curl',
          exerciseName: 'Barbell Bicep Curl',
          muscle: 'Biceps',
          defaultRest: 60,
          sets: [
            { setNum: 1, weightKg: 25, reps: 10, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 30, reps: 8, rpe: 8.5, type: 'normal', completed: false }
          ]
        }
      ];
    } else if (focus === 'Legs' || focus === 'Lower') {
      exercises = [
        {
          exerciseId: 'barbell_squat',
          exerciseName: 'Barbell Back Squat',
          muscle: 'Quads / Glutes',
          defaultRest: 120,
          sets: [
            { setNum: 1, weightKg: 70, reps: 8, rpe: 7, type: 'warmup', completed: false },
            { setNum: 2, weightKg: 90, reps: 6, rpe: 8, type: 'normal', completed: false }
          ]
        },
        {
          exerciseId: 'romanian_deadlift',
          exerciseName: 'Romanian Deadlift',
          muscle: 'Hamstrings',
          defaultRest: 90,
          sets: [
            { setNum: 1, weightKg: 60, reps: 10, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 70, reps: 8, rpe: 8.5, type: 'normal', completed: false }
          ]
        }
      ];
    } else {
      exercises = [
        {
          exerciseId: 'bench_press',
          exerciseName: 'Barbell Bench Press',
          displayName: 'BENCH PRESS',
          categorySubtitle: 'CHEST · COMPOUND',
          muscle: 'Chest · Compound',
          defaultRest: 90,
          previousSets: ['50 × 8', '50 × 8', '45 × 10'],
          imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=1000&auto=format&fit=crop&q=80',
          sets: [
            { setNum: 1, weightKg: 50, reps: 10, rpe: 8, type: 'normal', completed: true },
            { setNum: 2, weightKg: 50, reps: 9, rpe: 8.5, type: 'normal', completed: true },
            { setNum: 3, weightKg: 45, reps: 12, rpe: 9, type: 'normal', completed: true }
          ]
        },
        {
          exerciseId: 'incline_db_press',
          exerciseName: 'Incline Dumbbell Press',
          displayName: 'INCLINE DUMBBELL PRESS',
          categorySubtitle: 'UPPER CHEST · COMPOUND',
          muscle: 'Upper Chest',
          defaultRest: 75,
          previousSets: ['26 × 10', '28 × 8', '28 × 8'],
          imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=1000&auto=format&fit=crop&q=80',
          sets: [
            { setNum: 1, weightKg: 28, reps: 10, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 30, reps: 8, rpe: 8.5, type: 'normal', completed: false },
            { setNum: 3, weightKg: 30, reps: 8, rpe: 9, type: 'normal', completed: false }
          ]
        },
        {
          exerciseId: 'overhead_press',
          exerciseName: 'Overhead Barbell Press',
          displayName: 'OVERHEAD PRESS',
          categorySubtitle: 'SHOULDERS · COMPOUND',
          muscle: 'Shoulders',
          defaultRest: 90,
          previousSets: ['40 × 10', '45 × 8', '45 × 6'],
          imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=1000&auto=format&fit=crop&q=80',
          sets: [
            { setNum: 1, weightKg: 45, reps: 8, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 45, reps: 8, rpe: 8.5, type: 'normal', completed: false },
            { setNum: 3, weightKg: 40, reps: 10, rpe: 9, type: 'normal', completed: false }
          ]
        },
        {
          exerciseId: 'lateral_raises',
          exerciseName: 'Dumbbell Lateral Raises',
          displayName: 'LATERAL RAISES',
          categorySubtitle: 'SHOULDERS · ISOLATION',
          muscle: 'Shoulders',
          defaultRest: 60,
          previousSets: ['12 × 15', '12 × 12', '10 × 15'],
          imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=1000&auto=format&fit=crop&q=80',
          sets: [
            { setNum: 1, weightKg: 12, reps: 15, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 12, reps: 12, rpe: 8.5, type: 'normal', completed: false },
            { setNum: 3, weightKg: 10, reps: 15, rpe: 9, type: 'normal', completed: false },
            { setNum: 4, weightKg: 10, reps: 15, rpe: 9.5, type: 'failure', completed: false }
          ]
        },
        {
          exerciseId: 'tricep_rope_pushdown',
          exerciseName: 'Tricep Rope Pushdowns',
          displayName: 'TRICEP PUSHDOWN',
          categorySubtitle: 'TRICEPS · ISOLATION',
          muscle: 'Arms',
          defaultRest: 60,
          previousSets: ['25 × 12', '27.5 × 10', '25 × 12'],
          imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=1000&auto=format&fit=crop&q=80',
          sets: [
            { setNum: 1, weightKg: 25, reps: 12, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 27.5, reps: 10, rpe: 8.5, type: 'normal', completed: false },
            { setNum: 3, weightKg: 25, reps: 12, rpe: 9, type: 'normal', completed: false }
          ]
        },
        {
          exerciseId: 'dips_chest',
          exerciseName: 'Chest Dips',
          displayName: 'CHEST DIPS',
          categorySubtitle: 'CHEST & TRICEPS · COMPOUND',
          muscle: 'Chest',
          defaultRest: 75,
          previousSets: ['BW × 12', '+10 × 8', '+10 × 8'],
          imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=1000&auto=format&fit=crop&q=80',
          sets: [
            { setNum: 1, weightKg: 0, reps: 12, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 10, reps: 8, rpe: 8.5, type: 'normal', completed: false },
            { setNum: 3, weightKg: 10, reps: 8, rpe: 9, type: 'normal', completed: false }
          ]
        },
        {
          exerciseId: 'cable_crossover',
          exerciseName: 'Cable Chest Flyes',
          displayName: 'CABLE CHEST FLYES',
          categorySubtitle: 'CHEST · ISOLATION',
          muscle: 'Chest',
          defaultRest: 60,
          previousSets: ['15 × 15', '17.5 × 12', '17.5 × 10'],
          imageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=1000&auto=format&fit=crop&q=80',
          sets: [
            { setNum: 1, weightKg: 15, reps: 15, rpe: 8, type: 'normal', completed: false },
            { setNum: 2, weightKg: 17.5, reps: 12, rpe: 8.5, type: 'normal', completed: false },
            { setNum: 3, weightKg: 17.5, reps: 10, rpe: 9, type: 'normal', completed: false }
          ]
        }
      ];
    }

    const customWorkout = {
      id: `workout_${Date.now()}`,
      name: focus.toUpperCase(),
      fullTitle: `${focus} Day (${muscleGroup})`,
      startTime: new Date().toISOString(),
      exercises
    };
    setActiveWorkout(customWorkout);
    setCurrentTab('workouts');
  };

  // Quick Action Handler
  const handleSelectQuickAction = (actionId) => {
    if (actionId === 'mobile_qr') {
      setShowMobileConnectModal(true);
    } else if (actionId === 'ai_food') {
      setCurrentTab('nutrition');
    } else if (actionId === 'activity_feed') {
      setShowActivityFeed(true);
    } else if (actionId === 'weight') {
      setCurrentTab('progress');
      setProgressSubTab('weight');
    } else if (actionId === 'workout') {
      handleStartWorkout();
    } else if (actionId === 'timer') {
      setTimerState({
        visible: true,
        isRunning: true,
        timeLeft: 60,
        totalTime: 60
      });
    } else if (actionId === 'photo') {
      setCurrentTab('progress');
      setProgressSubTab('photos');
    }
  };

  // Rest Timer Trigger
  const handleStartRestTimer = (seconds = 60) => {
    setTimerState({
      visible: true,
      isRunning: true,
      timeLeft: seconds,
      totalTime: seconds
    });
  };

  // Android hardware / gesture Back handler (closes open modal first, then returns to Home before exiting app)
  const backStateRef = useRef({});
  backStateRef.current = {
    showQuickActionModal,
    showActivityFeed,
    showMobileConnectModal,
    showResetConfirm,
    profileOpen: profileModalState.isOpen,
    accountOpen: accountModalState.isOpen,
    currentTab
  };

  useEffect(() => {
    window.__tribeHandleAndroidBack = () => {
      const s = backStateRef.current;
      if (s.accountOpen) {
        setAccountModalState({ isOpen: false, tab: 'account' });
        return true;
      }
      if (s.profileOpen) {
        setProfileModalState({ isOpen: false, mode: 'list' });
        return true;
      }
      if (s.showResetConfirm) {
        setShowResetConfirm(false);
        return true;
      }
      if (s.showMobileConnectModal) {
        setShowMobileConnectModal(false);
        return true;
      }
      if (s.showActivityFeed) {
        setShowActivityFeed(false);
        return true;
      }
      if (s.showQuickActionModal) {
        setShowQuickActionModal(false);
        return true;
      }
      if (s.currentTab && s.currentTab !== 'home') {
        setCurrentTab('home');
        return true;
      }
      return false;
    };
    return () => {
      delete window.__tribeHandleAndroidBack;
    };
  }, []);

  const isMiniPlayerVisible = Boolean(
    accountSession?.token &&
    (spotifyState?.connected || spotifyState?.currentTrack) &&
    !(activeWorkout?.exercises?.length > 0 && currentTab === 'workouts')
  );

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.classList.toggle('tribe-has-miniplayer', isMiniPlayerVisible);
    return () => {
      document.body.classList.remove('tribe-has-miniplayer');
    };
  }, [isMiniPlayerVisible]);

  // Strict Authentication Gate: Require connected Gmail session before showing any profile dashboard
  if (!accountSession?.token || !accountSession?.account?.id) {
    return (
      <div className="min-h-[100dvh] bg-[#faf5ee] text-[#16151a] relative overflow-x-clip">
        <LiveWaveBackground />
        {isApplyingUpdate && (
          <div className="fixed top-[calc(12px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-[#16151a] text-white font-mono font-bold text-[11px] uppercase tracking-wider shadow-xl">
            New TRIBE update found — updating automatically...
          </div>
        )}
        <div className="relative z-[2]">
          <AuthGateScreen
            onAuthenticated={(sess, accountDb) => {
              setAccountSession(sess);
              if (accountDb) handleHydrateDatabaseFromAccount(accountDb);
            }}
            onOpenMobileModal={() => setShowMobileConnectModal(true)}
          />
        </div>
        {showMobileConnectModal && (
          <Suspense fallback={null}>
            <MobilePhoneConnectModal
              isOpen={showMobileConnectModal}
              onClose={() => setShowMobileConnectModal(false)}
              tunnelUrl="https://tarang18.github.io/gymtrack/"
            />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#faf5ee] text-[#16151a] flex flex-col font-['Archivo',sans-serif] relative overflow-x-clip">
      <LiveWaveBackground />
      {isApplyingUpdate && (
        <div className="fixed top-[calc(12px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-[#16151a] text-white font-mono font-bold text-[11px] uppercase tracking-wider shadow-xl border border-[#ff5a1f]/40">
          {otaStatus?.message || 'Online update synced — applying now...'}
        </div>
      )}
      {!isApplyingUpdate && otaStatus?.status === 'ready_deferred' && (
        <div className="fixed top-[calc(12px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#16151a] text-white font-mono font-bold text-[10px] uppercase tracking-wider shadow-xl border border-[#ff5a1f]/40">
          <span>Update Ready</span>
          <button
            type="button"
            onClick={() => applySyncedOnlineUpdate(otaStatus.buildId)}
            className="px-2 py-0.5 rounded-full bg-[#ff5a1f] text-white text-[10px] font-bold"
          >
            Apply
          </button>
        </div>
      )}
      {apkUpdate?.available && !apkUpdate?.dismissed && (
        <div className="relative z-[95] w-full max-w-md md:max-w-[720px] lg:max-w-[780px] mx-auto px-3 sm:px-4 pt-[max(10px,env(safe-area-inset-top))]">
          <div className="rounded-2xl bg-[#16151a] text-white border border-[#ff5a1f]/40 px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-condensed font-black uppercase tracking-wider text-[#ff5a1f] flex items-center gap-1.5">
                <span>TRIBE APK Update v{apkUpdate.versionName}</span>
                {apkUpdate.isLegacyDebugUpgrade && (
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-amber-300 font-mono">
                    ONE-TIME KEY MIGRATION
                  </span>
                )}
              </div>
              <p className="text-[10px] font-mono text-white/80 leading-snug mt-0.5">
                {apkUpdate.statusMsg || apkUpdate.notes}
              </p>
              {apkUpdate.status === 'downloading' && (
                <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[#ff5a1f] transition-all duration-200"
                    style={{ width: `${apkUpdate.progress || 10}%` }}
                  />
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={apkUpdate.status === 'downloading'}
                onClick={() => {
                  if (window.TribeAndroidBridge?.downloadAndInstallApkUpdate) {
                    window.TribeAndroidBridge.downloadAndInstallApkUpdate(apkUpdate.apkUrl);
                  } else {
                    window.location.href = apkUpdate.apkUrl;
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] disabled:opacity-60 text-white text-[10px] font-condensed font-black uppercase tracking-wider"
              >
                {apkUpdate.status === 'downloading' ? `${apkUpdate.progress || 0}%` : 'Update Now'}
              </button>
              <button
                type="button"
                onClick={() => setApkUpdate((prev) => (prev ? { ...prev, dismissed: true } : null))}
                className="px-2 py-1.5 rounded-xl bg-white/10 text-white/75 hover:text-white text-[10px] font-mono"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Adaptive Android/Tablet/Desktop Centered Container */}
      <main
        key={activeProfileId}
        className={`relative z-[2] flex-1 w-full max-w-md md:max-w-[720px] lg:max-w-[780px] mx-auto px-3 sm:px-4 pt-[max(14px,env(safe-area-inset-top))] ${
          isMiniPlayerVisible
            ? 'pb-[calc(154px+env(safe-area-inset-bottom,0px))]'
            : 'pb-[calc(108px+env(safe-area-inset-bottom,0px))]'
        }`}
      >
        {/* TAB 1: HOME (Flutter-Grade Interactive Experience) */}
        {currentTab === 'home' && (
          <FlutterScreen key="tab-home" screenKey="tab-home">
          <GymTrackHome
            userProfile={userProfile}
            setUserProfile={setUserProfile}
            profiles={profiles}
            activeProfileId={activeProfileId}
            onOpenProfileModal={(mode = 'list') => setProfileModalState({ isOpen: true, mode })}
            accountSession={accountSession}
            onOpenAccountModal={(tab = 'account') => setAccountModalState({ isOpen: true, tab })}
            weeklySplit={weeklySplit}
            setWeeklySplit={setWeeklySplit}
            nutritionToday={nutritionToday}
            setNutritionToday={setNutritionToday}
            nutritionLogs={nutritionLogs}
            setNutritionLogs={setNutritionLogs}
            aiSuggestion={aiSuggestion}
            setAiSuggestion={setAiSuggestion}
            workoutLogs={workoutLogs}
            activityLogs={activityLogs}
            activeWorkout={activeWorkout}
            todaySteps={todaySteps}
            setTodaySteps={setTodaySteps}
            stepLogs={stepLogs}
            setStepLogs={setStepLogs}
            onOpenActivityFeed={() => setShowActivityFeed(true)}
            onStartWorkout={handleStartWorkout}
            onNavigateTab={(tab) => setCurrentTab(tab)}
            onOpenQuickAdd={() => setShowQuickActionModal(true)}
            onOpenMobileModal={() => setShowMobileConnectModal(true)}
            spotifyState={spotifyState}
            setSpotifyState={setSpotifyState}
            appleWatchData={appleWatchData}
            setAppleWatchData={setAppleWatchData}
            setWeightLogs={setWeightLogs}
            onRecordActivity={recordActivity}
          />
          </FlutterScreen>
        )}

        {/* TAB 2: WORKOUT */}
        {currentTab === 'workouts' && (
          <FlutterScreen key="tab-workouts" screenKey="tab-workouts" className="space-y-4 pb-10">
            {!activeWorkout && (
              <div className="flex items-center justify-between pt-1 mb-2">
                <button 
                  onClick={() => setCurrentTab('home')}
                  className="text-xs font-bold text-[#ff5a1f] hover:underline flex items-center gap-1"
                >
                  ← Back to Home
                </button>
                <span className="text-xs font-mono font-bold text-[#8a8578]">Workout Routines</span>
              </div>
            )}

            <Suspense fallback={<TabLoadingSkeleton />}>
              <WorkoutTrackerView
                activeWorkout={activeWorkout}
                setActiveWorkout={setActiveWorkout}
                workoutLogs={workoutLogs}
                setWorkoutLogs={setWorkoutLogs}
                personalRecords={personalRecords}
                setPersonalRecords={setPersonalRecords}
                unitSystem={userProfile.unitSystem || 'metric'}
                onStartRestTimer={handleStartRestTimer}
                onNavigateTab={(tab) => setCurrentTab(tab)}
                setUserProfile={setUserProfile}
                weeklySplit={weeklySplit}
                setWeeklySplit={setWeeklySplit}
                onRecordActivity={recordActivity}
                customRoutines={customRoutines}
                setCustomRoutines={setCustomRoutines}
                spotifyState={spotifyState}
                setSpotifyState={setSpotifyState}
              />
            </Suspense>
          </FlutterScreen>
        )}

        {/* TAB 3: NUTRITION & AI FOOD TRACKER */}
        {currentTab === 'nutrition' && (
          <FlutterScreen key="tab-nutrition" screenKey="tab-nutrition" className="space-y-4 pb-20">
            <div className="flex items-center justify-between pt-1 mb-2">
              <button 
                onClick={() => setCurrentTab('home')}
                className="text-xs font-bold text-[#ff5a1f] hover:underline flex items-center gap-1"
              >
                ← Back to Home
              </button>
              <span className="text-xs font-mono font-bold text-[#8a8578]">AI Nutrition Hub</span>
            </div>

            <Suspense fallback={<TabLoadingSkeleton />}>
              <NutritionTrackerView
                nutritionToday={nutritionToday}
                setNutritionToday={setNutritionToday}
                nutritionLogs={nutritionLogs}
                setNutritionLogs={setNutritionLogs}
                userProfile={userProfile}
                setUserProfile={setUserProfile}
                onRecordActivity={recordActivity}
              />
            </Suspense>
          </FlutterScreen>
        )}

        {/* TAB 4: PROGRESS & ANALYTICS */}
        {currentTab === 'progress' && (
          <FlutterScreen key="tab-progress" screenKey="tab-progress" className="space-y-4 pb-20">
            <div className="flex items-center justify-between pt-1 mb-2">
              <button 
                onClick={() => setCurrentTab('home')}
                className="text-xs font-bold text-[#ff5a1f] hover:underline flex items-center gap-1"
              >
                ← Back to Home
              </button>
              <span className="text-xs font-mono font-bold text-[#8a8578]">Progress Tracker</span>
            </div>

            {/* Sub-tab pills for Progress */}
            <SpringPillTabs
              layoutId="progressSubTabPill"
              activeId={progressSubTab}
              onChange={setProgressSubTab}
              tabs={[
                { id: 'weight', label: 'Weight' },
                { id: 'photos', label: 'Photos' },
                { id: 'measurements', label: 'Tape' },
                { id: 'analytics', label: 'Heatmap' }
              ]}
            />

            <Suspense fallback={<TabLoadingSkeleton />}>
              {progressSubTab === 'weight' && (
                <WeightTrackerView
                  weightLogs={weightLogs}
                  setWeightLogs={setWeightLogs}
                  userProfile={userProfile}
                  setUserProfile={setUserProfile}
                  unitSystem={userProfile.unitSystem || 'metric'}
                  onRecordActivity={recordActivity}
                />
              )}

              {progressSubTab === 'photos' && (
                <BodyImageView
                  photos={photos}
                  setPhotos={setPhotos}
                  weightLogs={weightLogs}
                  unitSystem={userProfile.unitSystem || 'metric'}
                  onRecordActivity={recordActivity}
                />
              )}

              {progressSubTab === 'measurements' && (
                <BodyMeasurementsView
                  measurements={measurements}
                  setMeasurements={setMeasurements}
                  unitSystem={userProfile.unitSystem || 'metric'}
                  onRecordActivity={recordActivity}
                />
              )}

              {progressSubTab === 'analytics' && (
                <AnalyticsView
                  workoutLogs={workoutLogs}
                  weightLogs={weightLogs}
                  unitSystem={userProfile.unitSystem || 'metric'}
                />
              )}
            </Suspense>
          </FlutterScreen>
        )}

        {/* TAB 5: PROFILE */}
        {currentTab === 'profile' && (
          <FlutterScreen key="tab-profile" screenKey="tab-profile" className="space-y-4 pb-20">
            <div className="flex items-center justify-between pt-1 mb-2">
              <button 
                onClick={() => setCurrentTab('home')}
                className="text-xs font-bold text-[#ff5a1f] hover:underline flex items-center gap-1"
              >
                ← Back to Home
              </button>
              <span className="text-xs font-mono font-bold text-[#8a8578]">
                {userProfile?.name ? `${userProfile.name}'s Profile` : 'Athlete Profile'}
              </span>
            </div>

            <Suspense fallback={<TabLoadingSkeleton />}>
              <GymTrackProfileView
                userProfile={userProfile}
                setUserProfile={setUserProfile}
                profiles={profiles}
                activeProfileId={activeProfileId}
                onSwitchProfile={handleSwitchProfile}
                onDeleteProfile={handleDeleteProfile}
                onOpenProfileModal={(mode = 'list') => setProfileModalState({ isOpen: true, mode })}
                accountSession={accountSession}
                dailyArchives={dailyArchives}
                onOpenAccountModal={(tab = 'account') => setAccountModalState({ isOpen: true, tab })}
                allState={{
                  userProfile,
                  weeklySplit,
                  nutritionToday,
                  nutritionLogs,
                  aiSuggestion,
                  weightLogs,
                  workoutLogs,
                  personalRecords,
                  activityLogs,
                  measurements,
                  photos,
                  todaySteps,
                  stepLogs,
                  customRoutines,
                  spotifyState,
                  appleWatchData
                }}
                onOpenActivityFeed={() => setShowActivityFeed(true)}
                onResetDatabase={() => setShowResetConfirm(true)}
                spotifyProps={{
                  spotifyState,
                  setSpotifyState,
                  onRecordActivity: recordActivity
                }}
                appleWatchProps={{
                  appleWatchData,
                  setAppleWatchData,
                  todaySteps,
                  setTodaySteps,
                  stepLogs,
                  setStepLogs,
                  userProfile,
                  setWeightLogs,
                  setUserProfile,
                  onRecordActivity: recordActivity
                }}
                otaStatus={otaStatus}
                onCheckOnlineUpdate={() => runOnlineUpdateCheck({ manual: true })}
                onApplyOnlineUpdate={() => applySyncedOnlineUpdate(otaStatus.buildId)}
              />
            </Suspense>
          </FlutterScreen>
        )}

      </main>

      {/* Persistent Floating Spotify Mini-Player across tabs */}
      {(() => {
        const showMiniPlayer = isMiniPlayerVisible;
        const hideDock = Boolean(activeWorkout?.exercises?.length > 0 && currentTab === 'workouts');
        return (
          <>
            {showMiniPlayer && (
              <SpotifyMiniPlayer
                spotifyState={spotifyState}
                setSpotifyState={setSpotifyState}
                onRefreshLive={refreshSpotifyLiveGlobal}
                onOpenFullPlayer={() => {
                  setCurrentTab('home');
                  setTimeout(() => {
                    document.getElementById('tribe-spotify-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 120);
                }}
              />
            )}

            {/* Mobile-Native Flutter Dock Navigation Bar */}
            {!hideDock && (
              <GymTrackBottomNav
                currentTab={currentTab}
                setCurrentTab={setCurrentTab}
                hasActiveWorkout={Boolean(activeWorkout)}
              />
            )}

            {/* Floating Rest Timer */}
            <FloatingRestTimer
              timerState={timerState}
              setTimerState={setTimerState}
              hasMiniPlayer={showMiniPlayer}
              currentTab={currentTab}
            />
          </>
        );
      })()}

      {/* Quick Action Floating Modal */}
      {showQuickActionModal && (
        <Suspense fallback={null}>
          <QuickActionModal
            isOpen={showQuickActionModal}
            onClose={() => setShowQuickActionModal(false)}
            onSelectAction={handleSelectQuickAction}
          />
        </Suspense>
      )}

      {/* Live Activity Feed & Audit Trail Modal */}
      {showActivityFeed && (
        <Suspense fallback={null}>
          <ActivityFeedModal
            isOpen={showActivityFeed}
            onClose={() => setShowActivityFeed(false)}
            activityLogs={activityLogs}
            onDeleteActivity={(id) => setActivityLogs(prev => (prev || []).filter(a => a.id !== id))}
            onNavigateTab={setCurrentTab}
          />
        </Suspense>
      )}

      <ConfirmDialog
        isOpen={showResetConfirm}
        title="Reset All Data to Default?"
        message="This will restore TRIBE back to default seed data across local storage and your connected backend."
        confirmText="Reset Database"
        onCancel={() => setShowResetConfirm(false)}
        onConfirm={async () => {
          try {
            await apiResetDatabase();
          } catch {
            // Reset offline fallback cleanly
          }
          clearAllUserDataStorage({ clearSession: false });
          const res = await fetchBackendData({ cacheBust: true });
          if (res && !res.__unauthorized) {
            handleHydrateDatabaseFromAccount(res);
          } else {
            window.location.reload();
          }
          setShowResetConfirm(false);
        }}
      />

      {/* Mobile Phone QR & PWA Setup Modal */}
      {showMobileConnectModal && (
        <Suspense fallback={null}>
          <MobilePhoneConnectModal
            isOpen={showMobileConnectModal}
            onClose={() => setShowMobileConnectModal(false)}
            tunnelUrl="https://tarang18.github.io/gymtrack/"
          />
        </Suspense>
      )}

      {/* Gmail Profile Scope Modal */}
      {profileModalState.isOpen && (
        <Suspense fallback={null}>
          <ProfileManagerModal
            isOpen={profileModalState.isOpen}
            initialMode={profileModalState.mode}
            onClose={() => setProfileModalState({ isOpen: false, mode: 'list' })}
            profiles={profiles}
            activeProfileId={activeProfileId}
            liveActiveProfile={userProfile}
            liveActiveWorkoutCount={workoutLogs?.length || 0}
            accountSession={accountSession}
            onSwitchProfile={handleSwitchProfile}
            onCreateProfile={handleCreateProfile}
            onDeleteProfile={handleDeleteProfile}
            onSwitchGmailAccount={() => {
              setProfileModalState({ isOpen: false, mode: 'list' });
              setAccountModalState({ isOpen: true, tab: 'account' });
            }}
            onEditOwnProfile={() => {
              setProfileModalState({ isOpen: false, mode: 'list' });
              setCurrentTab('profile');
            }}
            onSignOut={handleSignOut}
          />
        </Suspense>
      )}

      {/* Gmail & Mobile Number Login, Daily Vault & Report Delivery Modal */}
      {accountModalState.isOpen && (
        <Suspense fallback={null}>
          <AccountSyncModal
            isOpen={accountModalState.isOpen}
            initialTab={accountModalState.tab}
            onClose={() => setAccountModalState({ isOpen: false, tab: 'account' })}
            accountSession={accountSession}
            onAccountSessionChange={(sess) => {
              if (!sess) {
                handleSignOut();
                return;
              }
              setAccountSession(sess);
            }}
            onHydrateDatabaseFromAccount={handleHydrateDatabaseFromAccount}
            currentSnapshot={{
              ...buildCurrentSnapshot(),
              activeProfileId,
              profiles,
              dailyArchives
            }}
            dailyArchives={dailyArchives}
            onUpsertDailyArchive={handleUpsertDailyArchive}
          />
        </Suspense>
      )}

    </div>
  );
}
