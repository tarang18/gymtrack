import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { FLUTTER_SPRING } from './MotionPrimitives';
import {
  Watch,
  HeartPulse,
  Flame,
  Clock,
  Moon,
  Upload,
  Check,
  X,
  Copy,
  Edit3,
  Wifi,
  Smartphone,
  RefreshCw,
  Trash2,
  AlertCircle
} from 'lucide-react';
import {
  apiSyncAppleWatch,
  apiFetchAppleWatch,
  apiClearAppleWatch,
  apiSyncSteps,
  getEffectiveBackendOrigin,
  getStoredAccountSession
} from '../utils/apiClient';

function extractAttr(tag, name) {
  const m = tag.match(new RegExp(`${name}="([^"]*)"`));
  return m ? m[1] : '';
}

function createXmlDayAggregator() {
  let tail = '';
  const dailyMap = {};

  const ensureDay = (d) => {
    if (!dailyMap[d]) {
      dailyMap[d] = {
        date: d,
        steps: 0,
        activeCalories: 0,
        exerciseMinutes: 0,
        hrSum: 0,
        hrCount: 0,
        hrMax: 0,
        restingHr: 0,
        sleepMins: 0,
        weightKg: null,
        sourceName: 'Apple Watch'
      };
    }
    return dailyMap[d];
  };

  const processText = (text) => {
    const lines = (tail + text).split('\n');
    tail = lines.pop() || '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.includes('<Record ')) continue;

      const type = extractAttr(line, 'type');
      const startDate = extractAttr(line, 'startDate');
      if (!startDate || startDate.length < 10) continue;
      const day = startDate.slice(0, 10);

      if (type === 'HKQuantityTypeIdentifierStepCount') {
        const val = parseFloat(extractAttr(line, 'value'));
        if (!Number.isNaN(val)) ensureDay(day).steps += Math.round(val);
      } else if (type === 'HKQuantityTypeIdentifierActiveEnergyBurned') {
        const val = parseFloat(extractAttr(line, 'value'));
        if (!Number.isNaN(val)) ensureDay(day).activeCalories += val;
      } else if (type === 'HKQuantityTypeIdentifierAppleExerciseTime') {
        const val = parseFloat(extractAttr(line, 'value'));
        if (!Number.isNaN(val)) ensureDay(day).exerciseMinutes += val;
      } else if (type === 'HKQuantityTypeIdentifierHeartRate') {
        const val = parseFloat(extractAttr(line, 'value'));
        if (!Number.isNaN(val)) {
          const entry = ensureDay(day);
          entry.hrSum += val;
          entry.hrCount += 1;
          if (val > entry.hrMax) entry.hrMax = Math.round(val);
        }
      } else if (type === 'HKQuantityTypeIdentifierRestingHeartRate') {
        const val = parseFloat(extractAttr(line, 'value'));
        if (!Number.isNaN(val)) ensureDay(day).restingHr = Math.round(val);
      } else if (type === 'HKQuantityTypeIdentifierBodyMass') {
        const val = parseFloat(extractAttr(line, 'value'));
        const unit = extractAttr(line, 'unit');
        if (!Number.isNaN(val)) {
          ensureDay(day).weightKg = Number((unit === 'lb' ? val * 0.453592 : val).toFixed(1));
        }
      } else if (type === 'HKCategoryTypeIdentifierSleepAnalysis') {
        const endDate = extractAttr(line, 'endDate');
        const val = extractAttr(line, 'value');
        if (endDate && !val.includes('InBed') && !val.includes('Awake')) {
          const diffMs = new Date(endDate.replace(' ', 'T')) - new Date(startDate.replace(' ', 'T'));
          if (diffMs > 0 && diffMs < 16 * 3600 * 1000) {
            ensureDay(day).sleepMins += diffMs / 60000;
          }
        }
      }
    }
  };

  const finalize = () => {
    if (tail) processText('\n');
    return Object.values(dailyMap).sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || ''))).slice(0, 30);
  };

  return { processText, finalize };
}

function parseAppleHealthXmlChunked(file) {
  return new Promise((resolve, reject) => {
    const CHUNK_SIZE = 2 * 1024 * 1024;
    const reader = new FileReader();
    let offset = 0;
    const aggregator = createXmlDayAggregator();

    const readNext = () => {
      if (offset >= file.size) {
        resolve(aggregator.finalize());
        return;
      }
      reader.readAsText(file.slice(offset, offset + CHUNK_SIZE));
    };

    reader.onload = (e) => {
      aggregator.processText(e.target.result || '');
      offset += CHUNK_SIZE;
      readNext();
    };
    reader.onerror = () => reject(new Error('Failed reading Apple Health export.xml.'));
    readNext();
  });
}

