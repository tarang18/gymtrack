import React, { useState, useEffect } from 'react';
import { X, Plus, Check, Trash2, Users, Sparkles, Mail, ShieldCheck, LogOut, Edit3 } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import { FlutterBottomSheet } from './MotionPrimitives';

const AVATAR_COLORS = ['#ff5a1f', '#22d3ee', '#a855f7', '#fb923c', '#f43f5e', '#10b981'];

export default function ProfileManagerModal({
  isOpen,
  onClose,
  profiles = [],
  activeProfileId,
  liveActiveProfile = null,
  liveActiveWorkoutCount = null,
  accountSession = null,
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
  onEditOwnProfile,
  onSwitchGmailAccount,
  onSignOut,
  initialMode = 'list' // 'list' | 'create'
}) {
  const [mode, setMode] = useState(initialMode);
  useEffect(() => {
    if (isOpen) setMode(initialMode);
  }, [isOpen, initialMode]);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    goal: 'lean_bulk',
    heightCm: '175',
    weightKg: '70',
    targetWeightKg: '72',
    bodyFatPercent: '16',
    unitSystem: 'metric',
    avatarColor: '#ff5a1f'
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onCreateProfile?.({
      name: form.name.trim(),
      goal: form.goal,
      heightCm: parseFloat(form.heightCm) || 175,
      weightKg: parseFloat(form.weightKg) || 70,
      targetWeightKg: parseFloat(form.targetWeightKg) || parseFloat(form.weightKg) || 70,
      bodyFatPercent: parseFloat(form.bodyFatPercent) || 16,
      unitSystem: form.unitSystem,
      avatarColor: form.avatarColor
    });
    setForm({
      name: '',
      goal: 'lean_bulk',
      heightCm: '175',
      weightKg: '70',
      targetWeightKg: '72',
      bodyFatPercent: '16',
      unitSystem: 'metric',
      avatarColor: '#ff5a1f'
    });
    setMode('list');
    onClose?.();
  };

  return (
    <>
      <FlutterBottomSheet isOpen={isOpen} onClose={onClose}>
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between pb-3 border-b border-[#efe8dc]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#ff5a1f]" />
              <h3 className="font-bold text-base text-[#16151a]">
                {mode === 'create' ? 'New profile' : 'Account & Profile'}
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close account and profile modal"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {mode === 'list' ? (
            <div className="space-y-3">
              {accountSession?.account?.gmail && (
                <div className="p-3 rounded-2xl bg-[#faf5ee] border border-[#efe8dc] text-xs text-[#4a463d] space-y-1">
                  <div className="flex items-center gap-1.5 text-[#ff5a1f] font-medium text-xs">
                    <Mail className="w-3.5 h-3.5" />
                    <span>{accountSession.account.gmail}</span>
                  </div>
                  <p className="text-[11px] text-[#8a8578]">
                    Your workouts and nutrition logs stay private to this email.
                  </p>
                </div>
              )}

              <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
                {profiles.map((prof) => {
                  const isActive = prof.id === activeProfileId;
                  const pMeta = isActive && liveActiveProfile
                    ? { ...(prof.data?.userProfile || {}), ...liveActiveProfile }
                    : (prof.data?.userProfile || {});
                  const pWeight = pMeta.currentWeightKg || 70;
                  const pUnit = pMeta.unitSystem === 'imperial' ? 'lbs' : 'kg';
                  const displayW = pUnit === 'lbs' ? (pWeight * 2.20462).toFixed(1) : Number(pWeight).toFixed(1);
                  const displayName = pMeta.name || prof.name || 'Athlete';
                  const workoutCount = isActive && typeof liveActiveWorkoutCount === 'number'
                    ? liveActiveWorkoutCount
                    : (prof.data?.workoutLogs?.length || 0);
                  const color = prof.avatarColor || '#ff5a1f';

                  return (
                    <div
                      key={prof.id}
                      onClick={() => {
                        if (!isActive) onSwitchProfile?.(prof.id);
                        onClose?.();
                      }}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                        isActive
                          ? 'bg-white border-[#ff5a1f]'
                          : 'bg-white border-[#efe8dc] hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-condensed font-black text-lg shrink-0 shadow-sm"
                          style={{ backgroundColor: color }}
                        >
                          {displayName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-[#16151a] truncate">{displayName}</span>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-full bg-[#ff5a1f]/15 border border-[#ff5a1f]/40 text-[#ff5a1f] text-[9px] font-mono font-bold uppercase">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[#8a8578]">
                            {displayW} {pUnit} • {pMeta.dailyCalorieGoal || 2400} kcal • {workoutCount} workouts
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive && <Check className="w-4 h-4 text-[#ff5a1f]" />}
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDeleteId(prof.id);
                            }}
                            className="p-1.5 rounded-lg text-[#8a8578] hover:text-rose-400 hover:bg-[#faf5ee] transition-colors"
                            title="Delete profile"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('create')}
                    className="py-3 px-3 rounded-2xl bg-[#16151a] hover:bg-black text-white font-condensed font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>New Profile</span>
                  </button>
                  {onEditOwnProfile && (
                    <button
                      type="button"
                      onClick={() => onEditOwnProfile()}
                      className="py-3 px-3 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg shadow-[#ff5a1f]/20"
                    >
                      <Edit3 className="w-4 h-4 stroke-[2.5]" />
                      <span>Edit Profile</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {onSwitchGmailAccount && (
                    <button
                      type="button"
                      onClick={() => onSwitchGmailAccount()}
                      className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#16151a] font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#ff5a1f]" />
                      <span>Gmail Settings</span>
                    </button>
                  )}
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={() => onSignOut()}
                      className="py-2.5 px-3 rounded-xl bg-white hover:bg-rose-500/20 border border-[#efe8dc] text-[#4a463d] hover:text-rose-600 font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Switch Account</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Profile Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Alex / Sarah / Client 2"
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1.5">Avatar Color</label>
                <div className="flex items-center gap-2">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setForm({ ...form, avatarColor: c })}
                      className={`w-7 h-7 rounded-lg transition-transform ${
                        form.avatarColor === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Fitness Goal</label>
                  <select
                    value={form.goal}
                    onChange={(e) => setForm({ ...form, goal: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                  >
                    <option value="lean_bulk">Lean Bulk (+300 kcal)</option>
                    <option value="maintain">Maintain / Recomp</option>
                    <option value="cut">Fat Loss (-500 kcal)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Units</label>
                  <select
                    value={form.unitSystem}
                    onChange={(e) => setForm({ ...form, unitSystem: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                  >
                    <option value="metric">Metric (kg / cm)</option>
                    <option value="imperial">Imperial (lbs / in)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Height (cm)</label>
                  <input
                    type="number"
                    value={form.heightCm}
                    onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.weightKg}
                    onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Goal (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.targetWeightKg}
                    onChange={(e) => setForm({ ...form, targetWeightKg: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-[#efe8dc] text-[11px] text-[#8a8578] flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#ff5a1f] shrink-0" />
                <span>Creates an isolated profile with tailored calories, macros, split, logs, steps &amp; Watch sync.</span>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-bold text-[#4a463d] hover:text-[#16151a]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-xs uppercase tracking-wider"
                >
                  Create &amp; Switch Profile
                </button>
              </div>
            </form>
          )}
        </div>
      </FlutterBottomSheet>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteId)}
        title="Delete Athlete Profile?"
        message="All workouts, nutrition logs, weights, and photos stored inside this profile will be removed."
        confirmText="Delete Profile"
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          onDeleteProfile?.(pendingDeleteId);
          setPendingDeleteId(null);
        }}
      />
    </>
  );
}
