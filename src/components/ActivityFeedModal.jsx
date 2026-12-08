import React, { useState } from 'react';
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
        return <Utensils className="w-4 h-4 text-[#ccff00]" />;
      case 'water':
        return <Droplets className="w-4 h-4 text-cyan-400" />;
      case 'workout':
        return <Dumbbell className="w-4 h-4 text-[#ccff00]" />;
      case 'pr':
        return <Trophy className="w-4 h-4 text-amber-400" />;
      case 'weight':
        return <Scale className="w-4 h-4 text-[#ccff00]" />;
      case 'split':
        return <Calendar className="w-4 h-4 text-indigo-400" />;
      case 'spotify':
        return <Music className="w-4 h-4 text-[#1DB954]" />;
      case 'watch':
        return <Watch className="w-4 h-4 text-cyan-400" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#ccff00]" />;
    }
  };

  const getBadgeStyle = (type) => {
    switch (type) {
      case 'nutrition':
        return 'bg-[#ccff00]/10 border-[#ccff00]/30 text-[#ccff00]';
      case 'water':
        return 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300';
      case 'workout':
        return 'bg-[#ccff00]/15 border-[#ccff00]/30 text-[#ccff00]';
      case 'pr':
        return 'bg-amber-500/15 border-amber-500/30 text-amber-300';
      case 'weight':
        return 'bg-[#ccff00]/15 border-[#ccff00]/30 text-[#ccff00]';
      case 'split':
        return 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300';
      case 'spotify':
        return 'bg-[#1DB954]/15 border-[#1DB954]/30 text-[#1DB954]';
      case 'watch':
        return 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300';
      default:
        return 'bg-slate-800 border-slate-700 text-slate-300';
    }
  };

  const formatTimestamp = (isoString) => {
    return formatRelativeTimestamp(isoString);
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#0c0d11] border border-[#1f2330] rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-scale-up"
      >
        {/* Header */}
        <div className="p-4 bg-[#12141c] border-b border-[#1f2330] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ccff00]/20 border border-[#ccff00]/30 flex items-center justify-center text-[#ccff00]">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white uppercase font-['Bebas_Neue',sans-serif] tracking-wider">Activity Audit Trail</h3>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ccff00]/10 border border-[#ccff00]/30 text-[10px] font-bold text-[#ccff00]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ccff00] animate-ping"></span>
                  Live Recording
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {activityLogs.length} verified events logged & saved to backend database
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#181a24] hover:bg-[#202433] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Database Status Banner */}
        <div className="px-4 py-2.5 bg-[#14161f] border-b border-[#1f2330] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Database className="w-3.5 h-3.5 text-[#ccff00]" />
            <span>Disk Persistence: <strong className="text-white font-mono">data/database.json</strong></span>
          </div>
          <span className="text-[10px] font-bold text-[#ccff00] bg-[#ccff00]/10 border border-[#ccff00]/30 px-2 py-0.5 rounded-full">
            Auto-Sync 100%
          </span>
        </div>

        {/* Filter Pills */}
        <div className="p-3 bg-[#0f1118] border-b border-[#1f2330] flex items-center gap-1.5 overflow-x-auto">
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
                  ? 'bg-[#ccff00] text-black font-black shadow-md shadow-[#ccff00]/25'
                  : 'bg-[#181a24] text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{f.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                filterType === f.id ? 'bg-black text-[#ccff00]' : 'bg-[#222636] text-slate-300'
              }`}>
                {f.count}
              </span>
            </button>
          ))}
        </div>

        {/* Activity Stream List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-slate-500 space-y-2">
              <Activity className="w-8 h-8 mx-auto text-slate-600 stroke-[1.5]" />
              <p className="text-xs">No activity records found in this category.</p>
            </div>
          ) : (
            filteredLogs.map((act) => (
              <div 
                key={act.id}
                className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800/90 hover:border-purple-500/40 transition-all flex items-start gap-3 group"
              >
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${getBadgeStyle(act.type)}`}>
                  {getIcon(act.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-white group-hover:text-purple-300 transition-colors truncate">
                      {act.title}
                    </h4>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" />
                        {formatTimestamp(act.timestamp)}
                      </span>
                      {onDeleteActivity && (
                        <button
                          onClick={() => onDeleteActivity(act.id)}
                          className="opacity-60 hover:opacity-100 text-slate-500 hover:text-rose-400 p-0.5 transition-all"
                          title="Delete activity record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 mt-0.5 font-medium leading-snug">
                    {act.description}
                  </p>

                  <div className="flex items-center gap-2 mt-2">
                    <span className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${getBadgeStyle(act.type)}`}>
                      {act.type}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {act.date}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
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
}
