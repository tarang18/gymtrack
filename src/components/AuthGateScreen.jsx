import React, { useState, useEffect } from 'react';
import {
  Mail,
  Phone,
  Lock,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Sparkles,
  User,
  Smartphone,
  Server
} from 'lucide-react';
import {
  apiAccountLogin,
  checkBackendHealth,
  clearAllUserDataStorage,
  setStoredAccountSession
} from '../utils/apiClient';
import { normalizeEmail, normalizePhone } from '../utils/dailyReportFormatter';

const AVATAR_COLORS = ['#ccff00', '#22d3ee', '#a855f7', '#fb923c', '#f43f5e', '#10b981'];

export default function AuthGateScreen({
  onAuthenticated,
  onOpenMobileModal
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [gmail, setGmail] = useState('');
  const [phone, setPhone] = useState('');
  const [passcode, setPasscode] = useState('');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('lean_bulk');
  const [unitSystem, setUnitSystem] = useState('metric');
  const [heightCm, setHeightCm] = useState('175');
  const [weightKg, setWeightKg] = useState('70');
  const [targetWeightKg, setTargetWeightKg] = useState('72');
  const [avatarColor, setAvatarColor] = useState('#ccff00');

  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cloudOnline, setCloudOnline] = useState(null);

  useEffect(() => {
    let active = true;
    checkBackendHealth().then((res) => {
      if (active) setCloudOnline(Boolean(res && res.status === 'ok'));
    });
    return () => { active = false; };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanGmail = normalizeEmail(gmail);
    const cleanPhone = normalizePhone(phone);

    if (mode === 'register') {
      if (!cleanGmail) {
        setErrorMsg('Please enter a valid Gmail address (e.g. name@gmail.com). Every profile must be connected to Gmail.');
        return;
      }
      if (!name.trim()) {
        setErrorMsg('Please enter your profile name.');
        return;
      }
    } else if (!cleanGmail && !cleanPhone) {
      setErrorMsg('Enter the Gmail address (or linked mobile number) for your profile.');
      return;
    }

    if (phone.trim() && !cleanPhone) {
      setErrorMsg('Invalid mobile number format (use 8-15 digits, e.g. +919876543210).');
      return;
    }

    if (!passcode || passcode.trim().length < 4) {
      setErrorMsg('Passcode must be at least 4 characters.');
      return;
    }

    setIsBusy(true);
    try {
      const res = await apiAccountLogin({
        mode,
        gmail: cleanGmail,
        phone: cleanPhone,
        passcode: passcode.trim(),
        name: name.trim(),
        goal,
        unitSystem,
        heightCm: parseFloat(heightCm) || 175,
        weightKg: parseFloat(weightKg) || 70,
        targetWeightKg: parseFloat(targetWeightKg) || parseFloat(weightKg) || 70,
        avatarColor
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Authentication failed. Check your details and try again.');
        return;
      }

      clearAllUserDataStorage({ clearSession: false });
      const nextSession = {
        token: res.data.token,
        account: res.data.account
      };
      setStoredAccountSession(nextSession);
      onAuthenticated?.(nextSession, res.data.database);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090a0d] text-slate-100 flex flex-col items-center justify-center px-4 py-6 font-['Plus_Jakarta_Sans',sans-serif]">
      <div className="w-full max-w-md space-y-4">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-7 h-7 text-[#ccff00]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M4 4h16l-7 16h-4l5-12H4V4z" />
            </svg>
            <div>
              <span className="text-2xl font-black tracking-widest text-white uppercase">
                TRIBE
              </span>
              <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
                Private Gmail-Connected Cloud Profiles
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenMobileModal && (
              <button
                type="button"
                onClick={onOpenMobileModal}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#13161f] hover:bg-[#1a1e2b] border border-[#232733] text-[#ccff00] text-[11px] font-condensed font-black uppercase tracking-wider"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>APK</span>
              </button>
            )}
            <span className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#12141c] border border-[#232734] text-[10px] font-mono text-slate-300">
              <Server className={`w-3 h-3 ${cloudOnline === false ? 'text-rose-400' : 'text-[#ccff00]'}`} />
              <span>{cloudOnline === null ? 'Sync' : cloudOnline ? 'Online' : 'Offline'}</span>
            </span>
          </div>
        </div>

        {/* Auth Card */}
        <div className="rounded-3xl bg-[#0c0d12] border border-[#1e2230] p-5 shadow-2xl space-y-4">
          <div className="p-3 rounded-2xl bg-[#12141c] border border-[#232734] text-xs text-slate-300 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#ccff00] shrink-0 mt-0.5" />
            <span>
              Each profile is <strong className="text-white">strictly isolated and unlocked only via your connected Gmail</strong> &amp; passcode. Your changes only affect your own profile.
            </span>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#14161f] border border-[#232734]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-condensed font-black uppercase tracking-wider transition-all ${
                mode === 'login' ? 'bg-[#ccff00] text-black shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In (Gmail)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-condensed font-black uppercase tracking-wider transition-all ${
                mode === 'register' ? 'bg-[#ccff00] text-black shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Create New Profile
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 flex items-center gap-1">
                <Mail className="w-3 h-3 text-[#ccff00]" />
                {mode === 'register' ? 'Connected Gmail Address (Required)' : 'Connected Gmail (or Mobile)'}
              </label>
              <input
                type={mode === 'register' ? 'email' : 'text'}
                value={gmail}
                onChange={(e) => setGmail(e.target.value)}
                placeholder="athlete@gmail.com"
                required={mode === 'register'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-xs text-white focus:border-[#ccff00] focus:outline-none"
              />
            </div>

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 flex items-center gap-1">
                      <User className="w-3 h-3 text-[#ccff00]" /> Profile Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      required
                      className="w-full px-3 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-xs text-white focus:border-[#ccff00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-cyan-400" /> Mobile (Optional)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 9876543210"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1.5">Avatar Accent</label>
                  <div className="flex items-center gap-2">
                    {AVATAR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatarColor(c)}
                        className={`w-7 h-7 rounded-lg transition-transform ${
                          avatarColor === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Fitness Goal</label>
                    <select
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-xs text-white focus:border-[#ccff00] focus:outline-none"
                    >
                      <option value="lean_bulk">Lean Bulk (+300 kcal)</option>
                      <option value="maintain">Maintain / Recomp</option>
                      <option value="cut">Fat Loss (-500 kcal)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Units</label>
                    <select
                      value={unitSystem}
                      onChange={(e) => setUnitSystem(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-xs text-white focus:border-[#ccff00] focus:outline-none"
                    >
                      <option value="metric">Metric (kg / cm)</option>
                      <option value="imperial">Imperial (lbs / in)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Height (cm)</label>
                    <input
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Goal (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={targetWeightKg}
                      onChange={(e) => setTargetWeightKg(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {mode === 'login' && (
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-cyan-400" /> Or Mobile Number (If Already Linked)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional if Gmail entered above"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 flex items-center gap-1">
                <Lock className="w-3 h-3 text-[#ccff00]" /> Personal Passcode / PIN
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="4+ characters"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-3.5 rounded-2xl bg-[#ccff00] hover:bg-[#bcf000] disabled:opacity-60 text-black font-condensed font-black text-sm uppercase tracking-wider shadow-xl shadow-[#ccff00]/20 flex items-center justify-center gap-2 transition-all"
            >
              {isBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {isBusy
                  ? 'Unlocking Your Profile...'
                  : mode === 'register'
                  ? 'Create & Connect Gmail Profile'
                  : 'Sign In to My Profile'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
