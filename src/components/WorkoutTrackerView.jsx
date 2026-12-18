import React, { useState, useEffect, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { 
  Dumbbell, 
  Play, 
  Plus, 
  Trash2, 
  Check, 
  Trophy, 
  Timer, 
  Clock, 
  Calendar, 
  Search, 
  X, 
  Sparkles, 
  ChevronRight,
  ChevronLeft,
  Flame,
  ArrowRight,
  CheckCircle2,
  Layers,
  Eye,
  Calculator,
  Edit2,
  Copy
} from 'lucide-react';
import { EXERCISE_LIBRARY, PRESET_ROUTINES } from '../data/initialData';
import { calculate1RM, kgToLbs, lbsToKg, playBeepSound } from '../utils/helpers';
const ExerciseTutorialModal = lazy(() => import('./ExerciseTutorialModal'));
import ConfirmDialog from './ConfirmDialog';
import SpotifyMonitorCard from './SpotifyMonitorCard';
import { apiLogWorkout } from '../utils/apiClient';
import { launchSunriseConfetti, showSunriseToast } from '../utils/celebrate';

function computePlatesPerSide(targetWeight, barWeight, isMetric) {
  const plates = isMetric ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];
  let perSide = Math.max(0, (targetWeight - barWeight) / 2);
  const loaded = [];
  for (const p of plates) {
    while (perSide + 0.001 >= p) {
      loaded.push(p);
      perSide -= p;
    }
  }
  return { loaded, remainder: Math.round(perSide * 100) / 100 };
}