async function parseAppleHealthZip(file) {
  const tailSize = Math.min(file.size, 65536);
  const tailBuf = new Uint8Array(await file.slice(file.size - tailSize, file.size).arrayBuffer());
  let eocdOffset = -1;
  for (let i = tailBuf.length - 22; i >= 0; i--) {
    if (
      tailBuf[i] === 0x50 &&
      tailBuf[i + 1] === 0x4b &&
      tailBuf[i + 2] === 0x05 &&
      tailBuf[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid Apple Health ZIP archive.');

  const view = new DataView(tailBuf.buffer, tailBuf.byteOffset, tailBuf.byteLength);
  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  if (cdOffset === 0xffffffff || cdOffset + cdSize > file.size) {
    throw new Error('ZIP64 archive is too large — unzip export.xml first and upload export.xml directly.');
  }

  const cdBuf = new Uint8Array(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const cdView = new DataView(cdBuf.buffer, cdBuf.byteOffset, cdBuf.byteLength);
  const decoder = new TextDecoder('utf-8');

  let pos = 0;
  let targetEntry = null;
  while (pos + 46 <= cdBuf.length) {
    if (cdView.getUint32(pos, true) !== 0x02014b50) break;
    const method = cdView.getUint16(pos + 10, true);
    const compSize = cdView.getUint32(pos + 20, true);
    const nameLen = cdView.getUint16(pos + 28, true);
    const extraLen = cdView.getUint16(pos + 30, true);
    const commentLen = cdView.getUint16(pos + 32, true);
    const localHeaderOffset = cdView.getUint32(pos + 42, true);
    const entryName = decoder.decode(cdBuf.subarray(pos + 46, pos + 46 + nameLen));

    const lowerName = entryName.toLowerCase();
    if (lowerName.endsWith('/export.xml') || lowerName === 'export.xml') {
      targetEntry = { method, compSize, localHeaderOffset };
      break;
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }

  if (!targetEntry) {
    throw new Error('Could not find export.xml inside this .zip archive.');
  }

  const localHeaderBuf = new Uint8Array(
    await file.slice(targetEntry.localHeaderOffset, targetEntry.localHeaderOffset + 30).arrayBuffer()
  );
  const lhView = new DataView(localHeaderBuf.buffer, localHeaderBuf.byteOffset, localHeaderBuf.byteLength);
  const lhNameLen = lhView.getUint16(26, true);
  const lhExtraLen = lhView.getUint16(28, true);
  const dataStart = targetEntry.localHeaderOffset + 30 + lhNameLen + lhExtraLen;
  const entrySlice = file.slice(dataStart, dataStart + targetEntry.compSize);

  let textStream;
  if (targetEntry.method === 0) {
    textStream = entrySlice.stream();
  } else if (targetEntry.method === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot decompress .zip directly — please unzip and select export.xml.');
    }
    textStream = entrySlice.stream().pipeThrough(new DecompressionStream('deflate-raw'));
  } else {
    throw new Error(`Unsupported ZIP compression method (${targetEntry.method}). Please unzip export.xml first.`);
  }

  const reader = textStream.getReader();
  const utf8Decoder = new TextDecoder('utf-8');
  const aggregator = createXmlDayAggregator();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    aggregator.processText(utf8Decoder.decode(value, { stream: true }));
  }
  const rest = utf8Decoder.decode();
  if (rest) aggregator.processText(rest);
  return aggregator.finalize();
}

function parseHealthAutoExportJson(json) {
  const metrics = json?.data?.metrics;
  if (!Array.isArray(metrics)) return null;

  const pickSum = (names) => {
    const m = metrics.find((x) => names.includes((x.name || '').toLowerCase()));
    if (!m || !Array.isArray(m.data) || m.data.length === 0) return null;
    return Math.round(m.data.reduce((s, pt) => s + (parseFloat(pt.qty ?? pt.Avg ?? pt.sum ?? 0) || 0), 0));
  };
  const pickAvg = (names) => {
    const m = metrics.find((x) => names.includes((x.name || '').toLowerCase()));
    if (!m || !Array.isArray(m.data) || m.data.length === 0) return null;
    const sum = m.data.reduce((s, pt) => s + (parseFloat(pt.Avg ?? pt.qty ?? 0) || 0), 0);
    return Math.round(sum / m.data.length);
  };

  return {
    steps: pickSum(['step_count', 'steps']),
    activeCalories: pickSum(['active_energy', 'active_calories', 'activeenergyburned']),
    exerciseMinutes: pickSum(['apple_exercise_time', 'exercise_minutes']),
    avgHeartRate: pickAvg(['heart_rate', 'avg_heart_rate']),
    restingHeartRate: pickAvg(['resting_heart_rate']),
    sleepHours: (() => {
      const mins = pickSum(['sleep_analysis']);
      return mins !== null ? Number((mins / 60).toFixed(1)) : null;
    })()
  };
}

function parseAppleHealthCsv(text) {
  const rows = text.trim().split(/\r?\n/).filter(Boolean);
  if (rows.length < 2) return null;
  const headers = rows[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
  const latest = rows[rows.length - 1].split(',').map((c) => c.trim().replace(/["']/g, ''));
  const findCol = (keywords) => {
    const idx = headers.findIndex((h) => keywords.some((k) => h.includes(k)));
    if (idx < 0) return null;
    const n = parseFloat(latest[idx]);
    return Number.isNaN(n) ? null : n;
  };
  const dateIdx = headers.findIndex((h) => h.includes('date') || h.includes('start'));
  const sleepRaw = findCol(['sleep']);
  return {
    date: dateIdx >= 0 && latest[dateIdx] ? latest[dateIdx].slice(0, 10) : new Date().toISOString().split('T')[0],
    steps: findCol(['step']) !== null ? Math.round(findCol(['step'])) : null,
    activeCalories: findCol(['active', 'calorie', 'kcal', 'energy']) !== null ? Math.round(findCol(['active', 'calorie', 'kcal', 'energy'])) : null,
    avgHeartRate: findCol(['heart', 'bpm', 'hr']) !== null ? Math.round(findCol(['heart', 'bpm', 'hr'])) : null,
    restingHeartRate: null,
    exerciseMinutes: findCol(['exercise', 'minute']) !== null ? Math.round(findCol(['exercise', 'minute'])) : null,
    sleepHours: sleepRaw !== null ? Number(sleepRaw.toFixed(1)) : null
  };
}

export default function AppleWatchSyncCard({
  appleWatchData,
  setAppleWatchData,
  todaySteps,
  setTodaySteps,
  stepLogs,
  setStepLogs,
  userProfile,
  setWeightLogs,
  setUserProfile,
  onRecordActivity,
  compact = false
}) {
  const [showExtractModal, setShowExtractModal] = useState(false);
  const [modalTab, setModalTab] = useState('wifi'); // 'wifi', 'import', 'manual'
  const [extracting, setExtracting] = useState(false);
  const [checkingWebhook, setCheckingWebhook] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedShortcutUrl, setCopiedShortcutUrl] = useState(false);
  const [nativeHealthState, setNativeHealthState] = useState(null);
  const lastNativeHealthSigRef = useRef('');
  const appleWatchDataRef = useRef(appleWatchData);
  appleWatchDataRef.current = appleWatchData;
  const isNativeAndroid = typeof window !== 'undefined' && Boolean(window.TribeAndroidBridge);

  const w = appleWatchData || {};
  const isRealSynced = Boolean(w.connected && w.syncedAt && w.source && w.source !== 'default' && w.source !== 'unconnected');

  useEffect(() => {
    if (!showExtractModal) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowExtractModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showExtractModal]);

  const [manualForm, setManualForm] = useState({
    steps: isRealSynced && w.steps !== null ? w.steps : '',
    activeCalories: isRealSynced && w.activeCalories !== null ? w.activeCalories : '',
    avgHeartRate: isRealSynced && w.avgHeartRate !== null ? w.avgHeartRate : '',
    restingHeartRate: isRealSynced && w.restingHeartRate !== null ? w.restingHeartRate : '',
    exerciseMinutes: isRealSynced && w.exerciseMinutes !== null ? w.exerciseMinutes : '',
    sleepHours: isRealSynced && w.sleepHours !== null ? w.sleepHours : ''
  });

  useEffect(() => {
    const synced = Boolean(
      appleWatchData?.connected &&
      appleWatchData?.syncedAt &&
      appleWatchData?.source !== 'default' &&
      appleWatchData?.source !== 'unconnected'
    );
    setManualForm({
      steps: synced && appleWatchData?.steps !== null ? appleWatchData.steps : '',
      activeCalories: synced && appleWatchData?.activeCalories !== null ? appleWatchData.activeCalories : '',
      avgHeartRate: synced && appleWatchData?.avgHeartRate !== null ? appleWatchData.avgHeartRate : '',
      restingHeartRate: synced && appleWatchData?.restingHeartRate !== null ? appleWatchData.restingHeartRate : '',
      exerciseMinutes: synced && appleWatchData?.exerciseMinutes !== null ? appleWatchData.exerciseMinutes : '',
      sleepHours: synced && appleWatchData?.sleepHours !== null ? appleWatchData.sleepHours : ''
    });
  }, [appleWatchData]);

  // URL parameter ingest if opened via Apple Shortcut (?watchSteps=...&watchHr=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hasWatch = params.has('watchSteps') || params.has('watchHr') || params.has('watchKcal');
    if (!hasWatch) return;

    const nextWatch = {
      connected: true,
      deviceName: params.get('watchModel') || 'Apple Watch (Wi-Fi Shortcut)',
      date: new Date().toISOString().split('T')[0],
      steps: params.has('watchSteps') ? parseInt(params.get('watchSteps'), 10) : null,
      activeCalories: params.has('watchKcal') ? parseInt(params.get('watchKcal'), 10) : null,
      avgHeartRate: params.has('watchHr') ? parseInt(params.get('watchHr'), 10) : null,
      restingHeartRate: params.has('watchRhr') ? parseInt(params.get('watchRhr'), 10) : null,
      exerciseMinutes: params.has('watchMins') ? parseInt(params.get('watchMins'), 10) : null,
      sleepHours: params.has('watchSleep') ? parseFloat(params.get('watchSleep')) : null,
      syncedAt: new Date().toISOString(),
      source: 'wifi-shortcut-url'
    };

    ['watchSteps', 'watchHr', 'watchKcal', 'watchRhr', 'watchMins', 'watchSleep', 'watchModel'].forEach((k) =>
      params.delete(k)
    );
    const clean = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${clean ? `?${clean}` : ''}${window.location.hash}`);

    applyExtractedWatchData(nextWatch);
  }, []);

  // Auto-sync vitals (calories, heart rate, exercise, sleep, weight) from Android Health Connect
  useEffect(() => {
    if (typeof window === 'undefined' || !window.TribeAndroidBridge) return;

    const applyNativeHealth = (detail) => {
      if (!detail || !detail.isNativeAndroid) return;
      setNativeHealthState(detail);

      const hasVitals =
        detail.hcActiveCalories != null ||
        detail.hcAvgHeartRate != null ||
        detail.hcLatestHeartRateBpm != null ||
        detail.hcRestingHeartRate != null ||
        detail.hcExerciseMinutes != null ||
        detail.hcSleepHours != null ||
        (Array.isArray(detail.hcWorkouts) && detail.hcWorkouts.length > 0) ||
        (detail.healthConnectGranted && Number(detail.hcSteps || 0) > 0);
      if (!hasVitals) return;

      const today = detail.date || new Date().toISOString().split('T')[0];
      const nextSteps = detail.hcSteps >= 0 ? detail.hcSteps : detail.steps >= 0 ? detail.steps : null;
      const workoutsList = Array.isArray(detail.hcWorkouts) ? detail.hcWorkouts : [];
      const dataSources = Array.isArray(detail.hcDataSources) ? detail.hcDataSources : [];
      const bridgeSource = detail.hcWatchBridgeSource || null;
      const sig = [
        today,
        nextSteps ?? '',
        detail.hcActiveCalories ?? '',
        detail.hcAvgHeartRate ?? '',
        detail.hcMaxHeartRate ?? '',
        detail.hcLatestHeartRateBpm ?? '',
        detail.hcRestingHeartRate ?? '',
        detail.hcExerciseMinutes ?? '',
        detail.hcSleepHours ?? '',
        detail.hcSleepDeepMinutes ?? '',
        detail.hcSleepRemMinutes ?? '',
        detail.hcSleepLightMinutes ?? '',
        workoutsList.length,
        dataSources.join(','),
        detail.hcWeightKg ?? ''
      ].join('|');

      if (sig === lastNativeHealthSigRef.current) return;
      lastNativeHealthSigRef.current = sig;

      const cur = appleWatchDataRef.current || {};
      const keepManualWatch =
        cur.connected &&
        cur.date === today &&
        cur.source &&
        cur.source !== 'health-connect' &&
        cur.source !== 'default' &&
        cur.source !== 'unconnected';
      if (keepManualWatch) return;

      const resolvedDeviceName =
        bridgeSource === 'merge'
          ? 'Apple Watch via Merge (Health Connect)'
          : bridgeSource === 'apple_watch_connector'
          ? 'Apple Watch Bridge (Health Connect)'
          : `${detail.deviceModel || 'Android'} (Health Connect)`;

      const nextWatch = {
        connected: true,
        deviceName: resolvedDeviceName,
        date: today,
        steps: nextSteps,
        activeCalories: detail.hcActiveCalories ?? null,
        avgHeartRate: detail.hcAvgHeartRate ?? detail.hcLatestHeartRateBpm ?? null,
        latestHeartRate: detail.hcLatestHeartRateBpm ?? null,
        maxHeartRate: detail.hcMaxHeartRate ?? detail.hcAvgHeartRate ?? null,
        restingHeartRate: detail.hcRestingHeartRate ?? null,
        exerciseMinutes: detail.hcExerciseMinutes ?? null,
        sleepHours: detail.hcSleepHours ?? null,
        sleepStages:
          detail.hcSleepDeepMinutes != null ||
          detail.hcSleepRemMinutes != null ||
          detail.hcSleepLightMinutes != null
            ? {
                deepMinutes: detail.hcSleepDeepMinutes ?? 0,
                remMinutes: detail.hcSleepRemMinutes ?? 0,
                lightMinutes: detail.hcSleepLightMinutes ?? 0,
                awakeMinutes: detail.hcSleepAwakeMinutes ?? 0
              }
            : null,
        workouts: workoutsList,
        healthConnectSources: dataSources,
        watchBridgeSource: bridgeSource,
        syncedAt: new Date().toISOString(),
        source: 'health-connect'
      };
      if (setAppleWatchData) setAppleWatchData(nextWatch);
      apiSyncAppleWatch(nextWatch).catch(() => {});

      if (typeof detail.hcWeightKg === 'number' && detail.hcWeightKg > 20 && setWeightLogs && setUserProfile) {
        setWeightLogs((prev) => {
          const list = prev || [];
          const hasTodayManual = list.some((wRow) => wRow.date === today && wRow.source !== 'health-connect');
          if (hasTodayManual) return list;
          return [
            ...list.filter((wRow) => wRow.date !== today),
            {
              id: `w_hc_${today}`,
              date: today,
              weightKg: detail.hcWeightKg,
              source: 'health-connect',
              notes: 'Auto-synced from Health Connect'
            }
          ];
        });
        setUserProfile((prev) => ({ ...prev, currentWeightKg: detail.hcWeightKg }));
      }
    };

    const onNativeHealth = (ev) => applyNativeHealth(ev.detail);
    window.addEventListener('nativeHealthMetrics', onNativeHealth);
    window.addEventListener('nativePhoneSteps', onNativeHealth);

    try {
      const initialRaw = window.TribeAndroidBridge.getHealthSummaryJson
        ? window.TribeAndroidBridge.getHealthSummaryJson()
        : window.TribeAndroidBridge.getStepStatusJson?.();
      if (initialRaw) applyNativeHealth(JSON.parse(initialRaw));
    } catch {
      // Ignore parse error
    }
    if (window.TribeAndroidBridge.refreshHealthNow) {
      window.TribeAndroidBridge.refreshHealthNow();
    } else {
      window.TribeAndroidBridge.refreshStepsNow?.();
    }

    return () => {
      window.removeEventListener('nativeHealthMetrics', onNativeHealth);
      window.removeEventListener('nativePhoneSteps', onNativeHealth);
    };
  }, [setAppleWatchData, setWeightLogs, setUserProfile]);

  const applyExtractedWatchData = (nextData) => {
    if (setAppleWatchData) setAppleWatchData(nextData);
    apiSyncAppleWatch(nextData).catch(() => {});

    if (typeof nextData.steps === 'number' && nextData.steps >= 0 && setTodaySteps) {
      const heightM = (userProfile?.heightCm || 175) / 100;
      const strideM = heightM * 0.415;
      const updatedSteps = {
        ...todaySteps,
        date: nextData.date || new Date().toISOString().split('T')[0],
        steps: nextData.steps,
        goal: todaySteps?.goal || 10000,
        distanceKm: parseFloat(((nextData.steps * strideM) / 1000).toFixed(2)),
        caloriesBurned: nextData.activeCalories ?? Math.round(nextData.steps * 0.04),
        activeMinutes: nextData.exerciseMinutes ?? Math.round(nextData.steps / 110),
        source: 'apple-watch'
      };
      setTodaySteps(updatedSteps);
      apiSyncSteps(updatedSteps).catch(() => {});
      if (setStepLogs) {
        setStepLogs((prev) => [...(prev || []).filter((l) => l.date !== updatedSteps.date), updatedSteps]);
      }
    }

    if (onRecordActivity) {
      onRecordActivity({
        type: 'watch',
        date: nextData.date || new Date().toISOString().split('T')[0],
        title: `Apple Watch Synced (${nextData.source || 'Watch'})`,
        description: `${nextData.steps !== null ? nextData.steps.toLocaleString() : '--'} steps • ${nextData.activeCalories ?? '--'} kcal • ${nextData.avgHeartRate ?? '--'} bpm`,
        icon: 'Sparkles',
        badgeColor: 'cyan'
      });
    }
  };

  const handleCheckCloudWebhook = async () => {
    setCheckingWebhook(true);
    setErrorMsg('');
    setNotice('');
    try {
      const remote = await apiFetchAppleWatch();
      if (remote && remote.connected && remote.syncedAt && remote.source !== 'default' && remote.source !== 'unconnected') {
        if (setAppleWatchData) setAppleWatchData(remote);
        setNotice(`Fetched real Watch push (${remote.source}, synced ${remote.date || 'today'}).`);
      } else {
        setErrorMsg(
          'No real Apple Watch push has arrived at your cloud webhook yet. Run your Apple Shortcut or Health Auto Export over Wi-Fi first, or import export.zip / export.xml.'
        );
      }
    } catch {
      setErrorMsg('Unable to check cloud webhook right now.');
    } finally {
      setCheckingWebhook(false);
    }
  };

  const handleDisconnectWatch = async () => {
    const empty = {
      connected: false,
      deviceName: 'Apple Watch',
      date: null,
      steps: null,
      activeCalories: null,
      avgHeartRate: null,
      restingHeartRate: null,
      exerciseMinutes: null,
      sleepHours: null,
      recentDays: [],
      syncedAt: null,
      source: 'unconnected'
    };
    if (setAppleWatchData) setAppleWatchData(empty);
    apiClearAppleWatch().catch(() => {});
    setNotice('Cleared Watch data.');
    setTimeout(() => setNotice(''), 3000);
    setShowExtractModal(false);
  };

  const applyXmlDays = (days, sourceLabel) => {
    if (!days.length) {
      setErrorMsg('No Apple Health <Record> step or heart-rate rows found in file.');
      return;
    }
    const latest = days[0];
    const avgHr = latest.hrCount > 0 ? Math.round(latest.hrSum / latest.hrCount) : null;
    const extracted = {
      connected: true,
      deviceName: `Apple Watch (${sourceLabel})`,
      date: latest.date,
      steps: latest.steps || 0,
      activeCalories: Math.round(latest.activeCalories || 0),
      avgHeartRate: avgHr,
      maxHeartRate: latest.hrMax || avgHr,
      restingHeartRate: latest.restingHr || null,
      exerciseMinutes: Math.round(latest.exerciseMinutes || 0),
      sleepHours: latest.sleepMins > 0 ? Number((latest.sleepMins / 60).toFixed(1)) : null,
      extractedDays: days.length,
      recentDays: days.slice(0, 7).map((d) => ({
        date: d.date,
        steps: d.steps,
        activeCalories: Math.round(d.activeCalories),
        avgHeartRate: d.hrCount > 0 ? Math.round(d.hrSum / d.hrCount) : null,
        exerciseMinutes: Math.round(d.exerciseMinutes)
      })),
      syncedAt: new Date().toISOString(),
      source: sourceLabel
    };

    if (latest.weightKg && setWeightLogs && setUserProfile) {
      setWeightLogs((prev) => [
        ...(prev || []).filter((wRow) => wRow.date !== latest.date),
        { id: `w_aw_${Date.now()}`, date: latest.date, weightKg: latest.weightKg, notes: 'Extracted from Apple Health' }
      ]);
      setUserProfile((prev) => ({ ...prev, currentWeightKg: latest.weightKg }));
    }

    applyExtractedWatchData(extracted);
    setNotice(`Extracted ${days.length} real days (${latest.date}: ${extracted.steps.toLocaleString()} steps)!`);
    setTimeout(() => setNotice(''), 5000);
    setShowExtractModal(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtracting(true);
    setErrorMsg('');

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.zip')) {
        const days = await parseAppleHealthZip(file);
        applyXmlDays(days, 'export.zip');
      } else if (lower.endsWith('.xml')) {
        const days = await parseAppleHealthXmlChunked(file);
        applyXmlDays(days, 'export.xml');
      } else if (lower.endsWith('.json')) {
        const text = await file.text();
        const json = JSON.parse(text);
        const hae = parseHealthAutoExportJson(json);
        const flat = hae || json;
        const extracted = {
          connected: true,
          deviceName: json.deviceName || 'Apple Watch (JSON)',
          date: json.date || new Date().toISOString().split('T')[0],
          steps: flat.steps !== undefined && flat.steps !== null ? parseInt(flat.steps, 10) : null,
          activeCalories: flat.activeCalories !== undefined && flat.activeCalories !== null ? parseInt(flat.activeCalories, 10) : null,
          avgHeartRate: flat.avgHeartRate !== undefined && flat.avgHeartRate !== null ? parseInt(flat.avgHeartRate, 10) : null,
          restingHeartRate: flat.restingHeartRate !== undefined && flat.restingHeartRate !== null ? parseInt(flat.restingHeartRate, 10) : null,
          exerciseMinutes: flat.exerciseMinutes !== undefined && flat.exerciseMinutes !== null ? parseInt(flat.exerciseMinutes, 10) : null,
          sleepHours: flat.sleepHours !== undefined && flat.sleepHours !== null ? parseFloat(flat.sleepHours) : null,
          syncedAt: new Date().toISOString(),
          source: hae ? 'health-auto-export' : 'apple-health-json'
        };
        applyExtractedWatchData(extracted);
        setNotice(`Imported Watch JSON (${extracted.steps ?? '--'} steps)!`);
        setTimeout(() => setNotice(''), 5000);
        setShowExtractModal(false);
      } else if (lower.endsWith('.csv')) {
        const text = await file.text();
        const csvData = parseAppleHealthCsv(text);
        if (!csvData) throw new Error('CSV needs header row + at least 1 data row.');
        applyExtractedWatchData({
          connected: true,
          deviceName: 'Apple Watch (CSV)',
          ...csvData,
          syncedAt: new Date().toISOString(),
          source: 'apple-health-csv'
        });
        setNotice(`Imported Watch CSV (${csvData.steps ?? '--'} steps)!`);
        setTimeout(() => setNotice(''), 5000);
        setShowExtractModal(false);
      } else {
        setErrorMsg('Select Apple Health export.zip, export.xml, .json, or .csv.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed parsing Apple Watch export file.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveManual = (e) => {
    e.preventDefault();
    const parseOptInt = (v) => (v === '' || v === null || v === undefined ? null : parseInt(v, 10));
    const parseOptFloat = (v) => (v === '' || v === null || v === undefined ? null : parseFloat(v));
    const nextData = {
      connected: true,
      deviceName: 'Apple Watch (Manual Entry)',
      date: new Date().toISOString().split('T')[0],
      steps: parseOptInt(manualForm.steps),
      activeCalories: parseOptInt(manualForm.activeCalories),
      avgHeartRate: parseOptInt(manualForm.avgHeartRate),
      restingHeartRate: parseOptInt(manualForm.restingHeartRate),
      exerciseMinutes: parseOptInt(manualForm.exerciseMinutes),
      sleepHours: parseOptFloat(manualForm.sleepHours),
      syncedAt: new Date().toISOString(),
      source: 'manual-watch-entry'
    };
    applyExtractedWatchData(nextData);
    setNotice('Manual Watch entry saved & synced.');
    setTimeout(() => setNotice(''), 4000);
    setShowExtractModal(false);
  };

  const backendOrigin = getEffectiveBackendOrigin();
  const accSession = getStoredAccountSession();
  const authQuery =
    accSession?.account?.id && accSession?.token
      ? `accountId=${encodeURIComponent(accSession.account.id)}&token=${encodeURIComponent(accSession.token)}`
      : '';
  const webhookUrl = `${backendOrigin}/api/integrations/apple-watch${authQuery ? `?${authQuery}` : ''}`;
  const shortcutQueryTemplate = `${backendOrigin}/api/integrations/apple-watch?sync=1${authQuery ? `&${authQuery}` : ''}&steps=8500&activeCalories=420&avgHeartRate=72&exerciseMinutes=35&sleepHours=7.5`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={FLUTTER_SPRING}
      className={`rounded-3xl bg-white border border-[#efe8dc] shadow-xl ${compact ? 'p-4' : 'p-5 space-y-3'}`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
              <Watch className="w-4 h-4 text-[#0e9f8f]" />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <h3 className="text-sm font-black uppercase tracking-tight text-[#16151a]">
                {isNativeAndroid ? 'Phone Health & Watch' : 'Apple Watch'}
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border whitespace-nowrap shrink-0 flex items-center gap-1 ${
                  isRealSynced
                    ? 'bg-cyan-500/15 border-cyan-500/35 text-[#0e9f8f]'
                    : 'bg-[#faf5ee] border-[#e8e0d2] text-[#8a8578]'
                }`}
              >
                <Wifi className="w-2.5 h-2.5" />
                <span>{isRealSynced ? w.source : 'Standby'}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isNativeAndroid && (
              <button
                type="button"
                onClick={() => {
                  if (nativeHealthState?.allHealthPermissionsGranted === false) {
                    window.TribeAndroidBridge?.requestStepPermissions?.();
                  } else if (window.TribeAndroidBridge?.refreshHealthNow) {
                    window.TribeAndroidBridge.refreshHealthNow();
                    setNotice('Syncing Health Connect vitals...');
                    setTimeout(() => setNotice(''), 2500);
                  } else {
                    window.TribeAndroidBridge?.refreshStepsNow?.();
                  }
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[#ff5a1f]/15 hover:bg-[#ff5a1f]/25 border border-[#ff5a1f]/40 text-[10px] font-bold uppercase tracking-wider text-[#ff5a1f] flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{nativeHealthState?.allHealthPermissionsGranted === false ? 'Grant' : 'Sync'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowExtractModal(true)}
              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[10px] font-bold uppercase tracking-wider text-[#0e9f8f] hover:text-[#16151a] flex items-center gap-1 shrink-0 transition-colors"
            >
              <Wifi className="w-3 h-3" />
              <span>{isRealSynced ? 'Manage' : 'Connect'}</span>
            </button>
          </div>
        </div>
        <p className="text-[11px] font-mono text-[#8a8578] mt-1.5 leading-snug">
          {isRealSynced
            ? `${w.deviceName || 'Health Sync'} • ${w.date || 'Today'}`
            : isNativeAndroid
            ? nativeHealthState?.allHealthPermissionsGranted === false
              ? 'Grant Health Connect permissions to auto-sync vitals'
              : 'Waiting for Health Connect vitals — tap Sync'
            : 'Ready to sync via Wi-Fi Shortcut or XML import'}
        </p>
      </div>

      {notice && (
        <div className="mt-2 p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-[#0e9f8f] text-[11px] font-bold flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 shrink-0" /> <span>{notice}</span>
        </div>
      )}

      {/* Vitals Grid — shows real fetched data or '--' when unconnected */}
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[
          { label: 'Avg BPM', val: isRealSynced && w.avgHeartRate !== null ? w.avgHeartRate : '--', icon: HeartPulse, iconColor: 'text-rose-400' },
          { label: 'Active Cal', val: isRealSynced && w.activeCalories !== null ? w.activeCalories : '--', icon: Flame, iconColor: 'text-orange-400' },
          { label: 'Exercise', val: isRealSynced && w.exerciseMinutes !== null ? `${w.exerciseMinutes}m` : '--', icon: Clock, iconColor: 'text-[#ff5a1f]' },
          { label: 'Sleep', val: isRealSynced && w.sleepHours !== null ? `${w.sleepHours}h` : '--', icon: Moon, iconColor: 'text-indigo-400' }
        ].map((metric) => {
          const MetricIcon = metric.icon;
          return (
            <motion.button
              key={metric.label}
              type="button"
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setShowExtractModal(true)}
              className="p-2 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] hover:border-[#0e9f8f]/45 transition-colors"
            >
              <MetricIcon className={`w-3.5 h-3.5 ${metric.iconColor} mx-auto mb-1`} />
              <div className="text-sm font-condensed font-black text-[#16151a] leading-none tabular-nums">
                {metric.val}
              </div>
              <div className="text-[9px] font-mono text-[#8a8578] uppercase mt-0.5">{metric.label}</div>
            </motion.button>
          );
        })}
      </div>

      {isRealSynced && (w.latestHeartRate || (Array.isArray(w.workouts) && w.workouts.length > 0) || w.sleepStages) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#8a8578]">
          {w.latestHeartRate ? (
            <span className="px-2 py-0.5 rounded-full bg-[#faf5ee] border border-[#efe8dc]">
              Latest HR: {w.latestHeartRate} bpm
            </span>
          ) : null}
          {Array.isArray(w.workouts) && w.workouts.length > 0 ? (
            <span className="px-2 py-0.5 rounded-full bg-[#faf5ee] border border-[#efe8dc]">
              {w.workouts.length} workout{w.workouts.length > 1 ? 's' : ''}: {w.workouts[0].title || 'Workout'} ({w.workouts[0].durationMinutes}m)
            </span>
          ) : null}
          {w.sleepStages ? (
            <span className="px-2 py-0.5 rounded-full bg-[#faf5ee] border border-[#efe8dc]">
              Sleep Deep {w.sleepStages.deepMinutes}m · REM {w.sleepStages.remMinutes}m
            </span>
          ) : null}
        </div>
      )}

      {/* Extract / Wi-Fi Bridge Modal */}
      {showExtractModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowExtractModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-[#efe8dc] p-5 shadow-2xl space-y-4 max-h-[85dvh] overflow-y-auto no-scrollbar"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efe8dc]">
              <div className="flex items-center gap-2">
                <Watch className="w-5 h-5 text-[#0e9f8f]" />
                <h3 className="font-condensed font-black text-lg text-[#16151a] uppercase tracking-wider">
                  Apple Watch Data Extraction
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close Apple Watch setup"
                onClick={() => setShowExtractModal(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#faf5ee] border border-[#efe8dc]">
              {[
                { id: 'wifi', label: 'Wi-Fi Webhook' },
                { id: 'import', label: 'Import File' },
                { id: 'manual', label: 'Manual Log' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalTab(t.id)}
                  className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                    modalTab === t.id ? 'bg-[#0e9f8f] text-white shadow-sm' : 'text-[#8a8578] hover:text-[#16151a]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {isNativeAndroid && (
              <div className="p-3.5 rounded-2xl bg-[#faf5ee] border border-[#efe8dc] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black uppercase text-[11px] text-[#0e9f8f]">
                    Merge / Health Connect Bridge
                  </span>
                  <button
                    type="button"
                    onClick={() => window.TribeAndroidBridge?.openHealthConnectSettings?.()}
                    className="px-2.5 py-1 rounded-lg bg-[#0e9f8f] text-white text-[10px] font-bold uppercase"
                  >
                    Open Health Connect
                  </button>
                </div>
                <p className="text-[11px] text-[#4a463d] leading-relaxed">
                  Allow <strong>Merge</strong> to write steps, heart rate, sleep, and workouts to Health Connect, and grant <strong>TRIBE</strong> read access—data syncs automatically on tap of <strong>Sync</strong>.
                </p>
                {Array.isArray(w.healthConnectSources) && w.healthConnectSources.length > 0 && (
                  <div className="text-[10px] font-mono text-[#8a8578] break-all">
                    Detected sources: {w.healthConnectSources.join(', ')}
                  </div>
                )}
              </div>
            )}

            {modalTab === 'wifi' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-white border border-cyan-500/25 space-y-2">
                  <div className="flex items-center gap-1.5 text-[#0e9f8f] font-black uppercase text-[11px]">
                    <Smartphone className="w-3.5 h-3.5" /> Technical Reality (Android + Apple Watch)
                  </div>
                  <p className="text-[11px] text-[#4a463d] leading-relaxed">
                    Apple encrypts HealthKit inside your Watch/paired iPhone (there is no iCloud Health API and no Android Bluetooth pairing). To fetch <strong>real</strong> Watch readings automatically over Wi-Fi, push from either <strong>Health Auto Export</strong> (iOS REST API) or an <strong>Apple Shortcut</strong> to the real webhook below:
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] space-y-2.5">
                  <div className="text-[11px] font-black text-[#16151a] uppercase">
                    1. Webhook Endpoint (Supports Health Auto Export &amp; Shortcuts)
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-[#faf5ee] border border-[#e8e0d2] px-2.5 py-1.5 rounded-lg text-[10px] font-mono text-[#0e9f8f] truncate">
                      {webhookUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(webhookUrl);
                        setCopiedWebhook(true);
                        setTimeout(() => setCopiedWebhook(false), 2000);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#faf5ee] text-[#16151a] text-[10px] font-bold flex items-center gap-1 shrink-0"
                    >
                      {copiedWebhook ? <Check className="w-3 h-3 text-[#ff5a1f]" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedWebhook ? 'Copied' : 'URL'}</span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-[#efe8dc] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono text-[#8a8578]">2. Easy 1-Action Apple Shortcut GET URL:</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shortcutQueryTemplate);
                          setCopiedShortcutUrl(true);
                          setTimeout(() => setCopiedShortcutUrl(false), 2000);
                        }}
                        className="text-[10px] font-bold text-[#0e9f8f] hover:underline flex items-center gap-1"
                      >
                        {copiedShortcutUrl ? <Check className="w-3 h-3 text-[#ff5a1f]" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedShortcutUrl ? 'Copied' : 'Copy Example'}</span>
                      </button>
                    </div>
                    <p className="text-[10px] text-[#8a8578] leading-relaxed">
                      In Apple Shortcuts on your Watch or paired iPhone: fetch Steps / Active Energy / Heart Rate / Exercise / Sleep, insert into that URL, and call <strong>Get Contents of URL</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCheckCloudWebhook}
                  disabled={checkingWebhook}
                  className="w-full py-2.5 rounded-xl bg-[#0e9f8f] hover:bg-[#0c897b] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingWebhook ? 'animate-spin' : ''}`} />
                  <span>{checkingWebhook ? 'Checking Cloud...' : 'Check Cloud for Real Watch Push'}</span>
                </button>
              </div>
            )}

            {modalTab === 'import' && (
              <div className="p-4 rounded-2xl bg-white border border-[#efe8dc] space-y-3">
                <div className="text-xs font-black text-[#16151a] uppercase">
                  Parse Real Apple Health File (.zip, .xml, .json, .csv)
                </div>
                <p className="text-[11px] text-[#8a8578] leading-relaxed">
                  Reads genuine Apple Health `<code className="text-[#0e9f8f]">&lt;Record&gt;</code>` metrics directly from <code className="text-[#0e9f8f]">export.zip</code> or <code className="text-[#0e9f8f]">export.xml</code>, <strong>Health Auto Export</strong> <code className="text-[#0e9f8f]">.json</code>, or <code className="text-[#0e9f8f]">.csv</code>.
                </p>
                <label className="w-full py-3 px-3 rounded-xl bg-[#0e9f8f] hover:bg-[#0c897b] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm">
                  <Upload className="w-4 h-4" />
                  <span>{extracting ? 'Extracting Health Records...' : 'Select export.zip / .xml / .json / .csv'}</span>
                  <input type="file" accept=".zip,.xml,.json,.csv" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            )}

            {modalTab === 'manual' && (
              <form onSubmit={handleSaveManual} className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#16151a] uppercase">
                  <Edit3 className="w-3.5 h-3.5 text-[#ff5a1f]" />
                  <span>Log Watch Readings Manually</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] font-mono uppercase text-[#8a8578] mb-1">Steps</label>
                    <input
                      type="number"
                      placeholder="--"
                      value={manualForm.steps}
                      onChange={(e) => setManualForm({ ...manualForm, steps: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#faf5ee] border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase text-[#8a8578] mb-1">Active Cal</label>
                    <input
                      type="number"
                      placeholder="--"
                      value={manualForm.activeCalories}
                      onChange={(e) => setManualForm({ ...manualForm, activeCalories: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#faf5ee] border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase text-[#8a8578] mb-1">Avg BPM</label>
                    <input
                      type="number"
                      placeholder="--"
                      value={manualForm.avgHeartRate}
                      onChange={(e) => setManualForm({ ...manualForm, avgHeartRate: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#faf5ee] border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase text-[#8a8578] mb-1">Rest BPM</label>
                    <input
                      type="number"
                      placeholder="--"
                      value={manualForm.restingHeartRate}
                      onChange={(e) => setManualForm({ ...manualForm, restingHeartRate: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#faf5ee] border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase text-[#8a8578] mb-1">Exercise m</label>
                    <input
                      type="number"
                      placeholder="--"
                      value={manualForm.exerciseMinutes}
                      onChange={(e) => setManualForm({ ...manualForm, exerciseMinutes: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#faf5ee] border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase text-[#8a8578] mb-1">Sleep hrs</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="--"
                      value={manualForm.sleepHours}
                      onChange={(e) => setManualForm({ ...manualForm, sleepHours: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#faf5ee] border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-black text-xs uppercase tracking-wider"
                >
                  Save Manual Entry
                </button>
              </form>
            )}

            {isRealSynced && (
              <button
                type="button"
                onClick={handleDisconnectWatch}
                className="w-full py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Watch Data &amp; Disconnect
              </button>
            )}
          </div>
        </div>,
        document.body
      ) : null)}
    </motion.div>
  );
}
