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
  Smartphone,
  Sun,
  Moon
} from 'lucide-react';
import { useAppTheme } from '../utils/theme';
import {
  apiAccountLogin,
  apiGetAuthConfig,
  apiGoogleLogin,
  apiExchangeGoogleTicket,
  apiPollGoogleHandoff,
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
import { showSunriseToast } from '../utils/celebrate';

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
  const consumedTicketsRef = useRef(new Set());
  const activeHandoffRef = useRef('');
  const handoffTimerRef = useRef(null);
  const handleTicketRef = useRef(null);
  const { isDark, isAuto, toggleTheme, enableAutoTheme } = useAppTheme();

  const stopHandoffPolling = () => {
    activeHandoffRef.current = '';
    if (handoffTimerRef.current) {
      clearInterval(handoffTimerRef.current);
      handoffTimerRef.current = null;
    }
    try {
      sessionStorage.removeItem('tribe_pending_google_handoff');
    } catch {
      // Ignore storage errors
    }
  };

  const pollPendingHandoff = async () => {
    const hId = activeHandoffRef.current;
    if (!hId) return;
    try {
      const res = await apiPollGoogleHandoff(hId);
      if (!res?.ok || !res.data) return;
      if (res.data.status === 'ready' && res.data.ticket) {
        stopHandoffPolling();
        handleTicketRef.current?.(res.data.ticket);
      } else if (res.data.status === 'error' || res.data.status === 'expired') {
        stopHandoffPolling();
        setGoogleBusy(false);
        if (res.data.error) setErrorMsg(res.data.error);
      }
    } catch {
      // Ignore transient network errors while user completes OAuth in browser
    }
  };

  const startHandoffPolling = (handoffId) => {
    stopHandoffPolling();
    if (!handoffId) return;
    activeHandoffRef.current = handoffId;
    try {
      sessionStorage.setItem('tribe_pending_google_handoff', handoffId);
    } catch {
      // Ignore storage errors
    }
    const startedAt = Date.now();
    handoffTimerRef.current = setInterval(() => {
      if (Date.now() - startedAt > 3 * 60 * 1000) {
        stopHandoffPolling();
        setGoogleBusy(false);
        return;
      }
      pollPendingHandoff();
    }, 1800);
  };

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
      if (!ticket || consumedTicketsRef.current.has(ticket)) return;
      stopHandoffPolling();
      consumedTicketsRef.current.add(ticket);
      setGoogleBusy(true);
      setErrorMsg('');
      try {
        let res = await apiExchangeGoogleTicket(ticket);
        if (!res.ok && res.status === 0) {
          await new Promise((r) => setTimeout(r, 600));
          res = await apiExchangeGoogleTicket(ticket);
        }
        if (res.ok && res.data?.token) {
          completeSessionLogin(res.data);
        } else {
          setErrorMsg(res.error || 'Could not finish Google sign-in. Please tap Continue with Google again.');
        }
      } finally {
        setGoogleBusy(false);
      }
    };
    handleTicketRef.current = handleTicket;

    try {
      const savedHandoff = sessionStorage.getItem('tribe_pending_google_handoff');
      if (savedHandoff) {
        startHandoffPolling(savedHandoff);
        pollPendingHandoff();
      }
    } catch {
      // Ignore storage errors
    }

    const consumeBufferedOAuth = () => {
      const pending = typeof window !== 'undefined' ? window.__tribePendingOAuth : null;
      if (!pending) return;
      if (pending.googleError) {
        setErrorMsg(pending.googleError);
        setGoogleBusy(false);
        pending.googleError = null;
      }
      if (pending.googleTicket) {
        const t = pending.googleTicket;
        pending.googleTicket = null;
        handleTicket(t);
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

    consumeBufferedOAuth();

    const onAndroidTicket = (ev) => {
      const t = ev?.detail?.ticket;
      const err = ev?.detail?.error;
      if (typeof window !== 'undefined' && window.__tribePendingOAuth) {
        window.__tribePendingOAuth.googleTicket = null;
        window.__tribePendingOAuth.googleError = null;
      }
      if (err) {
        setErrorMsg(err);
        setGoogleBusy(false);
      }
      if (t) handleTicket(t);
    };

    let focusResetTimer = null;
    const onReturnFocus = () => {
      consumeBufferedOAuth();
      if (activeHandoffRef.current) {
        pollPendingHandoff();
      }
      if (focusResetTimer) clearTimeout(focusResetTimer);
      focusResetTimer = setTimeout(() => {
        if (consumedTicketsRef.current.size === 0 && !activeHandoffRef.current) {
          setGoogleBusy(false);
        }
      }, 2500);
    };

    window.addEventListener('tribe-oauth-ticket', onAndroidTicket);
    window.addEventListener('focus', onReturnFocus);
    document.addEventListener('visibilitychange', onReturnFocus);
    return () => {
      window.removeEventListener('tribe-oauth-ticket', onAndroidTicket);
      window.removeEventListener('focus', onReturnFocus);
      document.removeEventListener('visibilitychange', onReturnFocus);
      if (focusResetTimer) clearTimeout(focusResetTimer);
      if (handoffTimerRef.current) clearInterval(handoffTimerRef.current);
    };
  }, []);

  // Load Google Identity Services ONLY as fallback when OAuth 2.0 redirect isn't available (avoids mobile FedCM/One Tap hangs)
  useEffect(() => {
    if (!authConfig.googleEnabled || !authConfig.googleClientId || authConfig.googleOAuthRedirectReady) return;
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
            error_callback: () => {
              setGoogleBusy(false);
              if (authConfig.googleOAuthRedirectReady) {
                window.location.href = getGoogleOAuthStartUrl({
                  platform: 'web',
                  returnTo: `${window.location.origin}${window.location.pathname}`
                });
              }
            },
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
  }, [authConfig.googleEnabled, authConfig.googleClientId, authConfig.googleOAuthRedirectReady]);

  const handleGoogleContinue = () => {
    setErrorMsg('');
    if (!authConfig.googleEnabled && !authConfig.googleOAuthRedirectReady) {
      setErrorMsg('Google sign-in is unreachable right now. Enter your Gmail address and any 4+ character passcode below to sign in or create your profile.');
      gmailInputRef.current?.focus();
      return;
    }
    const isAndroidApp = Boolean(
      typeof window !== 'undefined' &&
        (window.TribeAndroidBridge || window.location.hostname === 'appassets.androidplatform.net')
    );

    if (isAndroidApp && authConfig.googleOAuthRedirectReady) {
      const handoffId = `h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      setGoogleBusy(true);
      startHandoffPolling(handoffId);
      window.location.href = getGoogleOAuthStartUrl({
        platform: 'android',
        returnTo: 'tribe://auth',
        handoff: handoffId
      });
      return;
    }

    // Full-page OAuth 2.0 Redirect works reliably across Mobile Chrome, PWAs, Safari & Desktop without popup blocking
    if (authConfig.googleOAuthRedirectReady) {
      setGoogleBusy(true);
      setTimeout(() => setGoogleBusy(false), 15000);
      window.location.href = getGoogleOAuthStartUrl({
        platform: 'web',
        returnTo: `${window.location.origin}${window.location.pathname}`
      });
      return;
    }

    if (googleTokenClientRef.current) {
      setGoogleBusy(true);
      googleTokenClientRef.current.requestAccessToken({ prompt: 'select_account' });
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
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(28px,env(safe-area-inset-bottom))] font-['Archivo',sans-serif] text-[#16151a]">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={FLUTTER_SPRING}
        className="w-full max-w-sm space-y-5"
      >
        {/* Sunrise / Night Ember Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AnimatedTribeLogo size="md" />
            <span className="font-black text-xl tracking-[-0.03em] text-[#16151a]">
              TRIBE<b className="text-[#ff5a1f]">.</b>ENERGY
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#faf5ee] border border-[#efe8dc] shadow-sm flex items-center justify-center text-[#16151a] transition-colors"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4 text-[#ffd23f]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={enableAutoTheme}
              title={isAuto ? 'Synced with phone Dark/Light theme' : 'Tap to auto-sync with phone theme'}
              className="sunrise-badge whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuto ? (isDark ? 'AUTO · NIGHT' : 'AUTO · DAY') : (isDark ? 'NIGHT EMBER' : 'SUNRISE')}
            </button>
          </div>
        </div>

        <div className="pt-1">
          <h1 className="font-black text-[38px] leading-[0.98] tracking-[-0.03em] uppercase text-[#16151a]">
            Move hard,<br />
            <span className="text-[#ff5a1f]">track clean.</span>
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8a8578] font-bold mt-2">
            Workouts · Macros · Watch Sync · Isolated Gmail Vault
          </p>
        </div>

        {/* Auth Surface */}
        <FlutterCard interactive={false} className="p-5 space-y-4">
          <motion.button
            type="button"
            disabled={googleBusy}
            whileTap={{ scale: 0.98 }}
            onClick={handleGoogleContinue}
            className="w-full py-3 px-4 rounded-full bg-white hover:bg-[#faf5ee] border-2 border-[#e8e0d2] shadow-[0_3px_0_#e8e0d2] text-[#16151a] font-extrabold text-sm flex items-center justify-center gap-2.5 transition-all disabled:opacity-60"
          >
            {googleBusy ? (
              <RefreshCw className="w-4 h-4 animate-spin text-[#ff5a1f]" />
            ) : (
              <GoogleGLogo className="w-4 h-4 shrink-0" />
            )}
            <span>{googleBusy ? 'Signing in...' : 'Continue with Google'}</span>
          </motion.button>
          {googleBusy && (
            <button
              type="button"
              onClick={() => {
                stopHandoffPolling();
                setGoogleBusy(false);
              }}
              className="w-full text-center text-[11px] font-mono text-[#8a8578] hover:text-[#ff5a1f] underline"
            >
              Taking too long? Tap to cancel &amp; retry
            </button>
          )}

          <div className="flex items-center gap-3">
            <div className="h-[2px] flex-1 border-b-2 border-dashed border-[#efe8dc]" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#8a8578] font-bold">
              or sign in with Gmail
            </span>
            <div className="h-[2px] flex-1 border-b-2 border-dashed border-[#efe8dc]" />
          </div>

          {cloudOffline && (
            <div className="p-3 rounded-2xl bg-[#ffd23f]/25 border border-[#ffd23f] text-[#16151a] text-xs font-medium">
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
                className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleContinueWithMail} className="space-y-3.5">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider font-bold text-[#8a8578] mb-1.5">
                Gmail address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8a8578] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={gmailInputRef}
                  type="email"
                  autoComplete="email"
                  value={gmail}
                  onChange={(e) => setGmail(e.target.value)}
                  placeholder="you@gmail.com"
                  required
                  className="w-full pl-10 pr-3.5 py-3 rounded-2xl bg-[#faf5ee] border-2 border-[#e8e0d2] text-sm font-medium text-[#16151a] placeholder:text-[#8a8578]/70 focus:border-[#ff5a1f] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider font-bold text-[#8a8578] mb-1.5">
                Passcode
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8a8578] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="At least 4 characters"
                  required
                  className="w-full pl-10 pr-10 py-3 rounded-2xl bg-[#faf5ee] border-2 border-[#e8e0d2] text-sm font-medium text-[#16151a] placeholder:text-[#8a8578]/70 focus:border-[#ff5a1f] focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8a8578] hover:text-[#16151a] p-1"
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
                className="text-xs font-bold text-[#8a8578] hover:text-[#16151a] flex items-center gap-1 transition-colors"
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
                          <User className="w-3.5 h-3.5 text-[#8a8578] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Display name"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#faf5ee] border-2 border-[#e8e0d2] text-xs font-medium text-[#16151a] placeholder:text-[#8a8578]/70 focus:border-[#ff5a1f] focus:outline-none"
                          />
                        </div>
                      </div>
                      <input
                        type="number"
                        step="0.1"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        placeholder="Weight (kg)"
                        className="px-3 py-2.5 rounded-xl bg-[#faf5ee] border-2 border-[#e8e0d2] text-xs font-mono font-bold text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                      />
                      <select
                        value={goal}
                        onChange={(e) => setGoal(e.target.value)}
                        className="px-2.5 py-2.5 rounded-xl bg-[#faf5ee] border-2 border-[#e8e0d2] text-xs font-bold text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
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
              className="sunrise-btn w-full py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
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
        <div className="flex items-center justify-between text-xs text-[#8a8578] font-medium px-1">
          <span>New accounts are created automatically.</span>
          {onOpenMobileModal && (
            <button
              type="button"
              onClick={onOpenMobileModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#16151a] text-white font-mono text-[10px] font-bold"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#ffd23f]" />
              <span>Android APK</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