export default function WorkoutTrackerView({
  activeWorkout,
  setActiveWorkout,
  workoutLogs,
  setWorkoutLogs,
  personalRecords,
  setPersonalRecords,
  unitSystem,
  onStartRestTimer,
  onNavigateTab,
  setUserProfile,
  weeklySplit,
  setWeeklySplit,
  onRecordActivity,
  customRoutines = [],
  setCustomRoutines,
  spotifyState,
  setSpotifyState
}) {
  const isMetric = unitSystem === 'metric';
  const unitLabel = isMetric ? 'kg' : 'lbs';

  const [subTab, setSubTab] = useState(activeWorkout ? 'active' : 'routines'); // 'active', 'routines', 'exercises', 'history', 'prs'
  const [activeViewMode, setActiveViewMode] = useState('focus'); // 'focus' (Screenshot style) or 'list' (Full routine)
  const [focusedExIdx, setFocusedExIdx] = useState(0);
  const [showExerciseDrawer, setShowExerciseDrawer] = useState(false);
  const [exerciseFilterMuscle, setExerciseFilterMuscle] = useState('All');
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [showAddExerciseModal, setShowAddExerciseModal] = useState(false);
  const [newPRNotification, setNewPRNotification] = useState(null);
  const [completedSummary, setCompletedSummary] = useState(null);
  const [noticeBanner, setNoticeBanner] = useState('');
  const [confirmState, setConfirmState] = useState(null);
  const [showPlateModal, setShowPlateModal] = useState(false);
  const [plateTargetWeight, setPlateTargetWeight] = useState(isMetric ? 100 : 225);
  const [plateBarWeight, setPlateBarWeight] = useState(isMetric ? 20 : 45);
  const [showCreateRoutineModal, setShowCreateRoutineModal] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState(null);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [newRoutineCategory, setNewRoutineCategory] = useState('Custom Split');
  const [newRoutineExIds, setNewRoutineExIds] = useState(['bench_press', 'incline_db_press']);
  const [showPRModal, setShowPRModal] = useState(false);

  // Close open workout modals on Escape key
  useEffect(() => {
    if (!showPlateModal && !showCreateRoutineModal && !showPRModal && !showExerciseDrawer && !showAddExerciseModal) {
      return undefined;
    }
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (showPlateModal) setShowPlateModal(false);
      else if (showCreateRoutineModal) {
        setEditingRoutineId(null);
        setShowCreateRoutineModal(false);
      } else if (showPRModal) setShowPRModal(false);
      else if (showExerciseDrawer) setShowExerciseDrawer(false);
      else if (showAddExerciseModal) setShowAddExerciseModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPlateModal, showCreateRoutineModal, showPRModal, showExerciseDrawer, showAddExerciseModal]);
  const [prExId, setPrExId] = useState('bench_press');
  const [prWeightInput, setPrWeightInput] = useState('');
  const [prRepsInput, setPrRepsInput] = useState('1');
  const [selectedTutorialExercise, setSelectedTutorialExercise] = useState(null);
  const [expandedWorkoutId, setExpandedWorkoutId] = useState(null);

  // Switch to active tab automatically if workout begins
  useEffect(() => {
    if (activeWorkout) {
      setSubTab('active');
    }
  }, [activeWorkout]);

  // Active workout elapsed timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    let interval = null;
    if (activeWorkout) {
      interval = setInterval(() => {
        const start = activeWorkout.startTime ? new Date(activeWorkout.startTime).getTime() : Date.now();
        const diff = Math.floor((Date.now() - start) / 1000);
        setElapsedSeconds(Math.max(0, diff));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeWorkout]);

  const formatElapsed = (sec) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    const hrs = Math.floor(mins / 60);
    const m = mins % 60;
    if (hrs > 0) return `${hrs}h ${m < 10 ? '0' : ''}${m}m`;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Start a new workout from routine or blank
  const handleStartWorkout = (routine = null) => {
    const exercises = routine 
      ? routine.exercises.map(item => {
          const exMeta = EXERCISE_LIBRARY.find(e => e.id === item.exerciseId) || { name: 'Exercise', muscle: 'General' };
          const defaultSetsCount = item.targetSets || 3;
          const sets = [];
          for (let i = 1; i <= defaultSetsCount; i++) {
            sets.push({
              setNum: i,
              weightKg: '',
              reps: '',
              rpe: 8,
              type: i === 1 ? 'warmup' : 'normal',
              completed: false
            });
          }
          return {
            exerciseId: item.exerciseId,
            exerciseName: exMeta.name,
            muscle: exMeta.muscle,
            defaultRest: item.defaultRest || 75,
            sets
          };
        })
      : [];

    const newWorkout = {
      id: `workout_${Date.now()}`,
      name: routine ? routine.name : 'Custom Free Workout',
      startTime: new Date().toISOString(),
      exercises
    };

    setActiveWorkout(newWorkout);
    setSubTab('active');
  };

  // Add exercise to active session
  const handleAddExerciseToActive = (exercise) => {
    if (!activeWorkout) return;
    const exists = activeWorkout.exercises.find(e => e.exerciseId === exercise.id);
    if (exists) {
      setNoticeBanner(`${exercise.name} is already in this workout.`);
      setTimeout(() => setNoticeBanner(''), 3500);
      return;
    }

    const newEx = {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      muscle: exercise.muscle,
      defaultRest: 60,
      sets: [
        { setNum: 1, weightKg: '', reps: '', rpe: 8, type: 'normal', completed: false },
        { setNum: 2, weightKg: '', reps: '', rpe: 8, type: 'normal', completed: false },
        { setNum: 3, weightKg: '', reps: '', rpe: 8, type: 'normal', completed: false }
      ]
    };

    setActiveWorkout({
      ...activeWorkout,
      exercises: [...activeWorkout.exercises, newEx]
    });
    setShowAddExerciseModal(false);
  };

  // Add set to an exercise in active session
  const handleAddSet = (exerciseIndex) => {
    const ex = activeWorkout.exercises[exerciseIndex];
    const nextNum = ex.sets.length + 1;
    const lastSet = ex.sets[ex.sets.length - 1];
    
    const newSet = {
      setNum: nextNum,
      weightKg: lastSet ? lastSet.weightKg : '',
      reps: lastSet ? lastSet.reps : '',
      rpe: 8,
      type: 'normal',
      completed: false
    };

    const updated = [...activeWorkout.exercises];
    updated[exerciseIndex].sets.push(newSet);
    setActiveWorkout({ ...activeWorkout, exercises: updated });
  };

  // Remove set
  const handleRemoveSet = (exerciseIndex, setIndex) => {
    const updated = [...activeWorkout.exercises];
    updated[exerciseIndex].sets.splice(setIndex, 1);
    // Renumber remaining sets
    updated[exerciseIndex].sets.forEach((s, idx) => s.setNum = idx + 1);
    setActiveWorkout({ ...activeWorkout, exercises: updated });
  };

  // Remove whole exercise from active workout
  const handleRemoveExercise = (exerciseIndex) => {
    const updated = [...activeWorkout.exercises];
    updated.splice(exerciseIndex, 1);
    setActiveWorkout({ ...activeWorkout, exercises: updated });
  };

  // Update set values
  const handleUpdateSet = (exerciseIndex, setIndex, field, value) => {
    const updated = [...activeWorkout.exercises];
    updated[exerciseIndex].sets[setIndex][field] = value;
    setActiveWorkout({ ...activeWorkout, exercises: updated });
  };

  // Complete a set (trigger rest timer + check PR!)
  const handleToggleSetComplete = (exerciseIndex, setIndex) => {
    const ex = activeWorkout.exercises[exerciseIndex];
    const set = ex.sets[setIndex];
    const isNowCompleted = !set.completed;

    const updated = [...activeWorkout.exercises];
    updated[exerciseIndex].sets[setIndex].completed = isNowCompleted;
    setActiveWorkout({ ...activeWorkout, exercises: updated });

    if (isNowCompleted) {
      // Trigger rest timer
      const restSeconds = ex.defaultRest || 60;
      onStartRestTimer(restSeconds);

      let isNewPR = false;
      // Check PR
      const weightNum = parseFloat(set.weightKg);
      const repsNum = parseInt(set.reps, 10);
      if (weightNum > 0 && repsNum > 0) {
        const weightKg = isMetric ? weightNum : lbsToKg(weightNum);
        const est1RM = calculate1RM(weightKg, repsNum);
        const currentPR = personalRecords[ex.exerciseId];

        if (!currentPR || weightKg > currentPR.weightKg || est1RM > currentPR.estimated1RM) {
          isNewPR = true;
          // New Personal Record!
          const newPR = {
            exerciseName: ex.exerciseName,
            weightKg,
            reps: repsNum,
            estimated1RM: est1RM,
            date: new Date().toISOString().split('T')[0]
          };
          setPersonalRecords({
            ...personalRecords,
            [ex.exerciseId]: newPR
          });

          // Play sound, burst confetti & show banner (avoid firing overlapping toast over banner)
          playBeepSound(1046, 0.3);
          setTimeout(() => playBeepSound(1318, 0.4), 120);
          launchSunriseConfetti(32);
          setNewPRNotification({
            exercise: ex.exerciseName,
            weight: isMetric ? `${weightKg} kg` : `${kgToLbs(weightKg)} lbs`,
            reps: repsNum
          });
          setTimeout(() => setNewPRNotification(null), 5000);

          if (onRecordActivity) {
            onRecordActivity({
              type: 'pr',
              date: newPR.date,
              title: `New PR: ${ex.exerciseName}`,
              description: `${isMetric ? weightKg : kgToLbs(weightKg)} ${unitLabel} × ${repsNum} reps (Est. 1RM ${Math.round(isMetric ? est1RM : kgToLbs(est1RM))} ${unitLabel})`,
              icon: 'Trophy',
              badgeColor: 'amber'
            });
          }
        }
      }

      if (!isNewPR) {
        launchSunriseConfetti(10);
        showSunriseToast('Set banked! Rest clock started ⏱️');
      }
    }
  };

  // Finish and save workout
  const handleFinishWorkout = () => {
    if (!activeWorkout || activeWorkout.exercises.length === 0) {
      setActiveWorkout(null);
      return;
    }

    // Calculate total volume (tonnage)
    let totalVolume = 0;
    activeWorkout.exercises.forEach(ex => {
      ex.sets.forEach(s => {
        if (s.completed && s.weightKg && s.reps) {
          const w = parseFloat(s.weightKg);
          const r = parseFloat(s.reps);
          const wKg = isMetric ? w : lbsToKg(w);
          totalVolume += wKg * r;
        }
      });
    });

    const durationMins = Math.max(1, Math.round(elapsedSeconds / 60));
    const displayVolume = Math.round(isMetric ? totalVolume : kgToLbs(totalVolume));

    const completedSession = {
      id: `wo_${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      routineName: activeWorkout.name,
      durationMinutes: durationMins,
      totalVolumeKg: Math.round(totalVolume),
      exercises: activeWorkout.exercises
    };

    setWorkoutLogs([completedSession, ...workoutLogs]);
    setActiveWorkout(null);
    setSubTab('history');

    // Sync streak & mark today's split day completed
    if (setUserProfile) {
      setUserProfile(prev => ({
        ...prev,
        streak: (prev?.streak || 0) + 1
      }));
    }
    if (setWeeklySplit && Array.isArray(weeklySplit)) {
      const todayKey = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
      setWeeklySplit(prev =>
        prev.map(s => (s.day === todayKey ? { ...s, status: 'completed', isToday: true } : s))
      );
    }

    if (onRecordActivity) {
      onRecordActivity({
        type: 'workout',
        date: completedSession.date,
        title: `Completed ${activeWorkout.name}`,
        description: `${durationMins} mins • ${displayVolume} ${unitLabel} total volume`,
        icon: 'Dumbbell',
        badgeColor: 'lime'
      });
    }

    apiLogWorkout(completedSession).catch(() => {});
    launchSunriseConfetti(34);
    showSunriseToast(`🔥 ${activeWorkout.name} complete — ${displayVolume.toLocaleString()} ${unitLabel} volume!`);

    setCompletedSummary({
      name: activeWorkout.name,
      durationMins,
      volume: displayVolume,
      unitLabel
    });
    setTimeout(() => setCompletedSummary(null), 7000);
  };

  // Discard workout
  const handleCancelWorkout = () => {
    setConfirmState({
      title: 'Discard Active Workout?',
      message: 'All uncompleted sets in this live workout will be lost.',
      confirmText: 'Discard',
      onConfirm: () => {
        setActiveWorkout(null);
        setSubTab('routines');
        setConfirmState(null);
      }
    });
  };

  // Delete completed workout from history
  const handleDeleteWorkout = (id) => {
    setConfirmState({
      title: 'Delete Workout Log?',
      message: 'Remove this completed session from your workout history?',
      confirmText: 'Delete',
      onConfirm: () => {
        setWorkoutLogs(workoutLogs.filter(w => w.id !== id));
        setConfirmState(null);
      }
    });
  };

  const openCreateRoutineModal = () => {
    setEditingRoutineId(null);
    setNewRoutineName('');
    setNewRoutineCategory('Custom Split');
    setNewRoutineExIds(['bench_press', 'incline_db_press']);
    setShowCreateRoutineModal(true);
  };

  const openEditRoutineModal = (routine, asClone = false) => {
    setEditingRoutineId(asClone ? null : routine.id);
    setNewRoutineName(asClone ? `${routine.name} (Custom)` : routine.name);
    setNewRoutineCategory(routine.category || 'Custom Split');
    setNewRoutineExIds(
      Array.isArray(routine.exercises) && routine.exercises.length > 0
        ? routine.exercises.map(item => item.exerciseId)
        : ['bench_press']
    );
    setShowCreateRoutineModal(true);
  };

  const handleSaveCustomRoutine = (e) => {
    e.preventDefault();
    if (!newRoutineName.trim() || newRoutineExIds.length === 0 || !setCustomRoutines) return;
    if (editingRoutineId) {
      const updatedList = (customRoutines || []).map(r =>
        r.id === editingRoutineId
          ? {
              ...r,
              name: newRoutineName.trim(),
              category: newRoutineCategory.trim() || 'Custom',
              description: `Custom ${newRoutineExIds.length}-exercise routine updated in TRIBE`,
              exercises: newRoutineExIds.map(id => {
                const existing = r.exercises?.find(x => x.exerciseId === id);
                return existing || { exerciseId: id, targetSets: 3, targetReps: '8-12' };
              })
            }
          : r
      );
      setCustomRoutines(updatedList);
      if (onRecordActivity) {
        onRecordActivity({
          type: 'workout',
          title: `Updated Routine: ${newRoutineName.trim()}`,
          description: `${newRoutineExIds.length} exercises`,
          icon: 'Dumbbell',
          badgeColor: 'lime'
        });
      }
    } else {
      const routineObj = {
        id: `custom_${Date.now()}`,
        name: newRoutineName.trim(),
        category: newRoutineCategory.trim() || 'Custom',
        description: `Custom ${newRoutineExIds.length}-exercise routine created in TRIBE`,
        isCustom: true,
        exercises: newRoutineExIds.map(id => ({ exerciseId: id, targetSets: 3, targetReps: '8-12' }))
      };
      setCustomRoutines([routineObj, ...(customRoutines || [])]);
      if (onRecordActivity) {
        onRecordActivity({
          type: 'workout',
          title: `Created Routine: ${routineObj.name}`,
          description: `${routineObj.exercises.length} exercises (${routineObj.category})`,
          icon: 'Dumbbell',
          badgeColor: 'lime'
        });
      }
    }
    setEditingRoutineId(null);
    setNewRoutineName('');
    setShowCreateRoutineModal(false);
  };

  const openPRModal = (exId = null) => {
    const targetId = exId || EXERCISE_LIBRARY[0]?.id || 'bench_press';
    const existing = personalRecords?.[targetId];
    setPrExId(targetId);
    if (existing) {
      const displayW = isMetric ? existing.weightKg : kgToLbs(existing.weightKg);
      setPrWeightInput(String(displayW ?? ''));
      setPrRepsInput(String(existing.reps ?? '1'));
    } else {
      setPrWeightInput(isMetric ? '60' : '135');
      setPrRepsInput('5');
    }
    setShowPRModal(true);
  };

  const handleSavePR = (e) => {
    e.preventDefault();
    const wNum = parseFloat(prWeightInput);
    const repsNum = Math.max(1, parseInt(prRepsInput, 10) || 1);
    if (!prExId || isNaN(wNum) || wNum <= 0) return;
    const weightKg = isMetric ? wNum : lbsToKg(wNum);
    const est1RM = calculate1RM(weightKg, repsNum);
    const exMeta = EXERCISE_LIBRARY.find(ex => ex.id === prExId);
    const exerciseName = exMeta?.name || personalRecords?.[prExId]?.exerciseName || prExId;
    const dateStr = new Date().toISOString().split('T')[0];

    setPersonalRecords({
      ...(personalRecords || {}),
      [prExId]: {
        exerciseName,
        weightKg,
        reps: repsNum,
        estimated1RM: est1RM,
        date: dateStr
      }
    });

    if (onRecordActivity) {
      onRecordActivity({
        type: 'pr',
        date: dateStr,
        title: `PR Logged: ${exerciseName}`,
        description: `${wNum} ${unitLabel} × ${repsNum} reps (Est. 1RM ${Math.round(isMetric ? est1RM : kgToLbs(est1RM))} ${unitLabel})`,
        icon: 'Trophy',
        badgeColor: 'amber'
      });
    }
    setShowPRModal(false);
  };

  const handleDeletePR = (exId) => {
    const rec = personalRecords?.[exId];
    setConfirmState({
      title: 'Remove Personal Record?',
      message: `Remove your recorded PR for ${rec?.exerciseName || exId}? You can re-log it anytime.`,
      confirmText: 'Remove PR',
      onConfirm: () => {
        const next = { ...(personalRecords || {}) };
        delete next[exId];
        setPersonalRecords(next);
        setConfirmState(null);
      }
    });
  };

  // Filter exercises
  const filteredExercises = EXERCISE_LIBRARY.filter(ex => {
    const matchesMuscle = exerciseFilterMuscle === 'All' || ex.muscle === exerciseFilterMuscle;
    const matchesSearch = ex.name.toLowerCase().includes(exerciseSearch.toLowerCase()) || 
                          ex.muscle.toLowerCase().includes(exerciseSearch.toLowerCase());
    return matchesMuscle && matchesSearch;
  });

  return (
    <div className="space-y-6 pb-12">
      
      {/* Top Banner and Sub-tab selector (shown only when NOT in active live workout) */}
      {(!activeWorkout || subTab !== 'active') && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#16151a] tracking-tight flex items-center gap-2.5 uppercase font-['Bebas_Neue',sans-serif]">
              <Dumbbell className="w-7 h-7 text-[#ff5a1f]" />
              Workouts & Routines
            </h1>
            <p className="text-xs text-[#8a8578] mt-0.5">
              Select a routine, browse exercise tutorials, or track personal records.
            </p>
          </div>

          {/* Sub-tab pills */}
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#efe8dc] overflow-x-auto">
            {activeWorkout && (
              <button
                onClick={() => setSubTab('active')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  subTab === 'active'
                    ? 'bg-[#ff5a1f] text-white shadow-md'
                    : 'text-[#ff5a1f] hover:text-[#16151a]'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current animate-pulse" /> Live Session
              </button>
            )}
            <button
              onClick={() => setSubTab('routines')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'routines' ? 'bg-[#ff5a1f] text-white shadow-md' : 'text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              Routines
            </button>
            <button
              onClick={() => setSubTab('exercises')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'exercises' ? 'bg-[#ff5a1f] text-white shadow-md' : 'text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              Exercises ({EXERCISE_LIBRARY.length})
            </button>
            <button
              onClick={() => setSubTab('history')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'history' ? 'bg-[#ff5a1f] text-white shadow-md' : 'text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              History ({workoutLogs.length})
            </button>
            <button
              onClick={() => setSubTab('prs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                subTab === 'prs' ? 'bg-[#ff5a1f] text-white shadow-md' : 'text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              <Trophy className="w-3 h-3 text-amber-600" /> PRs
            </button>
          </div>
        </div>
      )}

      {/* Workout Complete Celebration Banner */}
      {completedSummary && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#ff5a1f]/20 via-[#ff5a1f]/10 to-transparent border border-[#ff5a1f]/40 text-white flex items-center justify-between gap-3 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ff5a1f] text-white flex items-center justify-center font-black shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-[#ff5a1f]">WORKOUT COMPLETE!</div>
              <div className="text-xs text-[#16151a]">
                {completedSummary.name} • <span className="font-mono font-bold">{completedSummary.durationMins} mins</span> • <span className="font-mono font-bold">{completedSummary.volume} {completedSummary.unitLabel}</span> lifted
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCompletedSummary(null)}
            className="p-1.5 rounded-lg text-[#8a8578] hover:text-[#16151a] hover:bg-[#faf5ee] transition-colors"
            aria-label="Dismiss workout summary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {noticeBanner && (
        <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-800 text-xs font-bold flex items-center justify-between gap-2">
          <span>{noticeBanner}</span>
          <button type="button" onClick={() => setNoticeBanner('')} aria-label="Dismiss notice" className="text-amber-700 hover:text-[#16151a]">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PR Celebration Banner */}
      {newPRNotification && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border border-amber-500/40 text-amber-700 flex items-center justify-between shadow-xl animate-bounce-short">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-[#16151a] flex items-center justify-center font-black shadow-sm shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-[#16151a]">NEW PERSONAL RECORD!</div>
              <div className="text-xs text-[#4a463d]">
                Crushed {newPRNotification.exercise}: <span className="font-bold font-mono text-[#ff5a1f]">{newPRNotification.weight} × {newPRNotification.reps} reps</span>
              </div>
            </div>
          </div>
          <Sparkles className="w-5 h-5 text-amber-600 animate-spin-slow shrink-0" />
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB: ACTIVE WORKOUT MODE */}
      {/* ========================================================================= */}
      {subTab === 'active' && activeWorkout && (
        <div className="space-y-4">
          {activeWorkout.exercises.length === 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveWorkout(null);
                    setSubTab('routines');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-bold text-[#ff5a1f] hover:border-[#ff5a1f]/50 transition-colors whitespace-nowrap"
                >
                  ← Back to Routines
                </button>
                <button
                  type="button"
                  onClick={handleCancelWorkout}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-bold text-[#8a8578] hover:text-rose-500 transition-colors whitespace-nowrap"
                >
                  Cancel Session
                </button>
              </div>
              <div className="p-8 sm:p-10 text-center rounded-3xl bg-white border border-[#efe8dc] shadow-sm">
                <Dumbbell className="w-12 h-12 text-[#8a8578] mx-auto mb-3" />
                <h3 className="text-lg font-bold text-[#16151a]">No exercises in this workout yet</h3>
                <p className="text-[#8a8578] text-sm mt-1 mb-5">Tap &ldquo;Choose Exercise&rdquo; to add your lifts and sets.</p>
                <button
                  type="button"
                  onClick={() => setShowAddExerciseModal(true)}
                  className="px-5 py-2.5 bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-[#ff5a1f]/25"
                >
                  Choose Exercise
                </button>
              </div>
            </div>
          ) : activeViewMode === 'focus' ? (
            (() => {
              const exercisesCount = activeWorkout.exercises.length;
              const safeIdx = Math.min(focusedExIdx, Math.max(0, exercisesCount - 1));
              const curEx = activeWorkout.exercises[safeIdx] || activeWorkout.exercises[0];
              const curExMeta = EXERCISE_LIBRARY.find(e => e.id === curEx?.exerciseId);
              const bgImage = curEx?.imageUrl || curExMeta?.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=1000&auto=format&fit=crop&q=80';
              const routineDisplay = activeWorkout.name || 'PUSH';
              const counterDisplay = `${String(safeIdx + 1).padStart(2, '0')} / ${String(exercisesCount).padStart(2, '0')}`;

              return (
                <div className="space-y-4 animate-fade-in">
                  {/* TOP HEADER: PUSH + Back pill (left) & 01 / 07 (right) */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigateTab ? onNavigateTab('home') : handleCancelWorkout()}
                      className="flex items-center gap-2 group text-left min-w-0 flex-1"
                      title="Back to Home"
                    >
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#efe8dc] text-[10px] font-mono font-bold text-[#ff5a1f] group-hover:border-[#ff5a1f]/60 whitespace-nowrap shrink-0">
                        ← HOME
                      </span>
                      <h1 className="font-condensed text-2xl sm:text-3xl font-black text-[#16151a] uppercase tracking-wider group-hover:text-[#ff5a1f] transition-colors truncate min-w-0">
                        {routineDisplay}
                      </h1>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowPlateModal(true)}
                        className="p-2 rounded-lg bg-white border border-[#efe8dc] text-[#4a463d] hover:text-[#ff5a1f] transition-colors"
                        title="Barbell Plate Calculator"
                        aria-label="Barbell Plate Calculator"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowExerciseDrawer(true)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#efe8dc] text-xs font-mono font-bold text-[#4a463d] tracking-wider hover:text-[#16151a] hover:border-[#ff5a1f]/50 transition-colors whitespace-nowrap shrink-0"
                        title="Click to switch exercise"
                      >
                        {counterDisplay}
                      </button>
                    </div>
                  </div>

                  {/* Mini Live Spotify Monitor during Active Set */}
                  {(spotifyState?.connected || spotifyState?.currentTrack) && (
                    <SpotifyMonitorCard
                      spotifyState={spotifyState}
                      setSpotifyState={setSpotifyState}
                      onRecordActivity={onRecordActivity}
                      compact
                    />
                  )}

                  {/* HERO EXERCISE CARD: Photo Backdrop + Bold Condensed Title */}
                  <div className="relative overflow-hidden rounded-[22px] bg-white border border-[#efe8dc] min-h-[210px] flex flex-col justify-end p-5 shadow-[0_6px_24px_rgba(22,21,26,0.07)]">
                    {/* Bright Sunrise gym photo backdrop */}
                    <div 
                      className="absolute inset-0 bg-cover bg-center opacity-25 pointer-events-none transition-all duration-500"
                      style={{ backgroundImage: `url('${bgImage}')` }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-white via-white/85 to-white/20 pointer-events-none" />
                    <div className="absolute inset-0 bg-gradient-to-r from-white/80 via-transparent to-transparent pointer-events-none" />

                    {/* Title & Subtitle */}
                    <div className="relative z-10 pt-8">
                      <h2 className="font-black text-3xl sm:text-4xl text-[#16151a] uppercase tracking-tight leading-[0.95] break-words">
                        {curEx.displayName || curEx.exerciseName}
                      </h2>
                      <p className="font-mono text-xs font-bold text-[#ff5a1f] uppercase tracking-widest mt-2">
                        {curEx.categorySubtitle || curEx.muscle || 'CHEST · COMPOUND'}
                      </p>
                    </div>
                  </div>

                  {/* SETS TABLE */}
                  <div className="bg-white border border-[#efe8dc] rounded-2xl p-4 shadow-xl space-y-3">
                    {/* Header */}
                    <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-[#8a8578] uppercase tracking-widest px-2 pb-1 border-b border-[#efe8dc]/60">
                      <div className="col-span-2 text-center font-condensed">SET</div>
                      <div className="col-span-4 text-center font-condensed">KG</div>
                      <div className="col-span-4 text-center font-condensed">REPS</div>
                      <div className="col-span-2 text-center"></div>
                    </div>

                    {/* Set Rows */}
                    <div className="space-y-1">
                      {curEx.sets.map((set, setIdx) => {
                        const isCompleted = set.completed;
                        return (
                          <div
                            key={setIdx}
                            className={`grid grid-cols-12 gap-2 items-center py-2 px-2 rounded-xl border-b border-[#efe8dc]/50 last:border-b-0 transition-colors ${
                              isCompleted ? 'bg-[#e9f9f6]/80' : ''
                            }`}
                          >
                            {/* Set Number */}
                            <div className="col-span-2 text-center font-mono font-bold text-[#8a8578] text-sm">
                              {String(set.setNum || setIdx + 1).padStart(2, '0')}
                            </div>

                            {/* KG Input */}
                            <div className="col-span-4">
                              <input
                                type="number"
                                step="0.5"
                                value={set.weightKg}
                                onChange={(e) => handleUpdateSet(safeIdx, setIdx, 'weightKg', e.target.value)}
                                placeholder="0"
                                className="w-full text-center font-mono font-bold text-[#16151a] text-base py-1.5 rounded-lg bg-white/80 border border-[#efe8dc] focus:border-[#ff5a1f]/50 focus:outline-none transition-colors"
                              />
                            </div>

                            {/* Reps Input */}
                            <div className="col-span-4">
                              <input
                                type="number"
                                value={set.reps}
                                onChange={(e) => handleUpdateSet(safeIdx, setIdx, 'reps', e.target.value)}
                                placeholder="0"
                                className="w-full text-center font-mono font-bold text-[#16151a] text-base py-1.5 rounded-lg bg-white/80 border border-[#efe8dc] focus:border-[#ff5a1f]/50 focus:outline-none transition-colors"
                              />
                            </div>

                            {/* Checkmark Button */}
                            <div className="col-span-2 flex items-center justify-center">
                              <button
                                onClick={() => handleToggleSetComplete(safeIdx, setIdx)}
                                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-90 ${
                                  isCompleted
                                    ? 'bg-[#0e9f8f] text-white shadow-[0_3px_0_#0a7a6d] animate-check-pop'
                                    : 'bg-[#faf5ee] border border-[#e8e0d2] text-[#8a8578] hover:border-[#0e9f8f]/50 hover:text-[#0e9f8f]'
                                }`}
                                title={isCompleted ? 'Mark incomplete' : 'Complete set'}
                              >
                                <Check className={`w-4 h-4 ${isCompleted ? 'stroke-[3]' : 'stroke-[2.5]'}`} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* + ADD SET button */}
                    <button
                      onClick={() => handleAddSet(safeIdx)}
                      className="w-full py-3 rounded-xl bg-white hover:bg-[#faf5ee] active:scale-[0.99] border border-[#efe8dc] text-[#4a463d] hover:text-[#16151a] font-condensed font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4 text-[#ff5a1f]" />
                      <span>ADD SET</span>
                    </button>
                  </div>

                  {/* PREVIOUS PERFORMANCE CHIPS */}
                  {(() => {
                    const lastLoggedMatch = (workoutLogs || [])
                      .flatMap((l) => l.exercises || [])
                      .find((e) => e.exerciseId === curEx.exerciseId || e.exerciseName === curEx.exerciseName);
                    const realPrevChips =
                      lastLoggedMatch?.sets?.length > 0
                        ? lastLoggedMatch.sets.map((s) => `${isMetric ? s.weightKg : kgToLbs(s.weightKg)} × ${s.reps}`)
                        : Array.isArray(curEx.previousSets) && curEx.previousSets.length > 0
                        ? curEx.previousSets
                        : [];
                    return (
                      <div className="space-y-2">
                        <div className="text-[10px] font-mono font-bold text-[#8a8578] uppercase tracking-widest">
                          PREVIOUS
                        </div>
                        {realPrevChips.length > 0 ? (
                          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                            {realPrevChips.map((chip, idx) => (
                              <div
                                key={idx}
                                className="px-3.5 py-1.5 rounded-lg bg-white border border-[#efe8dc] text-[#4a463d] font-mono text-xs font-bold shrink-0"
                              >
                                {chip}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="px-3.5 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#8a8578] font-mono text-[11px]">
                            No prior session logged yet — complete your sets above to set a baseline.
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* BOTTOM ACTION BUTTON: NEXT -> */}
                  <div className="pt-2 pb-6">
                    <button
                      onClick={() => {
                        if (safeIdx < exercisesCount - 1) {
                          setFocusedExIdx(safeIdx + 1);
                        } else {
                          handleFinishWorkout();
                        }
                      }}
                      className="w-full py-4 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] active:scale-[0.98] text-white font-condensed font-black text-base tracking-wider uppercase transition-all shadow-xl shadow-[#ff5a1f]/25 flex items-center justify-center gap-2 group"
                    >
                      <span>
                        {safeIdx < exercisesCount - 1 ? 'NEXT' : 'FINISH WORKOUT'}
                      </span>
                      {safeIdx < exercisesCount - 1 ? (
                        <ArrowRight className="w-5 h-5 stroke-[3] group-hover:translate-x-1 transition-transform" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            /* LIST VIEW: ALL EXERCISES SCROLLABLE */
            <div className="space-y-6 animate-fade-in">
              <div className="p-5 rounded-2xl bg-white border border-[#efe8dc] shadow-xl flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff5a1f] animate-ping"></span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#ff5a1f]">Live Session</span>
                  </div>
                  <h2 className="text-2xl font-black uppercase text-[#16151a] font-['Bebas_Neue',sans-serif]">{activeWorkout.name}</h2>
                  <div className="text-xs text-[#8a8578] font-mono">
                    {formatElapsed(elapsedSeconds)} • {activeWorkout.exercises.length} Exercises
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveViewMode('focus')}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-bold text-[#16151a] hover:border-[#ff5a1f]"
                  >
                    Focus Mode
                  </button>
                  <button
                    onClick={handleFinishWorkout}
                    className="px-4 py-1.5 rounded-xl bg-[#ff5a1f] text-white font-black text-xs uppercase"
                  >
                    Finish
                  </button>
                </div>
              </div>

              {activeWorkout.exercises.map((ex, exIndex) => {
                const exMeta = EXERCISE_LIBRARY.find(e => e.id === ex.exerciseId);
                const thumbUrl = ex.imageUrl || exMeta?.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80';
                return (
                  <div key={ex.exerciseId || exIndex} className="rounded-2xl bg-white border border-[#efe8dc] overflow-hidden shadow-xl">
                    <div className="p-3.5 bg-white border-b border-[#efe8dc] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div 
                          onClick={() => setSelectedTutorialExercise(exMeta || ex)}
                          className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#faf5ee] border border-[#e8e0d2] shrink-0 cursor-pointer group"
                        >
                          <img src={thumbUrl} alt={ex.exerciseName} loading="lazy" decoding="async" className="w-full h-full object-cover opacity-85" />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <Play className="w-3.5 h-3.5 text-[#ff5a1f] fill-current" />
                          </div>
                        </div>
                        <div>
                          <h3 className="font-extrabold text-[#16151a] text-sm">{ex.displayName || ex.exerciseName}</h3>
                          <span className="text-[10px] text-[#8a8578] uppercase tracking-wider">{ex.categorySubtitle || ex.muscle}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setFocusedExIdx(exIndex);
                            setActiveViewMode('focus');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#faf5ee] text-[#ff5a1f] text-xs font-bold border border-[#efe8dc]"
                        >
                          Focus
                        </button>
                        <button
                          onClick={() => handleRemoveExercise(exIndex)}
                          className="p-1.5 rounded-lg bg-[#faf5ee] text-[#8a8578] hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      {ex.sets.map((set, setIdx) => (
                        <div
                          key={setIdx}
                          className={`grid grid-cols-12 gap-2 items-center p-2 rounded-xl border transition-colors ${
                            set.completed ? 'bg-[#e9f9f6]/80 border-[#0e9f8f]/35' : 'bg-white border-[#efe8dc]'
                          }`}
                        >
                          <div className="col-span-2 text-center font-mono font-bold text-[#8a8578] text-sm">
                            {String(set.setNum || setIdx + 1).padStart(2, '0')}
                          </div>
                          <div className="col-span-4">
                            <input
                              type="number"
                              step="0.5"
                              value={set.weightKg}
                              onChange={(e) => handleUpdateSet(exIndex, setIdx, 'weightKg', e.target.value)}
                              placeholder="0"
                              className="w-full text-center font-mono font-bold text-[#16151a] text-sm py-1.5 rounded-lg bg-[#faf5ee] border border-[#e8e0d2] focus:border-[#ff5a1f] focus:outline-none"
                            />
                          </div>
                          <div className="col-span-4">
                            <input
                              type="number"
                              value={set.reps}
                              onChange={(e) => handleUpdateSet(exIndex, setIdx, 'reps', e.target.value)}
                              placeholder="0"
                              className="w-full text-center font-mono font-bold text-[#16151a] text-sm py-1.5 rounded-lg bg-[#faf5ee] border border-[#e8e0d2] focus:border-[#ff5a1f] focus:outline-none"
                            />
                          </div>
                          <div className="col-span-2 flex items-center justify-center">
                            <button
                              onClick={() => handleToggleSetComplete(exIndex, setIdx)}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all active:scale-90 ${
                                set.completed
                                  ? 'bg-[#0e9f8f] text-white shadow-[0_3px_0_#0a7a6d] animate-check-pop'
                                  : 'bg-[#faf5ee] text-[#8a8578] border border-[#e8e0d2] hover:border-[#0e9f8f]/50 hover:text-[#0e9f8f]'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <button
                        onClick={() => handleAddSet(exIndex)}
                        className="w-full py-2 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-xs font-bold text-[#4a463d] mt-2"
                      >
                        + Add Set
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB: ROUTINES / TEMPLATES */}
      {/* ========================================================================= */}
      {subTab === 'routines' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#16151a]">Workout Routines &amp; Tools</h2>
              <p className="text-xs text-[#8a8578]">Launch a routine, create custom splits, or compute barbell plates.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPlateModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#faf5ee] text-[#16151a] border border-[#efe8dc] text-xs font-bold"
              >
                <Calculator className="w-3.5 h-3.5 text-[#ff5a1f]" /> Plate Calc
              </button>
              {setCustomRoutines && (
                <button
                  type="button"
                  onClick={openCreateRoutineModal}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white text-xs font-black uppercase"
                >
                  <Plus className="w-3.5 h-3.5" /> Custom Routine
                </button>
              )}
              <button
                onClick={() => handleStartWorkout(null)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#faf5ee] hover:bg-[#efe8dc] text-[#16151a] border border-[#e8e0d2] text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Empty Session
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...(customRoutines || []), ...PRESET_ROUTINES].map(routine => (
              <div 
                key={routine.id}
                className="p-5 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-[#e8e0d2] transition-all flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${
                      routine.isCustom
                        ? 'bg-[#ff5a1f]/15 border-[#ff5a1f]/30 text-[#ff5a1f]'
                        : 'bg-emerald-500/10 border-emerald-500/20 text-[#0e9f8f]'
                    }`}>
                      {routine.category}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#8a8578] font-mono font-semibold">
                        {routine.exercises.length} Exercises
                      </span>
                      {routine.isCustom && setCustomRoutines ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditRoutineModal(routine, false)}
                            className="text-[#8a8578] hover:text-[#ff5a1f] transition-colors"
                            title="Edit custom routine"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCustomRoutines(customRoutines.filter(r => r.id !== routine.id))}
                            className="text-[#8a8578] hover:text-rose-400 transition-colors"
                            title="Delete custom routine"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : setCustomRoutines ? (
                        <button
                          type="button"
                          onClick={() => openEditRoutineModal(routine, true)}
                          className="text-[#8a8578] hover:text-[#ff5a1f] transition-colors"
                          title="Clone & customize preset routine"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <h3 className="text-lg font-black text-[#16151a]">{routine.name}</h3>
                  <p className="text-xs text-[#8a8578] mt-1 mb-4">{routine.description}</p>

                  <div className="space-y-1.5 border-t border-[#e8e0d2] pt-3">
                    {routine.exercises.map(item => {
                      const exMeta = EXERCISE_LIBRARY.find(e => e.id === item.exerciseId);
                      return (
                        <div 
                          key={item.exerciseId} 
                          onClick={() => exMeta && setSelectedTutorialExercise(exMeta)}
                          className="flex items-center justify-between text-xs text-[#4a463d] hover:text-[#16151a] p-1 rounded-lg hover:bg-[#faf5ee] transition-colors cursor-pointer group"
                          title="Click to view photo & video tutorial"
                        >
                          <span className="font-medium text-[#16151a] flex items-center gap-1.5">
                            <Play className="w-3 h-3 text-purple-600 group-hover:scale-110 transition-transform" />
                            {exMeta?.name || item.exerciseId}
                          </span>
                          <span className="text-[#8a8578] font-mono text-[11px] group-hover:text-purple-700">
                            {item.targetSets} sets × {item.targetReps}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => handleStartWorkout(routine)}
                  className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-extrabold text-xs sm:text-sm shadow-md transition-all hover:scale-[1.01]"
                >
                  <Play className="w-4 h-4 fill-current" /> Start This Routine
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB: EXERCISE LIBRARY */}
      {/* ========================================================================= */}
      {subTab === 'exercises' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2]">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#8a8578] absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search exercise..."
                value={exerciseSearch}
                onChange={(e) => setExerciseSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#faf5ee] border border-[#e8e0d2] text-[#16151a] text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* Muscle Group Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pb-1 sm:pb-0">
              {['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio'].map(m => (
                <button
                  key={m}
                  onClick={() => setExerciseFilterMuscle(m)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    exerciseFilterMuscle === m
                      ? 'bg-[#0e9f8f] text-white shadow-sm'
                      : 'bg-[#faf5ee] text-[#8a8578] hover:text-[#16151a]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Exercise Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredExercises.map(ex => {
              const pr = personalRecords[ex.id];
              return (
                <div 
                  key={ex.id}
                  className="rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-purple-500/50 transition-all flex flex-col justify-between overflow-hidden shadow-lg group"
                >
                  {/* Thumbnail with Play Overlay */}
                  <div 
                    onClick={() => setSelectedTutorialExercise(ex)}
                    className="relative aspect-video w-full bg-[#faf5ee] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={ex.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80'}
                      alt={ex.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-80"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#16151a]/70 via-transparent to-black/20"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-[#ff5a1f] text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      </div>
                    </div>
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 backdrop-blur-md text-[10px] font-bold text-white">
                      {ex.equipment}
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-600 text-[10px] font-bold uppercase">
                          {ex.muscle}
                        </span>
                        {pr && (
                          <span className="text-[10px] font-mono font-bold text-amber-600 flex items-center gap-1">
                            <Trophy className="w-3 h-3" /> PR {isMetric ? pr.weightKg : kgToLbs(pr.weightKg)}{unitLabel}
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-[#16151a] text-sm mt-1">{ex.name}</h3>
                      <p className="text-[11px] text-[#8a8578] mt-0.5 line-clamp-1">
                        Secondary: {ex.secondary?.join(', ') || 'None'}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center gap-2 pt-2 border-t border-[#e8e0d2]">
                      <button
                        onClick={() => setSelectedTutorialExercise(ex)}
                        className="flex-1 py-1.5 rounded-lg bg-[#faf5ee] hover:bg-[#efe8dc] text-[#4a463d] text-xs font-bold transition-colors flex items-center justify-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current text-purple-600" /> Watch Video
                      </button>
                      {activeWorkout && (
                        <button
                          onClick={() => handleAddExerciseToActive(ex)}
                          className="p-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white transition-colors"
                          title="Add to Workout"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB: WORKOUT HISTORY LOGBOOK */}
      {/* ========================================================================= */}
      {subTab === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#16151a]">Completed Workout Logbook</h2>
            <span className="text-xs text-[#8a8578] font-semibold">{workoutLogs.length} Total Sessions</span>
          </div>

          <div className="space-y-3">
            {workoutLogs.map((log) => {
              const displayVolume = isMetric ? log.totalVolumeKg : Math.round(kgToLbs(log.totalVolumeKg));
              return (
                <div key={log.id} className="p-4 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] shadow-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#e8e0d2] gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[#0e9f8f]">{log.date}</span>
                        <button
                          onClick={() => handleDeleteWorkout(log.id)}
                          className="p-1 rounded text-[#8a8578] hover:text-rose-400 transition-colors"
                          title="Delete workout log"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <h3 className="text-base font-black text-[#16151a]">{log.routineName}</h3>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-bold text-[#4a463d]">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#8a8578]" /> {log.durationMinutes} min
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-[#0e9f8f] font-mono">
                        <Flame className="w-3.5 h-3.5" /> {displayVolume.toLocaleString()} {unitLabel} Volume
                      </span>
                    </div>
                  </div>

                  {/* Exercises summary pills & Expand button */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {log.exercises.map((ex, i) => {
                        const setCount = ex.sets.filter(s => s.completed).length || ex.sets.length;
                        return (
                          <span key={i} className="px-2.5 py-1 rounded-lg bg-[#faf5ee] text-xs font-semibold text-[#4a463d]">
                            {ex.exerciseName} ({setCount} {setCount === 1 ? 'set' : 'sets'})
                          </span>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setExpandedWorkoutId(expandedWorkoutId === log.id ? null : log.id)}
                      className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1 transition-colors"
                    >
                      {expandedWorkoutId === log.id ? 'Hide Details' : 'View Sets & Weights'}
                    </button>
                  </div>

                  {/* Detailed Expandable Sets Breakdown */}
                  {expandedWorkoutId === log.id && (
                    <div className="mt-4 pt-3 border-t border-[#e8e0d2] space-y-3 animate-fade-in">
                      {log.exercises.map((ex, i) => (
                        <div key={i} className="p-3 rounded-xl bg-[#faf5ee] border border-[#e8e0d2]">
                          <h4 className="font-extrabold text-xs text-[#16151a] mb-2">{ex.exerciseName}</h4>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            {ex.sets.map((s, sIdx) => (
                              <div key={sIdx} className="p-2 rounded-lg bg-[#faf5ee] border border-[#e8e0d2] flex items-center justify-between font-mono">
                                <span className="text-[#8a8578] text-[11px]">Set {s.setNum || sIdx + 1}</span>
                                <span className="text-[#0e9f8f] font-bold">
                                  {isMetric ? s.weightKg : kgToLbs(s.weightKg)}{unitLabel} × {s.reps}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB: PERSONAL RECORDS (PRs) */}
      {/* ========================================================================= */}
      {subTab === 'prs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#16151a] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" /> Personal Records Hall of Fame
              </h2>
              <p className="text-xs text-[#8a8578] mt-0.5">
                Your highest recorded lifts and estimated 1-Rep Max (1RM) based on the Brzycki scientific power formula.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openPRModal()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white text-xs font-black uppercase shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Log PR
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(personalRecords).map(([exId, record]) => {
              const displayWeight = isMetric ? record.weightKg : kgToLbs(record.weightKg);
              const display1RM = isMetric ? record.estimated1RM : kgToLbs(record.estimated1RM);

              return (
                <div key={exId} className="p-4 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] shadow-lg relative overflow-hidden">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-semibold text-[#8a8578]">{record.date}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openPRModal(exId)}
                        className="text-[#8a8578] hover:text-[#ff5a1f] transition-colors"
                        title="Edit PR"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePR(exId)}
                        className="text-[#8a8578] hover:text-rose-400 transition-colors"
                        title="Remove PR"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <Trophy className="w-4 h-4 text-amber-600" />
                    </div>
                  </div>
                  <h3 className="font-extrabold text-[#16151a] text-base">{record.exerciseName}</h3>
                  
                  <div className="mt-3 pt-3 border-t border-[#e8e0d2] flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-[#8a8578]">Best Set</div>
                      <div className="text-lg font-black text-amber-600 font-mono">
                        {displayWeight} {unitLabel} × {record.reps}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase font-bold text-[#8a8578]">Est. 1RM</div>
                      <div className="text-lg font-black text-[#0e9f8f] font-mono">
                        {display1RM} {unitLabel}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Exercise Drawer Modal (Jump to any exercise in active routine) */}
      {showExerciseDrawer && activeWorkout && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowExerciseDrawer(false)}
          className="fixed inset-0 z-[90] bg-[#16151a]/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#efe8dc] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[85vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efe8dc]">
              <div>
                <h3 className="text-base font-black uppercase text-[#16151a] font-['Bebas_Neue',sans-serif] tracking-wider">
                  {activeWorkout.name} Exercises ({activeWorkout.exercises.length})
                </h3>
                <p className="text-[11px] text-[#8a8578]">Tap any exercise to jump directly into it</p>
              </div>
              <button
                type="button"
                aria-label="Close exercise drawer"
                onClick={() => setShowExerciseDrawer(false)}
                className="p-1.5 rounded-full bg-[#faf5ee] text-[#8a8578] hover:text-[#16151a]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 py-3 flex-1 min-h-0">
              {activeWorkout.exercises.map((ex, exIdx) => {
                const isCurrent = exIdx === focusedExIdx;
                const completedSets = ex.sets.filter(s => s.completed).length;
                const totalSets = ex.sets.length;
                const isAllDone = totalSets > 0 && completedSets === totalSets;

                return (
                  <div
                    key={ex.exerciseId || exIdx}
                    onClick={() => {
                      setFocusedExIdx(exIdx);
                      setActiveViewMode('focus');
                      setShowExerciseDrawer(false);
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                      isCurrent
                        ? 'bg-white border-[#ff5a1f] text-[#16151a]'
                        : 'bg-[#faf5ee] border-[#efe8dc] hover:border-[#e8e0d2] text-[#4a463d]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold text-[#8a8578]">
                        {String(exIdx + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <div className="font-bold text-sm text-[#16151a]">
                          {ex.displayName || ex.exerciseName}
                        </div>
                        <div className="text-[11px] text-[#8a8578]">
                          {ex.categorySubtitle || ex.muscle} • {completedSets}/{totalSets} {totalSets === 1 ? 'Set' : 'Sets'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isAllDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#ff5a1f]" />
                      ) : isCurrent ? (
                        <span className="px-2 py-0.5 rounded bg-[#ff5a1f]/15 text-[#ff5a1f] font-bold text-[10px]">
                          ACTIVE
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#efe8dc] flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowExerciseDrawer(false);
                  setShowAddExerciseModal(true);
                }}
                className="flex-1 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-bold text-[#16151a] hover:text-[#16151a] flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[#ff5a1f]" />
                <span>Add Exercise</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExerciseDrawer(false);
                  handleFinishWorkout();
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#ff5a1f] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <span>Finish Workout</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* Add Exercise Modal (for active session) */}
      {showAddExerciseModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowAddExerciseModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-2xl p-5 shadow-2xl max-h-[85vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#e8e0d2]">
              <h3 className="font-extrabold text-[#16151a] text-lg">Select Exercise to Add</h3>
              <button
                type="button"
                aria-label="Close exercise selector"
                onClick={() => setShowAddExerciseModal(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-3">
              <input
                type="text"
                placeholder="Search exercise..."
                value={exerciseSearch}
                onChange={(e) => setExerciseSearch(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#faf5ee] border border-[#e8e0d2] text-[#16151a] text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
              {filteredExercises.map(ex => (
                <div
                  key={ex.id}
                  onClick={() => handleAddExerciseToActive(ex)}
                  className="p-3 rounded-xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-emerald-500 cursor-pointer transition-all flex items-center justify-between group"
                >
                  <div>
                    <h4 className="font-bold text-[#16151a] text-xs group-hover:text-[#0e9f8f] transition-colors">
                      {ex.name}
                    </h4>
                    <span className="text-[10px] text-[#8a8578]">{ex.muscle} • {ex.equipment}</span>
                  </div>
                  <Plus className="w-4 h-4 text-[#0e9f8f]" />
                </div>
              ))}
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* Exercise Video Tutorial & Biomechanics Form Modal */}
      {selectedTutorialExercise && (
        <Suspense fallback={null}>
          <ExerciseTutorialModal
            exercise={selectedTutorialExercise}
            onClose={() => setSelectedTutorialExercise(null)}
            onAddToWorkout={activeWorkout ? handleAddExerciseToActive : null}
          />
        </Suspense>
      )}

      {/* Barbell Plate Loader Calculator Modal */}
      {showPlateModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowPlateModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white border border-[#efe8dc] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#efe8dc]">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#ff5a1f]" />
                <h3 className="font-condensed font-black text-base text-[#16151a] uppercase tracking-wider">
                  Barbell Plate Calculator
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close plate calculator"
                onClick={() => setShowPlateModal(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#ff5a1f] mb-1">
                  Target ({unitLabel})
                </label>
                <input
                  type="number"
                  step="2.5"
                  value={plateTargetWeight}
                  onChange={(e) => setPlateTargetWeight(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-base font-bold text-center focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">
                  Barbell ({unitLabel})
                </label>
                <input
                  type="number"
                  value={plateBarWeight}
                  onChange={(e) => setPlateBarWeight(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-base font-bold text-center focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
            </div>

            {(() => {
              const { loaded, remainder } = computePlatesPerSide(plateTargetWeight, plateBarWeight, isMetric);
              return (
                <div className="p-4 rounded-2xl bg-white border border-[#efe8dc] space-y-2.5">
                  <div className="text-[10px] font-mono uppercase text-[#8a8578]">Load Per Side</div>
                  {loaded.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {loaded.map((p, i) => (
                        <span
                          key={i}
                          className="px-3 py-1.5 rounded-xl bg-[#ff5a1f] text-white font-mono font-black text-xs shadow"
                        >
                          {p} {unitLabel}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-[#8a8578]">Empty bar (or increase target above barbell weight).</div>
                  )}
                  {remainder > 0 && (
                    <div className="text-[10px] text-amber-700 font-mono">
                      Remaining per side: {remainder} {unitLabel}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>,
        document.body
      ) : null)}

      {/* Create Custom Routine Modal */}
      {showCreateRoutineModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowCreateRoutineModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-[#efe8dc] p-5 shadow-2xl space-y-4 max-h-[85dvh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#efe8dc] shrink-0">
              <h3 className="font-condensed font-black text-lg text-[#16151a] uppercase tracking-wider">
                {editingRoutineId ? 'Edit Custom Routine' : 'Create Custom Routine'}
              </h3>
              <button
                type="button"
                aria-label="Close routine creator"
                onClick={() => {
                  setEditingRoutineId(null);
                  setShowCreateRoutineModal(false);
                }}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomRoutine} className="space-y-3 flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newRoutineName}
                  onChange={(e) => setNewRoutineName(e.target.value)}
                  placeholder="Routine Name (e.g. Arms + Abs)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={newRoutineCategory}
                  onChange={(e) => setNewRoutineCategory(e.target.value)}
                  placeholder="Category"
                  className="px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>

              <div className="text-[10px] font-mono uppercase text-[#8a8578]">
                Select Exercises ({newRoutineExIds.length} chosen)
              </div>
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {EXERCISE_LIBRARY.map(ex => {
                  const selected = newRoutineExIds.includes(ex.id);
                  return (
                    <button
                      type="button"
                      key={ex.id}
                      onClick={() =>
                        setNewRoutineExIds(prev =>
                          prev.includes(ex.id) ? prev.filter(id => id !== ex.id) : [...prev, ex.id]
                        )
                      }
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between text-xs transition-all ${
                        selected
                          ? 'bg-[#fff3ec] border-[#ff5a1f] text-[#16151a] font-bold shadow-sm'
                          : 'bg-white border-[#efe8dc] text-[#4a463d] hover:text-[#16151a]'
                      }`}
                    >
                      <span>{ex.name} <span className="text-[10px] text-[#8a8578]">({ex.muscle})</span></span>
                      {selected && <Check className="w-4 h-4 text-[#ff5a1f]" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={!newRoutineName.trim() || newRoutineExIds.length === 0}
                className="w-full py-3 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider shrink-0"
              >
                {editingRoutineId ? 'Save Routine Changes' : 'Save Custom Routine'}
              </button>
            </form>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* Personal Record Editor Modal */}
      {showPRModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowPRModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white border border-[#efe8dc] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#efe8dc]">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                <h3 className="font-condensed font-black text-lg text-[#16151a] uppercase tracking-wider">
                  Log or Edit PR
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close PR editor"
                onClick={() => setShowPRModal(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePR} className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Exercise</label>
                <select
                  value={prExId}
                  onChange={(e) => setPrExId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                >
                  {EXERCISE_LIBRARY.map(ex => (
                    <option key={ex.id} value={ex.id}>{ex.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#ff5a1f] mb-1">
                    Weight ({unitLabel})
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={prWeightInput}
                    onChange={(e) => setPrWeightInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm font-bold focus:border-[#ff5a1f] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">
                    Reps
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={prRepsInput}
                    onChange={(e) => setPrRepsInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm font-bold focus:border-[#ff5a1f] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-black text-xs uppercase tracking-wider"
              >
                Save Personal Record
              </button>
            </form>
          </div>
        </div>,
        document.body
      ) : null)}

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmText={confirmState?.confirmText}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.onConfirm?.()}
      />

    </div>
  );
}
