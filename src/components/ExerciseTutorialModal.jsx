import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Play, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Wind, 
  Dumbbell, 
  Sparkles, 
  ExternalLink,
  Plus
} from 'lucide-react';

export default function ExerciseTutorialModal({
  exercise,
  onClose,
  onAddToWorkout
}) {
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setIsPlayingVideo(false);
    setImgError(false);
  }, [exercise?.id]);

  useEffect(() => {
    if (!exercise) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exercise, onClose]);

  if (!exercise) return null;

  const modal = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-3xl shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col animate-scale-up"
      >
        
        {/* ========================================================================= */}
        {/* VIDEO / MEDIA PLAYER HEADER */}
        {/* ========================================================================= */}
        <div className="relative aspect-video w-full bg-black overflow-hidden">
          {isPlayingVideo && exercise.videoUrl ? (
            <iframe
              src={`${exercise.videoUrl}?autoplay=1&rel=0`}
              title={`${exercise.name} Tutorial Video`}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            ></iframe>
          ) : (
            <div className="relative w-full h-full group">
              <img
                src={!imgError && exercise.thumbnailUrl ? exercise.thumbnailUrl : 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80'}
                alt={exercise.name}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-white via-white/55 to-black/15"></div>

              {/* Play Video Button Overlay */}
              {exercise.videoUrl && (
                <button
                  onClick={() => setIsPlayingVideo(true)}
                  className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#ff5a1f] text-white flex items-center justify-center shadow-xl hover:scale-110 active:scale-95 transition-all ring-4 ring-[#ff5a1f]/30"
                  title="Play HD Form Demonstration Video"
                >
                  <Play className="w-7 h-7 fill-white ml-1 text-[#16151a]" />
                </button>
              )}

              {/* Title & Badges in Video Header */}
              <div className="absolute bottom-3 left-4 right-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ff5a1f] text-white text-[10px] font-black uppercase tracking-wider">
                    {exercise.muscle}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white text-[#16151a] text-[10px] font-bold border border-[#efe8dc]">
                    {exercise.equipment}
                  </span>
                </div>
                <h3 className="text-2xl font-black text-[#16151a] uppercase tracking-tight">
                  {exercise.name}
                </h3>
              </div>
            </div>
          )}

          {/* Close Modal Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exercise tutorial"
            className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#16151a] border border-[#efe8dc] flex items-center justify-center shadow-sm transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TUTORIAL BODY / FORM GUIDE */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          
          {/* Secondary Muscles */}
          {exercise.secondary && exercise.secondary.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#8a8578] font-bold text-[11px] uppercase">Secondary Target:</span>
              <div className="flex flex-wrap gap-1.5">
                {exercise.secondary.map(m => (
                  <span key={m} className="px-2 py-0.5 rounded-lg bg-white border border-[#efe8dc] text-[11px] font-medium text-[#4a463d]">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Step-by-Step Execution Guide */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[#8a8578] mb-2.5 flex items-center gap-1.5">
              <Dumbbell className="w-3.5 h-3.5 text-[#ff5a1f]" />
              Step-by-Step Form Guide
            </h4>
            <div className="space-y-2">
              {exercise.instructions?.map((step, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-[#4a463d] leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-[#ff5a1f]/15 border border-[#ff5a1f]/40 text-[#ff5a1f] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Form Tips & Pro Cues */}
          {exercise.formTips && exercise.formTips.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-white border border-[#efe8dc]">
              <h4 className="text-xs font-black uppercase tracking-wider text-[#ff5a1f] mb-2 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#ff5a1f]" />
                Pro Coaching Cues
              </h4>
              <ul className="space-y-1.5 text-xs text-[#4a463d]">
                {exercise.formTips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#ff5a1f] font-bold">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Common Mistakes to Avoid */}
          {exercise.commonMistakes && exercise.commonMistakes.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-950/20 border border-rose-500/30">
              <h4 className="text-xs font-black uppercase tracking-wider text-rose-400 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Common Mistakes to Avoid
              </h4>
              <ul className="space-y-1 text-xs text-[#4a463d]">
                {exercise.commonMistakes.map((mistake, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-rose-400 font-bold">•</span>
                    <span>{mistake}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Breathing Technique */}
          {exercise.breathing && (
            <div className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] flex items-start gap-2.5">
              <Wind className="w-4 h-4 text-[#0e9f8f] shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-[#0e9f8f] mb-0.5">Breathing Rhythm</h4>
                <p className="text-xs text-[#4a463d] leading-snug">{exercise.breathing}</p>
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t border-[#efe8dc] flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#faf5ee] hover:bg-[#faf5ee] text-[#4a463d] font-bold text-xs"
          >
            Close
          </button>

          {onAddToWorkout && (
            <button
              onClick={() => {
                onAddToWorkout(exercise);
                onClose();
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-[#ff5a1f]/25"
            >
              <Plus className="w-4 h-4 stroke-[3]" /> Add to Active Workout
            </button>
          )}
        </div>

      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
