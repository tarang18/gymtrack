import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Activity, 
  Utensils, 
  Droplets, 
  Dumbbell, 
  Trophy, 
  Scale, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Database,
  Flame,
  Sparkles,
  ArrowRight,
  Trash2,
  Music,
  Watch
} from 'lucide-react';
import { formatRelativeTimestamp } from '../utils/dateUtils';

export default function ActivityFeedModal({
  isOpen,
  onClose,
  activityLogs = [],
  onDeleteActivity,
  onNavigateTab
}) {
  const [filterType, setFilterType] = useState('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredLogs = activityLogs.filter(act => {
    if (filterType === 'all') return true;
    if (filterType === 'nutrition') return act.type === 'nutrition' || act.type === 'water';
    if (filterType === 'workouts') return act.type === 'workout' || act.type === 'pr';
    if (filterType === 'weight') return act.type === 'weight';
    return true;
  });

  const getIcon = (type) => {
    switch (type) {
      case 'nutrition':
        return <Utensils className="w-4 h-4 text-[#ff5a1f]" />;
      case 'water':
        return <Droplets className="w-4 h-4 text-[#0e9f8f]" />;
      case 'workout':
        return <Dumbbell className="w-4 h-4 text-[#ff5a1f]" />;
      case 'pr':
        return <Trophy className="w-4 h-4 text-amber-600" />;
      case 'weight':
        return <Scale className="w-4 h-4 text-[#ff5a1f]" />;
      case 'split':
        return <Calendar className="w-4 h-4 text-indigo-400" />;
      case 'spotify':
        return <Music className="w-4 h-4 text-[#1DB954]" />;
      case 'watch':
        return <Watch className="w-4 h-4 text-[#0e9f8f]" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#ff5a1f]" />;
    }
  };

  const getBadgeStyle = (type) => {
    switch (type) {
      case 'nutrition':
        return 'bg-[#ff5a1f]/10 border-[#ff5a1f]/30 text-[#ff5a1f]';
      case 'water':
        return 'bg-cyan-500/10 border-cyan-500/30 text-[#0e9f8f]';
      case 'workout':
        return 'bg-[#ff5a1f]/15 border-[#ff5a1f]/30 text-[#ff5a1f]';
      case 'pr':
        return 'bg-amber-500/15 border-amber-500/30 text-amber-700';
      case 'weight':
        return 'bg-[#ff5a1f]/15 border-[#ff5a1f]/30 text-[#ff5a1f]';
      case 'split':
        return 'bg-indigo-500/15 border-indigo-500/30 text-indigo-700';
      case 'spotify':
        return 'bg-[#faf5ee] border-[#1DB954]/30 text-[#1DB954]';
      case 'watch':
        return 'bg-cyan-500/15 border-cyan-500/30 text-[#0e9f8f]';
      default:
        return 'bg-[#faf5ee] border-[#e8e0d2] text-[#4a463d]';
    }
  };

  const formatTimestamp = (isoString) => {
    return formatRelativeTimestamp(isoString);
  };

  const modal = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-3xl shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col animate-scale-up"
      >
        {/* Header */}
        <div className="p-4 bg-white border-b border-[#efe8dc] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ff5a1f]/20 border border-[#ff5a1f]/30 flex items-center justify-center text-[#ff5a1f]">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black text-[#16151a] uppercase font-['Bebas_Neue',sans-serif] tracking-wider">Activity Audit Trail</h3>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ff5a1f]/10 border border-[#ff5a1f]/30 text-[10px] font-bold text-[#ff5a1f] whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ff5a1f] animate-ping"></span>
                  Live Recording
                </span>
              </div>
              <p className="text-[11px] text-[#8a8578]">
                {activityLogs.length} verified events logged & saved to backend database
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity feed"
            className="w-8 h-8 rounded-full bg-[#faf5ee] hover:bg-[#efe8dc] text-[#4a463d] hover:text-[#16151a] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Database Status Banner */}
        <div className="px-4 py-2.5 bg-white border-b border-[#efe8dc] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#4a463d] min-w-0">
            <Database className="w-3.5 h-3.5 text-[#ff5a1f] shrink-0" />
            <span className="truncate">Sync Storage: <strong className="text-[#16151a] font-mono">TRIBE Cloud Vault</strong></span>
          </div>
          <span className="text-[10px] font-bold text-[#ff5a1f] bg-[#ff5a1f]/10 border border-[#ff5a1f]/30 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
            Auto-Sync 100%
          </span>
        </div>

        {/* Filter Pills */}
        <div className="p-3 bg-[#faf5ee] border-b border-[#efe8dc] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All Events', count: activityLogs.length },
            { id: 'nutrition', label: 'Food & Water', count: activityLogs.filter(a => a.type === 'nutrition' || a.type === 'water').length },
            { id: 'workouts', label: 'Workouts & PRs', count: activityLogs.filter(a => a.type === 'workout' || a.type === 'pr').length },
            { id: 'weight', label: 'Weigh-ins', count: activityLogs.filter(a => a.type === 'weight').length }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setFilterType(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 ${
                filterType === f.id
                  ? 'bg-[#ff5a1f] text-white font-black shadow-md shadow-[#ff5a1f]/25'
                  : 'bg-white border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              <span>{f.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                filterType === f.id ? 'bg-black text-[#ff5a1f]' : 'bg-[#faf5ee] text-[#4a463d]'
              }`}>
                {f.count}
              </span>
            </button>
          ))}
        </div>

        {/* Activity Stream List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-[#8a8578] space-y-2">
              <Activity className="w-8 h-8 mx-auto text-[#8a8578] stroke-[1.5]" />
              <p className="text-xs">No activity records found in this category.</p>
            </div>
          ) : (
            filteredLogs.map((act) => (
              <div 
                key={act.id}
                className="p-3 rounded-2xl bg-[#faf5ee] border border-[#e8e0d2] hover:border-purple-500/40 transition-all flex items-start gap-3 group"
              >
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${getBadgeStyle(act.type)}`}>
                  {getIcon(act.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-[#16151a] group-hover:text-purple-700 transition-colors truncate">
                      {act.title}
                    </h4>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono text-[#8a8578] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#8a8578]" />
                        {formatTimestamp(act.timestamp)}
                      </span>
                      {onDeleteActivity && (
                        <button
                          onClick={() => onDeleteActivity(act.id)}
                          className="opacity-60 hover:opacity-100 text-[#8a8578] hover:text-rose-400 p-0.5 transition-all"
                          title="Delete activity record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#4a463d] mt-0.5 font-medium leading-snug">
                    {act.description}
                  </p>

                  <div className="flex items-center gap-2 mt-2">
                    <span className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${getBadgeStyle(act.type)}`}>
                      {act.type}
                    </span>
                    <span className="text-[10px] text-[#8a8578] font-mono">
                      {act.date}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-[#faf5ee] border-t border-[#e8e0d2] flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] text-[#8a8578]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0e9f8f]" />
            <span>Synced to TRIBE Cloud &amp; Active Profile</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md shadow-purple-600/30 transition-all"
          >
            Close Feed
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
