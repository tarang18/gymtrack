import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  User,
  ChevronDown,
  Smartphone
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
import { normalizeEmail } from '../utils/dailyReportFormatter';
import {
  FlutterCard,
  AnimatedTribeLogo,
  GoogleGLogo,
  FLUTTER_SPRING
} from './MotionPrimitives';

export default function AuthGateScreen({
  onAuthenticated,
  onOpenMobileModal
}) {
  const [gmail, setGmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [showOptionalSetup, setShowOptionalSetup] = useState(false);
  const [name, setName] = useState('');
  const [weightKg, setWeightKg] = useState('70');
  const [goal, setGoal] = useState('maintain');

  const [isBusy, setIsBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cloudOffline, setCloudOffline] = useState(false);
  const [authConfig, setAuthConfig] = useState({
    googleEnabled: false,
    googleClientId: '',
    googleOAuthRedirectReady: false
  });
  const googleTokenClientRef = useRef(null);
  const gmailInputRef = useRef(null);

  const completeSessionLogin = (data) => {
    clearAllUserDataStorage({ clearSession: false });
    const nextSession = {
      token: data.token,
      account: data.account
    };
    setStoredAccountSession(nextSession);
    onAuthenticated?.(nextSession, data.database);
  };

  useEffect(() => {
    Promise.all([checkBackendHealth(), apiGetAuthConfig()]).then(([healthRes, cfgRes]) => {
      setCloudOffline(!(healthRes && healthRes.status === 'ok'));
      if (cfgRes?.ok && cfgRes.data) {
        setAuthConfig((prev) => ({ ...prev, ...cfgRes.data }));
      }
    });

    const handleTicket = async (ticket) => {
      if (!ticket) return;
      setGoogleBusy(true);
      setErrorMsg('');
      try {
        const res = await apiExchangeGoogleTicket(ticket);
        if (res.ok && res.data?.token) {
          completeSessionLogin(res.data);
        } else {
          setErrorMsg(res.error || 'Could not sign in with Google.');
        }
      } finally {
        setGoogleBusy(false);
      }
    };

    try {
      const params = new URLSearchParams(window.location.search);
      const ticket = params.get('googleTicket');
      const gErr = params.get('googleError');
      if (gErr) setErrorMsg(gErr);
      if (ticket || gErr) {
        params.delete('googleTicket');
        params.delete('googleError');
        const nextSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      }
      if (ticket) handleTicket(ticket);
    } catch {
      // Ignore query errors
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

  // Load Google Identity Services when live GOOGLE_CLIENT_ID is configured on backend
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
              const res = await apiGoogleLogin({ credential: response.credential, goal });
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
                setGoogleBusy(false);
                return;
              }
              setGoogleBusy(true);
              setErrorMsg('');
              try {
                const res = await apiGoogleLogin({ accessToken: tokenResp.access_token, goal });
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

        try {
          window.google.accounts.id.prompt();
        } catch {
          // Non-fatal One Tap suppression on cooldown
        }
      } catch {
        // Optional GIS load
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
      setErrorMsg('Google popup sign-in isn’t activated on the server yet. Enter your Gmail address and any 4+ character passcode right below to sign in or create your profile in 1 step.');
      gmailInputRef.current?.focus();
      return;
    }
    const isAndroidApp = Boolean(
      typeof window !== 'undefined' &&
        (window.TribeAndroidBridge || window.location.hostname === 'appassets.androidplatform.net')
    );

    if (isAndroidApp && authConfig.googleOAuthRedirectReady) {
      setGoogleBusy(true);
      window.location.href = getGoogleOAuthStartUrl({ platform: 'android', returnTo: 'tribe://auth' });
      return;
    }

    if (googleTokenClientRef.current) {
      setGoogleBusy(true);
      googleTokenClientRef.current.requestAccessToken({ prompt: 'select_account' });
      return;
    }

    if (authConfig.googleOAuthRedirectReady) {
      setGoogleBusy(true);
      window.location.href = getGoogleOAuthStartUrl({
        platform: 'web',
        returnTo: `${window.location.origin}${window.location.pathname}`
      });
    }
  };

  const handleContinueWithMail = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanGmail = normalizeEmail(gmail);
    if (!cleanGmail) {
      setErrorMsg('Enter a valid Gmail address (for example, name@gmail.com).');
      return;
    }
    if (!passcode || passcode.trim().length < 4) {
      setErrorMsg('Enter a passcode with at least 4 characters.');
      return;
    }

    setIsBusy(true);
    try {
      const res = await apiAccountLogin({
        mode: 'auto',
        gmail: cleanGmail,
        passcode: passcode.trim(),
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(showOptionalSetup ? { goal, weightKg: parseFloat(weightKg) || 70 } : {})
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Could not sign in. Please check your passcode.');
        return;
      }

      completeSessionLogin(res.data);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0c0e] text-slate-100 flex flex-col items-center justify-center px-5 py-8 font-['Plus_Jakarta_Sans',sans-serif]">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={FLUTTER_SPRING}
        className="w-full max-w-sm space-y-6"
      >
        {/* Clean Brand Intro */}
        <div className="flex flex-col items-start space-y-3">
          <AnimatedTribeLogo size="lg" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Welcome to TRIBE
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Log workouts, meals, and daily progress in one place.
            </p>
          </div>
        </div>

        {/* Auth Surface */}
        <FlutterCard interactive={false} className="p-5 space-y-4">
          <motion.button
            type="button"
            disabled={googleBusy}
            whileTap={{ scale: 0.98 }}
            onClick={handleGoogleContinue}
            className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            {googleBusy ? (
              <RefreshCw className="w-4 h-4 animate-spin text-slate-700" />
            ) : (
              <GoogleGLogo className="w-4 h-4 shrink-0" />
            )}
            <span>{googleBusy ? 'Signing in...' : 'Continue with Google'}</span>
          </motion.button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-xs text-slate-500">or continue with Gmail</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {cloudOffline && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs">
              Sync server appears unreachable right now.
            </div>
          )}

          <AnimatePresence mode="wait">
            {errorMsg && (
              <motion.div
                key="auth-err"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleContinueWithMail} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Gmail address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={gmailInputRef}
                  type="email"
                  autoComplete="email"
                  value={gmail}
                  onChange={(e) => setGmail(e.target.value)}
                  placeholder="you@gmail.com"
                  required
                  className="w-full pl-10 pr-3.5 py-3 rounded-2xl bg-[#1a1d23] border border-white/[0.07] text-sm text-white placeholder:text-slate-500 focus:border-[#C8F135] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Passcode
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="At least 4 characters"
                  required
                  className="w-full pl-10 pr-10 py-3 rounded-2xl bg-[#1a1d23] border border-white/[0.07] text-sm text-white placeholder:text-slate-500 focus:border-[#C8F135] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                  aria-label="Toggle passcode visibility"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowOptionalSetup((v) => !v)}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 transition-colors"
              >
                <span>Add name &amp; starting goal (optional)</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showOptionalSetup ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence initial={false}>
                {showOptionalSetup && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-3 grid grid-cols-2 gap-2.5">
                      <div className="col-span-2">
                        <div className="relative">
                          <User className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Display name"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#1a1d23] border border-white/[0.07] text-xs text-white placeholder:text-slate-500 focus:border-[#C8F135] focus:outline-none"
                          />
                        </div>
                      </div>
                      <input
                        type="number"
                        step="0.1"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        placeholder="Weight (kg)"
                        className="px-3 py-2.5 rounded-xl bg-[#1a1d23] border border-white/[0.07] text-xs text-white focus:border-[#C8F135] focus:outline-none"
                      />
                      <select
                        value={goal}
                        onChange={(e) => setGoal(e.target.value)}
                        className="px-2.5 py-2.5 rounded-xl bg-[#1a1d23] border border-white/[0.07] text-xs text-white focus:border-[#C8F135] focus:outline-none"
                      >
                        <option value="lean_bulk">Lean bulk</option>
                        <option value="maintain">Maintain</option>
                        <option value="cut">Fat loss</option>
                      </select>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <motion.button
              type="submit"
              disabled={isBusy}
              whileTap={{ scale: 0.98 }}
              className="w-full py-3.5 rounded-2xl bg-[#C8F135] hover:bg-[#d2f64d] disabled:opacity-60 text-black font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isBusy ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>
          </form>
        </FlutterCard>

        {/* Simple Human Footer */}
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>New accounts are created automatically.</span>
          {onOpenMobileModal && (
            <button
              type="button"
              onClick={onOpenMobileModal}
              className="flex items-center gap-1 text-slate-400 hover:text-white transition-colors"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android app</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
