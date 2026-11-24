import React, { useState, useEffect } from 'react';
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
  Eye
} from 'lucide-react';
import { EXERCISE_LIBRARY, PRESET_ROUTINES } from '../data/initialData';
import { calculate1RM, kgToLbs, lbsToKg, playBeepSound } from '../utils/helpers';
import ExerciseTutorialModal from './ExerciseTutorialModal';

export default function WorkoutTrackerView({
  activeWorkout,
  setActiveWorkout,
  workoutLogs,
  setWorkoutLogs,
  personalRecords,
  setPersonalRecords,
  unitSystem,
  onStartRestTimer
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
      alert(`${exercise.name} is already in this workout!`);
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

      // Check PR
      const weightNum = parseFloat(set.weightKg);
      const repsNum = parseInt(set.reps, 10);
      if (weightNum > 0 && repsNum > 0) {
        const weightKg = isMetric ? weightNum : lbsToKg(weightNum);
        const est1RM = calculate1RM(weightKg, repsNum);
        const currentPR = personalRecords[ex.exerciseId];

        if (!currentPR || weightKg > currentPR.weightKg || est1RM > currentPR.estimated1RM) {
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

          // Play sound and show banner
          playBeepSound(1046, 0.3);
          setTimeout(() => playBeepSound(1318, 0.4), 120);
          setNewPRNotification({
            exercise: ex.exerciseName,
            weight: isMetric ? `${weightKg} kg` : `${kgToLbs(weightKg)} lbs`,
            reps: repsNum
          });
          setTimeout(() => setNewPRNotification(null), 5000);
        }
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
    alert(`🎉 Workout Complete!\nDuration: ${durationMins} mins\nVolume Lifted: ${Math.round(isMetric ? totalVolume : kgToLbs(totalVolume))} ${unitLabel}`);
  };

  // Discard workout
  const handleCancelWorkout = () => {
    if (confirm('Discard this workout in progress? All uncompleted sets will be lost.')) {
      setActiveWorkout(null);
      setSubTab('routines');
    }
  };

  // Delete completed workout from history
  const handleDeleteWorkout = (id) => {
    if (confirm('Delete this workout session from history?')) {
      const updated = workoutLogs.filter(w => w.id !== id);
      setWorkoutLogs(updated);
    }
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
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5 uppercase font-['Bebas_Neue',sans-serif]">
              <Dumbbell className="w-7 h-7 text-[#ccff00]" />
              Workouts & Routines
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Select a routine, browse exercise tutorials, or track personal records.
            </p>
          </div>

          {/* Sub-tab pills */}
          <div className="flex items-center gap-1 bg-[#12141c] p-1 rounded-xl border border-[#202433] overflow-x-auto">
            {activeWorkout && (
              <button
                onClick={() => setSubTab('active')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  subTab === 'active'
                    ? 'bg-[#ccff00] text-black shadow-md'
                    : 'text-[#ccff00] hover:text-white'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current animate-pulse" /> Live Session
              </button>
            )}
            <button
              onClick={() => setSubTab('routines')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'routines' ? 'bg-[#ccff00] text-black shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              Routines
            </button>
            <button
              onClick={() => setSubTab('exercises')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'exercises' ? 'bg-[#ccff00] text-black shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              Exercises ({EXERCISE_LIBRARY.length})
            </button>
            <button
              onClick={() => setSubTab('history')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'history' ? 'bg-[#ccff00] text-black shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              History ({workoutLogs.length})
            </button>
            <button
              onClick={() => setSubTab('prs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                subTab === 'prs' ? 'bg-[#ccff00] text-black shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3 h-3 text-amber-400" /> PRs
            </button>
          </div>
        </div>
      )}

      {/* PR Celebration Banner */}
      {newPRNotification && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border border-amber-500/40 text-amber-300 flex items-center justify-between shadow-xl animate-bounce-short">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-black flex items-center justify-center font-black">
              <Trophy className="w-6 h-6 fill-black" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-white">NEW PERSONAL RECORD! 🏆</div>
              <div className="text-xs text-amber-200">
                Crushed {newPRNotification.exercise}: <span className="font-bold font-mono">{newPRNotification.weight} × {newPRNotification.reps} reps</span>
              </div>
            </div>
          </div>
          <Sparkles className="w-5 h-5 text-amber-400 animate-spin-slow" />
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB: ACTIVE WORKOUT MODE (MATCHING SCREENSHOT RIGHT PHONE) */}
      {/* ========================================================================= */}
      {subTab === 'active' && activeWorkout && (
        <div className="space-y-4">
          {activeWorkout.exercises.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-[#0c0d11] border border-[#202433]">
              <Dumbbell className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white">No exercises in this workout yet</h3>
              <p className="text-slate-400 text-sm mt-1 mb-4">Click "Add Exercise" to begin adding your lifts and sets.</p>
              <button
                onClick={() => setShowAddExerciseModal(true)}
                className="px-5 py-2.5 bg-[#ccff00] text-black font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-[#ccff00]/25"
              >
                Choose Exercise
              </button>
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
                  {/* TOP HEADER: PUSH (left) & 01 / 07 (right) */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleCancelWorkout}
                        className="p-1.5 -ml-1.5 text-slate-500 hover:text-rose-400 transition-colors"
                        title="Discard or Exit workout"
                      >
                        <X className="w-5 h-5" />
                      </button>
                      <h1 className="text-3xl font-black text-white uppercase tracking-wider font-['Bebas_Neue',sans-serif]">
                        {routineDisplay}
                      </h1>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setActiveViewMode('list')}
                        className="text-[11px] font-bold text-slate-400 hover:text-white px-2.5 py-1 rounded-lg bg-[#14161f] border border-[#222634] transition-colors"
                      >
                        List
                      </button>
                      <button
                        onClick={() => setShowExerciseDrawer(true)}
                        className="text-xs font-mono font-bold text-slate-300 tracking-wider bg-[#14161f] px-3 py-1 rounded-lg border border-[#222634] hover:border-[#ccff00] hover:text-[#ccff00] transition-all flex items-center gap-1.5"
                        title="Click to jump to any exercise"
                      >
                        <span>{counterDisplay}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                    </div>
                  </div>

                  {/* HERO EXERCISE CARD: Photo Backdrop + Big Bold Title + Video Pill */}
                  <div className="relative overflow-hidden rounded-3xl bg-[#0c0d11] border border-[#1f2330] min-h-[230px] flex flex-col justify-end p-5 shadow-2xl">
                    {/* Cinematic dark gym photo backdrop */}
                    <div 
                      className="absolute inset-0 bg-cover bg-center opacity-40 mix-blend-luminosity pointer-events-none transition-all duration-500"
                      style={{ backgroundImage: `url('${bgImage}')` }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c0d11] via-[#0c0d11]/70 to-transparent pointer-events-none" />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0c0d11] via-transparent to-transparent pointer-events-none" />

                    {/* Video Tutorial Pill Button in top right */}
                    <button
                      onClick={() => setSelectedTutorialExercise(curExMeta || curEx)}
                      className="absolute top-4 right-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-[#ccff00]/20 hover:text-[#ccff00] border border-white/10 hover:border-[#ccff00]/40 text-xs font-bold text-slate-200 transition-all backdrop-blur-md"
                    >
                      <Play className="w-3 h-3 fill-current text-[#ccff00]" />
                      <span>Video Tutorial</span>
                    </button>

                    {/* Title & Subtitle */}
                    <div className="relative z-10 pt-8">
                      <h2 className="text-5xl sm:text-6xl font-black text-white uppercase tracking-tight leading-[0.88] font-['Bebas_Neue',sans-serif] drop-shadow-lg">
                        {curEx.displayName || curEx.exerciseName}
                      </h2>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2 font-sans">
                        {curEx.categorySubtitle || curEx.muscle || 'CHEST · COMPOUND'}
                      </p>
                    </div>
                  </div>

                  {/* SETS TABLE */}
                  <div className="bg-[#0c0d11] border border-[#1f2330] rounded-2xl p-4 shadow-xl space-y-3">
                    {/* Header */}
                    <div className="grid grid-cols-12 gap-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2">
                      <div className="col-span-2 text-center">SET</div>
                      <div className="col-span-4 text-center">KG</div>
                      <div className="col-span-4 text-center">REPS</div>
                      <div className="col-span-2 text-center">✓</div>
                    </div>

                    {/* Set Rows */}
                    <div className="space-y-2">
                      {curEx.sets.map((set, setIdx) => {
                        const isCompleted = set.completed;
                        return (
                          <div 
                            key={setIdx}
                            className={`grid grid-cols-12 gap-2 items-center p-2 rounded-xl border transition-all ${
                              isCompleted 
                                ? 'bg-[#12161f]/80 border-[#ccff00]/40' 
                                : 'bg-[#12141c] border-[#1f2330]'
                            }`}
                          >
                            {/* Set Number */}
                            <div className="col-span-2 text-center font-mono font-bold text-slate-400 text-sm">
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
                                className="w-full text-center font-mono font-bold text-white text-base py-2 rounded-xl bg-[#171a24] border border-[#252a3a] focus:border-[#ccff00] focus:outline-none transition-colors"
                              />
                            </div>

                            {/* Reps Input */}
                            <div className="col-span-4">
                              <input
                                type="number"
                                value={set.reps}
                                onChange={(e) => handleUpdateSet(safeIdx, setIdx, 'reps', e.target.value)}
                                placeholder="0"
                                className="w-full text-center font-mono font-bold text-white text-base py-2 rounded-xl bg-[#171a24] border border-[#252a3a] focus:border-[#ccff00] focus:outline-none transition-colors"
                              />
                            </div>

                            {/* Checkmark Button */}
                            <div className="col-span-2 flex items-center justify-center">
                              <button
                                onClick={() => handleToggleSetComplete(safeIdx, setIdx)}
                                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                                  isCompleted
                                    ? 'bg-[#ccff00] text-black shadow-lg shadow-[#ccff00]/30'
                                    : 'bg-[#171a24] text-slate-600 hover:text-slate-400 border border-[#262b3b]'
                                }`}
                                title={isCompleted ? "Mark incomplete" : "Complete set"}
                              >
                                <Check className={`w-5 h-5 ${isCompleted ? 'stroke-[3.5] text-black' : 'stroke-[2]'}`} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* + ADD SET button */}
                    <button
                      onClick={() => handleAddSet(safeIdx)}
                      className="w-full py-3 rounded-xl bg-[#12141c] hover:bg-[#181b24] active:scale-[0.99] border border-[#232734] text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4 text-[#ccff00]" />
                      <span>ADD SET</span>
                    </button>
                  </div>

                  {/* PREVIOUS PERFORMANCE CHIPS */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      PREVIOUS
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {(curEx.previousSets || ['50 × 8', '50 × 8', '45 × 10']).map((chip, idx) => (
                        <div 
                          key={idx}
                          className="px-3.5 py-1.5 rounded-lg bg-[#12141c] border border-[#222533] text-slate-300 font-mono text-xs font-bold shrink-0"
                        >
                          {chip}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* BOTTOM ACTION BUTTON: NEXT -> */}
                  <div className="pt-2 space-y-3">
                    <button
                      onClick={() => {
                        if (safeIdx < exercisesCount - 1) {
                          setFocusedExIdx(safeIdx + 1);
                        } else {
                          handleFinishWorkout();
                        }
                      }}
                      className="w-full py-4 rounded-2xl bg-[#ccff00] hover:bg-[#bbf000] active:scale-[0.98] text-black font-black text-sm tracking-wider uppercase transition-all shadow-xl shadow-[#ccff00]/25 flex items-center justify-center gap-2 group"
                    >
                      <span>
                        {safeIdx < exercisesCount - 1 ? 'NEXT' : 'FINISH WORKOUT'}
                      </span>
                      {safeIdx < exercisesCount - 1 ? (
                        <ArrowRight className="w-4 h-4 stroke-[3] group-hover:translate-x-1 transition-transform" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1 pt-1">
                      {safeIdx > 0 ? (
                        <button
                          onClick={() => setFocusedExIdx(safeIdx - 1)}
                          className="hover:text-[#ccff00] transition-colors flex items-center gap-1"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Previous Exercise</span>
                        </button>
                      ) : (
                        <span className="text-slate-600 font-mono text-[11px]">
                          Time: {formatElapsed(elapsedSeconds)}
                        </span>
                      )}

                      <button
                        onClick={() => setShowExerciseDrawer(true)}
                        className="text-slate-400 hover:text-[#ccff00] transition-colors flex items-center gap-1"
                      >
                        <span>All Exercises ({exercisesCount})</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            /* LIST VIEW: ALL EXERCISES SCROLLABLE */
            <div className="space-y-6 animate-fade-in">
              <div className="p-5 rounded-2xl bg-[#0c0d11] border border-[#202433] shadow-xl flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ccff00] animate-ping"></span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#ccff00]">Live Session</span>
                  </div>
                  <h2 className="text-2xl font-black uppercase text-white font-['Bebas_Neue',sans-serif]">{activeWorkout.name}</h2>
                  <div className="text-xs text-slate-400 font-mono">
                    {formatElapsed(elapsedSeconds)} • {activeWorkout.exercises.length} Exercises
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveViewMode('focus')}
                    className="px-3 py-1.5 rounded-xl bg-[#14161f] border border-[#202433] text-xs font-bold text-white hover:border-[#ccff00]"
                  >
                    Focus Mode
                  </button>
                  <button
                    onClick={handleFinishWorkout}
                    className="px-4 py-1.5 rounded-xl bg-[#ccff00] text-black font-black text-xs uppercase"
                  >
                    Finish
                  </button>
                </div>
              </div>

              {activeWorkout.exercises.map((ex, exIndex) => {
                const exMeta = EXERCISE_LIBRARY.find(e => e.id === ex.exerciseId);
                const thumbUrl = ex.imageUrl || exMeta?.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80';
                return (
                  <div key={ex.exerciseId || exIndex} className="rounded-2xl bg-[#0c0d11] border border-[#1f2330] overflow-hidden shadow-xl">
                    <div className="p-3.5 bg-[#12141c] border-b border-[#1f2330] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div 
                          onClick={() => setSelectedTutorialExercise(exMeta || ex)}
                          className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-900 border border-slate-700/80 shrink-0 cursor-pointer group"
                        >
                          <img src={thumbUrl} alt={ex.exerciseName} className="w-full h-full object-cover opacity-85" />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <Play className="w-3.5 h-3.5 text-[#ccff00] fill-current" />
                          </div>
                        </div>
                        <div>
                          <h3 className="font-extrabold text-white text-sm">{ex.displayName || ex.exerciseName}</h3>
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider">{ex.categorySubtitle || ex.muscle}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setFocusedExIdx(exIndex);
                            setActiveViewMode('focus');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#181a24] text-[#ccff00] text-xs font-bold border border-[#232734]"
                        >
                          Focus
                        </button>
                        <button
                          onClick={() => handleRemoveExercise(exIndex)}
                          className="p-1.5 rounded-lg bg-[#181a24] text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      {ex.sets.map((set, setIdx) => (
                        <div key={setIdx} className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-[#141620] border border-[#222533]">
                          <div className="col-span-2 text-center font-mono font-bold text-slate-400 text-sm">
                            {String(set.setNum || setIdx + 1).padStart(2, '0')}
                          </div>
                          <div className="col-span-4">
                            <input
                              type="number"
                              step="0.5"
                              value={set.weightKg}
                              onChange={(e) => handleUpdateSet(exIndex, setIdx, 'weightKg', e.target.value)}
                              placeholder="0"
                              className="w-full text-center font-mono font-bold text-white text-sm py-1.5 rounded-lg bg-[#1a1e2b] border border-[#2a3042]"
                            />
                          </div>
                          <div className="col-span-4">
                            <input
                              type="number"
                              value={set.reps}
                              onChange={(e) => handleUpdateSet(exIndex, setIdx, 'reps', e.target.value)}
                              placeholder="0"
                              className="w-full text-center font-mono font-bold text-white text-sm py-1.5 rounded-lg bg-[#1a1e2b] border border-[#2a3042]"
                            />
                          </div>
                          <div className="col-span-2 flex items-center justify-center">
                            <button
                              onClick={() => handleToggleSetComplete(exIndex, setIdx)}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                set.completed ? 'bg-[#ccff00] text-black' : 'bg-[#1a1e2b] text-slate-500 border border-[#2a3042]'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <button
                        onClick={() => handleAddSet(exIndex)}
                        className="w-full py-2 rounded-xl bg-[#141620] hover:bg-[#1a1e2b] border border-[#222533] text-xs font-bold text-slate-300 mt-2"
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
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-white">Preset Workout Routines</h2>
              <p className="text-xs text-slate-400">Launch a curated routine or build a custom session from scratch.</p>
            </div>
            <button
              onClick={() => handleStartWorkout(null)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Start Empty Workout
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PRESET_ROUTINES.map(routine => (
              <div 
                key={routine.id}
                className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                      {routine.category}
                    </span>
                    <span className="text-xs text-slate-500 font-mono font-semibold">
                      {routine.exercises.length} Exercises
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-white">{routine.name}</h3>
                  <p className="text-xs text-slate-400 mt-1 mb-4">{routine.description}</p>

                  <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
                    {routine.exercises.map(item => {
                      const exMeta = EXERCISE_LIBRARY.find(e => e.id === item.exerciseId);
                      return (
                        <div 
                          key={item.exerciseId} 
                          onClick={() => exMeta && setSelectedTutorialExercise(exMeta)}
                          className="flex items-center justify-between text-xs text-slate-300 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer group"
                          title="Click to view photo & video tutorial"
                        >
                          <span className="font-medium text-slate-200 flex items-center gap-1.5">
                            <Play className="w-3 h-3 text-purple-400 group-hover:scale-110 transition-transform" />
                            {exMeta?.name || item.exerciseId}
                          </span>
                          <span className="text-slate-500 font-mono text-[11px] group-hover:text-purple-300">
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
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search exercise..."
                value={exerciseSearch}
                onChange={(e) => setExerciseSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* Muscle Group Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio'].map(m => (
                <button
                  key={m}
                  onClick={() => setExerciseFilterMuscle(m)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    exerciseFilterMuscle === m
                      ? 'bg-emerald-500 text-black'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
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
                  className="rounded-2xl bg-slate-900 border border-slate-800 hover:border-purple-500/50 transition-all flex flex-col justify-between overflow-hidden shadow-lg group"
                >
                  {/* Thumbnail with Play Overlay */}
                  <div 
                    onClick={() => setSelectedTutorialExercise(ex)}
                    className="relative aspect-video w-full bg-slate-950 overflow-hidden cursor-pointer"
                  >
                    <img 
                      src={ex.thumbnailUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80'} 
                      alt={ex.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-80"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-black/30"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-purple-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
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
                        <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-400 text-[10px] font-bold uppercase">
                          {ex.muscle}
                        </span>
                        {pr && (
                          <span className="text-[10px] font-mono font-bold text-amber-400 flex items-center gap-1">
                            <Trophy className="w-3 h-3" /> PR {isMetric ? pr.weightKg : kgToLbs(pr.weightKg)}{unitLabel}
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-white text-sm mt-1">{ex.name}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                        Secondary: {ex.secondary?.join(', ') || 'None'}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center gap-2 pt-2 border-t border-slate-800/80">
                      <button
                        onClick={() => setSelectedTutorialExercise(ex)}
                        className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors flex items-center justify-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current text-purple-400" /> Watch Video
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
            <h2 className="text-lg font-extrabold text-white">Completed Workout Logbook</h2>
            <span className="text-xs text-slate-400 font-semibold">{workoutLogs.length} Total Sessions</span>
          </div>

          <div className="space-y-3">
            {workoutLogs.map((log) => {
              const displayVolume = isMetric ? log.totalVolumeKg : Math.round(kgToLbs(log.totalVolumeKg));
              return (
                <div key={log.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-emerald-400">{log.date}</span>
                        <button
                          onClick={() => handleDeleteWorkout(log.id)}
                          className="p-1 rounded text-slate-500 hover:text-rose-400 transition-colors"
                          title="Delete workout log"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <h3 className="text-base font-black text-white">{log.routineName}</h3>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-bold text-slate-300">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" /> {log.durationMinutes} min
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-emerald-400 font-mono">
                        <Flame className="w-3.5 h-3.5" /> {displayVolume.toLocaleString()} {unitLabel} Volume
                      </span>
                    </div>
                  </div>

                  {/* Exercises summary pills & Expand button */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {log.exercises.map((ex, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-semibold text-slate-300">
                          {ex.exerciseName} ({ex.sets.filter(s => s.completed).length || ex.sets.length} sets)
                        </span>
                      ))}
                    </div>

                    <button
                      onClick={() => setExpandedWorkoutId(expandedWorkoutId === log.id ? null : log.id)}
                      className="text-xs font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1 transition-colors"
                    >
                      {expandedWorkoutId === log.id ? 'Hide Details' : 'View Sets & Weights'}
                    </button>
                  </div>

                  {/* Detailed Expandable Sets Breakdown */}
                  {expandedWorkoutId === log.id && (
                    <div className="mt-4 pt-3 border-t border-slate-800 space-y-3 animate-fade-in">
                      {log.exercises.map((ex, i) => (
                        <div key={i} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                          <h4 className="font-extrabold text-xs text-white mb-2">{ex.exerciseName}</h4>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            {ex.sets.map((s, sIdx) => (
                              <div key={sIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800/80 flex items-center justify-between font-mono">
                                <span className="text-slate-400 text-[11px]">Set {s.setNum || sIdx + 1}</span>
                                <span className="text-emerald-400 font-bold">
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
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" /> Personal Records Hall of Fame
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Your highest recorded lifts and estimated 1-Rep Max (1RM) based on the Brzycki scientific power formula.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(personalRecords).map(([exId, record]) => {
              const displayWeight = isMetric ? record.weightKg : kgToLbs(record.weightKg);
              const display1RM = isMetric ? record.estimated1RM : kgToLbs(record.estimated1RM);

              return (
                <div key={exId} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg relative overflow-hidden">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-semibold text-slate-500">{record.date}</span>
                    <Trophy className="w-4 h-4 text-amber-400" />
                  </div>
                  <h3 className="font-extrabold text-white text-base">{record.exerciseName}</h3>
                  
                  <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">Best Set</div>
                      <div className="text-lg font-black text-amber-400 font-mono">
                        {displayWeight} {unitLabel} × {record.reps}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Est. 1RM</div>
                      <div className="text-lg font-black text-emerald-400 font-mono">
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
      {showExerciseDrawer && activeWorkout && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
          <div className="bg-[#0c0d11] border border-[#232734] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[#1f2330]">
              <div>
                <h3 className="text-base font-black uppercase text-white font-['Bebas_Neue',sans-serif] tracking-wider">
                  {activeWorkout.name} Exercises ({activeWorkout.exercises.length})
                </h3>
                <p className="text-[11px] text-slate-400">Tap any exercise to jump directly into it</p>
              </div>
              <button 
                onClick={() => setShowExerciseDrawer(false)}
                className="p-1.5 rounded-full bg-[#181a24] text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 py-3 flex-1">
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
                        ? 'bg-[#151924] border-[#ccff00] text-white'
                        : 'bg-[#10121a] border-[#1e222e] hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {String(exIdx + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <div className="font-bold text-sm text-white">
                          {ex.displayName || ex.exerciseName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {ex.categorySubtitle || ex.muscle} • {completedSets}/{totalSets} Sets
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isAllDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#ccff00]" />
                      ) : isCurrent ? (
                        <span className="px-2 py-0.5 rounded bg-[#ccff00]/15 text-[#ccff00] font-bold text-[10px]">
                          ACTIVE
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#1f2330] flex items-center gap-3">
              <button
                onClick={() => {
                  setShowExerciseDrawer(false);
                  setShowAddExerciseModal(true);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-xs font-bold text-slate-200 hover:text-white flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[#ccff00]" />
                <span>Add Exercise</span>
              </button>
              <button
                onClick={() => {
                  setShowExerciseDrawer(false);
                  handleFinishWorkout();
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#ccff00] text-black font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <span>Finish Workout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Exercise Modal (for active session) */}
      {showAddExerciseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-extrabold text-white text-lg">Select Exercise to Add</h3>
              <button onClick={() => setShowAddExerciseModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="my-3">
              <input
                type="text"
                placeholder="Search exercise..."
                value={exerciseSearch}
                onChange={(e) => setExerciseSearch(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredExercises.map(ex => (
                <div
                  key={ex.id}
                  onClick={() => handleAddExerciseToActive(ex)}
                  className="p-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 hover:border-emerald-500 cursor-pointer transition-all flex items-center justify-between group"
                >
                  <div>
                    <h4 className="font-bold text-white text-xs group-hover:text-emerald-400 transition-colors">
                      {ex.name}
                    </h4>
                    <span className="text-[10px] text-slate-400">{ex.muscle} • {ex.equipment}</span>
                  </div>
                  <Plus className="w-4 h-4 text-emerald-400" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Exercise Video Tutorial & Biomechanics Form Modal */}
      {selectedTutorialExercise && (
        <ExerciseTutorialModal
          exercise={selectedTutorialExercise}
          onClose={() => setSelectedTutorialExercise(null)}
          onAddToWorkout={activeWorkout ? handleAddExerciseToActive : null}
        />
      )}

    </div>
  );
}
