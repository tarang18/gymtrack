import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  Server,
  Copy,
  Check,
  ExternalLink,
  X
} from 'lucide-react';
import {
  apiAccountLogin,
  apiGetAuthConfig,
  apiGoogleLogin,
  apiExchangeGoogleTicket,
  getGoogleOAuthStartUrl,
  checkBackendHealth,
  clearAllUserDataStorage,
  setStoredAccountSession
} from '../utils/apiClient';
import { normalizeEmail, normalizePhone } from '../utils/dailyReportFormatter';
import {
  FlutterCard,
  InteractiveIconButton,
  AnimatedTribeLogo,
  AnimatedSparkIcon,
  GoogleGLogo,
  SpringPillTabs,
  FlutterBottomSheet,
  FLUTTER_SPRING
} from './MotionPrimitives';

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
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cloudOnline, setCloudOnline] = useState(null);
  const [authConfig, setAuthConfig] = useState({
    googleEnabled: false,
    googleClientId: '',
    googleOAuthRedirectReady: false,
    redirectUri: 'https://gymtrack-tribe.vercel.app/api/auth/google/callback',
    jsOrigin: 'https://tarang18.github.io'
  });
  const [showGoogleSetupSheet, setShowGoogleSetupSheet] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const googleTokenClientRef = useRef(null);

  const completeSessionLogin = (data) => {
    clearAllUserDataStorage({ clearSession: false });
    const nextSession = {
      token: data.token,
      account: data.account
    };
    setStoredAccountSession(nextSession);
    onAuthenticated?.(nextSession, data.database);
  };

  const loadConfigAndHealth = async () => {
    const [healthRes, cfgRes] = await Promise.all([
      checkBackendHealth(),
      apiGetAuthConfig()
    ]);
    setCloudOnline(Boolean(healthRes && healthRes.status === 'ok'));
    if (cfgRes?.ok && cfgRes.data) {
      setAuthConfig((prev) => ({ ...prev, ...cfgRes.data }));
    }
  };

  useEffect(() => {
    loadConfigAndHealth();

    // Handle Google OAuth return ticket on Web query string or Android deep link
    const handleTicket = async (ticket) => {
      if (!ticket) return;
      setGoogleBusy(true);
      setErrorMsg('');
      try {
        const res = await apiExchangeGoogleTicket(ticket);
        if (res.ok && res.data?.token) {
          completeSessionLogin(res.data);
        } else {
          setErrorMsg(res.error || 'Could not complete Google sign-in.');
        }
      } finally {
        setGoogleBusy(false);
      }
    };

    try {
      const params = new URLSearchParams(window.location.search);
      const ticket = params.get('googleTicket');
      const gErr = params.get('googleError');
      if (gErr) {
        setErrorMsg(gErr);
      }
      if (ticket || gErr) {
        params.delete('googleTicket');
        params.delete('googleError');
        const nextSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      }
      if (ticket) {
        handleTicket(ticket);
      }
    } catch {
      // Ignore malformed query string
    }

    const onAndroidTicket = (ev) => {
      const t = ev?.detail?.ticket;
      const err = ev?.detail?.error;
      if (err) setErrorMsg(err);
      if (t) handleTicket(t);
    };
    window.addEventListener('tribe-oauth-ticket', onAndroidTicket);
    return () => window.removeEventListener('tribe-oauth-ticket', onAndroidTicket);
  }, []);

  // Load Google Identity Services client on Web when GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (!authConfig.googleEnabled || !authConfig.googleClientId) return;
    if (typeof window === 'undefined') return;
    if (window.TribeAndroidBridge || window.location.hostname === 'appassets.androidplatform.net') return;

    const initGis = () => {
      try {
        if (!window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: authConfig.googleClientId,
          callback: async (response) => {
            if (!response?.credential) return;
            setGoogleBusy(true);
            setErrorMsg('');
            try {
              const res = await apiGoogleLogin({
                credential: response.credential,
                goal,
                avatarColor
              });
              if (res.ok && res.data?.token) {
                completeSessionLogin(res.data);
              } else {
                setErrorMsg(res.error || 'Google sign-in failed.');
              }
            } finally {
              setGoogleBusy(false);
            }
          }
        });

        if (window.google?.accounts?.oauth2) {
          googleTokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
            client_id: authConfig.googleClientId,
            scope: 'openid email profile',
            callback: async (tokenResp) => {
              if (!tokenResp?.access_token) {
                if (tokenResp?.error) setErrorMsg(`Google login cancelled (${tokenResp.error}).`);
                setGoogleBusy(false);
                return;
              }
              setGoogleBusy(true);
              setErrorMsg('');
              try {
                const res = await apiGoogleLogin({
                  accessToken: tokenResp.access_token,
                  goal,
                  avatarColor
                });
                if (res.ok && res.data?.token) {
                  completeSessionLogin(res.data);
                } else {
                  setErrorMsg(res.error || 'Google sign-in failed.');
                }
              } finally {
                setGoogleBusy(false);
              }
            }
          });
        }
      } catch {
        // GIS script initialization optional
      }
    };

    if (window.google?.accounts) {
      initGis();
      return;
    }

    const existingScript = document.getElementById('tribe-gis-script');
    if (existingScript) {
      existingScript.addEventListener('load', initGis);
      return () => existingScript.removeEventListener('load', initGis);
    }

    const script = document.createElement('script');
    script.id = 'tribe-gis-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGis;
    document.head.appendChild(script);
  }, [authConfig.googleEnabled, authConfig.googleClientId]);

  const handleGoogleContinue = () => {
    setErrorMsg('');
    if (!authConfig.googleEnabled) {
      setShowGoogleSetupSheet(true);
      return;
    }

    const isAndroidApp = Boolean(
      typeof window !== 'undefined' &&
        (window.TribeAndroidBridge || window.location.hostname === 'appassets.androidplatform.net')
    );

    if (isAndroidApp || authConfig.googleOAuthRedirectReady) {
      if (isAndroidApp || !googleTokenClientRef.current) {
        if (!authConfig.googleOAuthRedirectReady) {
          setShowGoogleSetupSheet(true);
          return;
        }
        setGoogleBusy(true);
        window.location.href = getGoogleOAuthStartUrl({
          platform: isAndroidApp ? 'android' : 'web',
          returnTo: isAndroidApp
            ? 'tribe://auth'
            : `${window.location.origin}${window.location.pathname}`
        });
        return;
      }
    }

    if (googleTokenClientRef.current) {
      setGoogleBusy(true);
      googleTokenClientRef.current.requestAccessToken({ prompt: 'select_account' });
      return;
    }

    setErrorMsg('Google Identity script is still loading. Try again in a moment.');
  };

  const handleCopy = (label, val) => {
    navigator.clipboard?.writeText(val);
    setCopiedField(label);
    setTimeout(() => setCopiedField(''), 2000);
  };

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

      completeSessionLogin(res.data);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#07080d] text-slate-100 flex flex-col items-center justify-center px-4 py-6 font-['Plus_Jakarta_Sans',sans-serif] overflow-hidden">
      {/* Ambient Flutter-style glowing mesh */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#ccff00]/10 blur-[110px] animate-float-ambient" />
        <div className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-cyan-500/10 blur-[120px] animate-float-ambient" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={FLUTTER_SPRING}
        className="relative z-10 w-full max-w-md space-y-4"
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AnimatedTribeLogo size="lg" />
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
              <InteractiveIconButton
                onClick={onOpenMobileModal}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#13161f] hover:bg-[#1a1e2b] border border-white/[0.08] text-[#ccff00] text-[11px] font-condensed font-black uppercase tracking-wider shadow-md"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>APK</span>
              </InteractiveIconButton>
            )}
            <span className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#12141c] border border-white/[0.08] text-[10px] font-mono text-slate-300">
              <span className={`w-1.5 h-1.5 rounded-full ${cloudOnline === false ? 'bg-rose-400' : 'bg-[#ccff00] animate-pulse'}`} />
              <span>{cloudOnline === null ? 'Sync' : cloudOnline ? 'Online' : 'Offline'}</span>
            </span>
          </div>
        </div>

        {/* Auth Card */}
        <FlutterCard interactive={false} className="p-5 space-y-4">
          {/* Direct Google Login Hero CTA */}
          <motion.button
            type="button"
            disabled={googleBusy}
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.975 }}
            onClick={handleGoogleContinue}
            className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm shadow-[0_8px_24px_rgba(255,255,255,0.12)] flex items-center justify-between gap-3 transition-colors disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              {googleBusy ? (
                <RefreshCw className="w-5 h-5 animate-spin text-slate-800" />
              ) : (
                <GoogleGLogo className="w-5 h-5 shrink-0" />
              )}
              <span>
                {googleBusy ? 'Connecting Google Account...' : 'Continue with Google'}
              </span>
            </span>
            <span
              className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full ${
                authConfig.googleEnabled
                  ? 'bg-emerald-500/15 text-emerald-700'
                  : 'bg-slate-900/10 text-slate-600'
              }`}
            >
              {authConfig.googleEnabled ? 'Instant Profile' : 'Setup Guide'}
            </span>
          </motion.button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500">
              Or Gmail &amp; Passcode
            </span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          <div className="p-3 rounded-2xl bg-[#12141c]/90 border border-white/[0.06] text-xs text-slate-300 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#ccff00] shrink-0 mt-0.5" />
            <span>
              Each profile is <strong className="text-white">strictly isolated and unlocked via your Google / Gmail identity</strong>. Your workouts and macros stay 100% private.
            </span>
          </div>

          {/* Animated Sliding Pill Mode Tabs */}
          <SpringPillTabs
            layoutId="authGateModePill"
            activeId={mode}
            onChange={(nextMode) => {
              setMode(nextMode);
              setErrorMsg('');
            }}
            tabs={[
              { id: 'login', label: 'Sign In (Gmail)' },
              { id: 'register', label: 'Create New Profile' }
            ]}
          />

          <AnimatePresence mode="wait">
            {errorMsg && (
              <motion.div
                key="auth-err"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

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
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#131620] border border-white/[0.08] text-xs text-white focus:border-[#ccff00] focus:outline-none transition-colors"
              />
            </div>

            <AnimatePresence mode="popLayout" initial={false}>
              {mode === 'register' ? (
                <motion.div
                  key="reg-fields"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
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
                        className="w-full px-3 py-2.5 rounded-xl bg-[#131620] border border-white/[0.08] text-xs text-white focus:border-[#ccff00] focus:outline-none"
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
                        className="w-full px-3 py-2.5 rounded-xl bg-[#131620] border border-white/[0.08] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1.5">Avatar Accent</label>
                    <div className="flex items-center gap-2">
                      {AVATAR_COLORS.map((c) => (
                        <motion.button
                          key={c}
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          onClick={() => setAvatarColor(c)}
                          className={`w-7 h-7 rounded-xl transition-transform ${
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
                        className="w-full px-3 py-2 rounded-xl bg-[#131620] border border-white/[0.08] text-xs text-white focus:border-[#ccff00] focus:outline-none"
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
                        className="w-full px-3 py-2 rounded-xl bg-[#131620] border border-white/[0.08] text-xs text-white focus:border-[#ccff00] focus:outline-none"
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
                        className="w-full px-2.5 py-2 rounded-xl bg-[#131620] border border-white/[0.08] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Weight (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#131620] border border-white/[0.08] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Goal (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={targetWeightKg}
                        onChange={(e) => setTargetWeightKg(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#131620] border border-white/[0.08] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                      />
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="login-fields"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-cyan-400" /> Or Mobile Number (If Already Linked)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Optional if Gmail entered above"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131620] border border-white/[0.08] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
                  />
                </motion.div>
              )}
            </AnimatePresence>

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
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#131620] border border-white/[0.08] text-xs font-mono text-white focus:border-[#ccff00] focus:outline-none"
              />
            </div>

            <motion.button
              type="submit"
              disabled={isBusy}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.975 }}
              className="w-full py-3.5 rounded-2xl bg-[#ccff00] hover:bg-[#bcf000] disabled:opacity-60 text-black font-condensed font-black text-sm uppercase tracking-wider shadow-xl shadow-[#ccff00]/20 flex items-center justify-center gap-2 transition-colors"
            >
              {isBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <AnimatedSparkIcon className="w-4 h-4" />}
              <span>
                {isBusy
                  ? 'Unlocking Your Profile...'
                  : mode === 'register'
                  ? 'Create & Connect Gmail Profile'
                  : 'Sign In to My Profile'}
              </span>
            </motion.button>
          </form>
        </FlutterCard>
      </motion.div>

      {/* Google OAuth Setup Guide Bottom Sheet */}
      <FlutterBottomSheet
        isOpen={showGoogleSetupSheet}
        onClose={() => setShowGoogleSetupSheet(false)}
      >
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <GoogleGLogo className="w-6 h-6" />
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wide">
                  Enable 1-Tap Google Sign-In
                </h3>
                <p className="text-[11px] text-slate-400">
                  Real OAuth configuration on your Vercel backend
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGoogleSetupSheet(false)}
              className="p-2 rounded-full bg-[#151822] text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#12141c] border border-white/[0.08] text-xs text-slate-300 space-y-2 leading-relaxed">
            <p>
              Real Google Sign-In uses your own <strong className="text-white">Google Cloud OAuth 2.0 Web Client</strong> so Google verifies your identity and automatically creates your isolated profile.
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-slate-300">
              <li>
                Open Google Cloud Console → <strong>APIs &amp; Services → Credentials → Create OAuth Client ID (Web application)</strong>.
              </li>
              <li>Paste the origin and redirect URI below.</li>
              <li>
                In Vercel (<code className="text-[#ccff00]">gymtrack-tribe</code> → Settings → Environment Variables), add{' '}
                <code className="text-[#ccff00]">GOOGLE_CLIENT_ID</code> and <code className="text-[#ccff00]">GOOGLE_CLIENT_SECRET</code>, then redeploy.
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            {[
              { label: 'Authorized JavaScript Origin', value: authConfig.jsOrigin || 'https://tarang18.github.io' },
              { label: 'Authorized Redirect URI', value: authConfig.redirectUri || 'https://gymtrack-tribe.vercel.app/api/auth/google/callback' }
            ].map((item) => (
              <div key={item.label} className="p-3 rounded-2xl bg-[#141720] border border-white/[0.08]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono uppercase text-slate-400">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.label, item.value)}
                    className="flex items-center gap-1 text-[10px] font-bold text-[#ccff00]"
                  >
                    {copiedField === item.label ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === item.label ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] font-mono text-white break-all">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://console.cloud.google.com/apis/credentials"
              target="_blank"
              rel="noreferrer"
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#151822] hover:bg-[#1b1f2d] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#ccff00]" />
              <span>Google Console</span>
            </a>
            <button
              type="button"
              onClick={async () => {
                await loadConfigAndHealth();
                setShowGoogleSetupSheet(false);
              }}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#ccff00] text-black font-condensed font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Recheck Backend</span>
            </button>
          </div>
        </div>
      </FlutterBottomSheet>
    </div>
  );
}
