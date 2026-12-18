import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Mail,
  Phone,
  Lock,
  ShieldCheck,
  Send,
  Calendar,
  Download,
  Copy,
  Check,
  LogOut,
  MessageCircle,
  MessageSquare,
  FileText,
  Archive,
  Webhook,
  ExternalLink,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import {
  apiAccountLogin,
  apiGetAccountSession,
  apiUpdateAccountContact,
  apiSaveDailyReport,
  apiSendDailyReport,
  setStoredAccountSession,
  clearStoredAccountSession,
  getStoredAccountSession
} from '../utils/apiClient';
import {
  buildDailyReport,
  buildDailyArchivesCsv,
  getTodayIsoDate,
  normalizeEmail,
  normalizePhone,
  phoneDigitsOnly
} from '../utils/dailyReportFormatter';

export default function AccountSyncModal({
  isOpen,
  onClose,
  initialTab = 'account', // 'account' | 'send' | 'vault'
  accountSession,
  onAccountSessionChange,
  onHydrateDatabaseFromAccount,
  currentSnapshot,
  dailyArchives = {},
  onUpsertDailyArchive
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [authMode, setAuthMode] = useState('auto'); // 'auto' | 'login' | 'register'
  const [gmailInput, setGmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [webhookInput, setWebhookInput] = useState('');
  const [autoDailySave, setAutoDailySave] = useState(true);
  const [autoDailyEmail, setAutoDailyEmail] = useState(true);

  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [capabilities, setCapabilities] = useState({
    serverEmailConfigured: false,
    serverSmsConfigured: false,
    serverWebhookConfigured: false
  });
  const [lastDelivery, setLastDelivery] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab || 'account');
    setErrorMsg('');
    setStatusMsg('');
    const acc = accountSession?.account;
    if (acc) {
      setGmailInput(acc.gmail || '');
      setPhoneInput(acc.phone || '');
      setNameInput(acc.name || '');
      setWebhookInput(acc.customWebhookUrl || '');
      setAutoDailySave(acc.autoDailySave !== false);
      setAutoDailyEmail(acc.autoDailyEmail !== false);
    }
    apiGetAccountSession().then((res) => {
      if (res?.ok && res.data?.capabilities) {
        setCapabilities(res.data.capabilities);
      }
    });
  }, [isOpen, initialTab, accountSession]);

  const activeAccount = accountSession?.account || null;

  const sortedArchivedDates = useMemo(() => {
    const keys = Object.keys(dailyArchives || {});
    const today = getTodayIsoDate();
    if (!keys.includes(today)) keys.push(today);
    return keys.sort((a, b) => String(b || '').localeCompare(String(a || '')));
  }, [dailyArchives]);

  const previewReport = useMemo(() => {
    const today = getTodayIsoDate();
    if (selectedDate !== today && dailyArchives?.[selectedDate]?.preciseText) {
      return dailyArchives[selectedDate];
    }
    return buildDailyReport(currentSnapshot, selectedDate, activeAccount || {});
  }, [selectedDate, dailyArchives, currentSnapshot, activeAccount]);

  const quickLinks = useMemo(() => {
    const cleanEmail = normalizeEmail(gmailInput || activeAccount?.gmail || '');
    const digits = phoneDigitsOnly(phoneInput || activeAccount?.phone || '');
    const subj = encodeURIComponent(previewReport.subject || `TRIBE Daily Report (${selectedDate})`);
    const body = encodeURIComponent(previewReport.preciseText || '');
    return {
      gmailComposeUrl: cleanEmail
        ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(cleanEmail)}&su=${subj}&body=${body}`
        : '',
      mailtoUrl: cleanEmail ? `mailto:${cleanEmail}?subject=${subj}&body=${body}` : '',
      whatsappUrl: digits ? `https://wa.me/${digits}?text=${body}` : '',
      smsUrl: digits ? `sms:${digits}?body=${body}` : ''
    };
  }, [gmailInput, phoneInput, activeAccount, previewReport, selectedDate]);

  if (!isOpen) return null;

  const handleLoginOrCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const gmail = normalizeEmail(gmailInput);
    const phone = normalizePhone(phoneInput);
    if (!gmail && !phone) {
      setErrorMsg('Enter a valid Gmail/email address or mobile number (8-15 digits).');
      return;
    }
    if (!passcodeInput || passcodeInput.trim().length < 4) {
      setErrorMsg('Enter a passcode (at least 4 characters) to lock and protect your logs.');
      return;
    }

    if (!normalizeEmail(gmailInput)) {
      setErrorMsg('A valid Gmail address is required on every profile.');
      return;
    }
    setIsBusy(true);
    try {
      const res = await apiAccountLogin({
        gmail,
        phone,
        passcode: passcodeInput.trim(),
        name: nameInput.trim(),
        mode: authMode,
        currentSnapshot
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not sign in right now.');
        return;
      }
      const nextSession = {
        token: res.data.token,
        account: res.data.account
      };
      setStoredAccountSession(nextSession);
      onAccountSessionChange?.(nextSession);
      if (res.data.capabilities) setCapabilities(res.data.capabilities);
      if (res.data.database) {
        onHydrateDatabaseFromAccount?.(res.data.database);
      }
      setPasscodeInput('');
      setStatusMsg(
        res.data.isNewAccount
          ? 'Account created & your fitness data is now saved under your Gmail/mobile cloud vault!'
          : 'Signed in! Loaded your saved cloud vault & daily archive.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateContact = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (!normalizeEmail(gmailInput)) {
      setErrorMsg('A valid Gmail address is required on every profile.');
      return;
    }
    setIsBusy(true);
    try {
      const res = await apiUpdateAccountContact({
        gmail: gmailInput.trim(),
        phone: phoneInput.trim(),
        name: nameInput.trim(),
        autoDailySave,
        autoDailyEmail,
        customWebhookUrl: webhookInput.trim()
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to update contact settings.');
        return;
      }
      const prev = getStoredAccountSession();
      const updated = { ...(prev || accountSession), account: res.data.account };
      setStoredAccountSession(updated);
      onAccountSessionChange?.(updated);
      setStatusMsg('Gmail, mobile number & daily save settings updated in cloud.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignOut = () => {
    clearStoredAccountSession();
    onAccountSessionChange?.(null);
    setPasscodeInput('');
    setLastDelivery(null);
    setStatusMsg('Signed out cleanly. Sign in with Gmail to access your profile.');
  };

  const handleSaveTodaySnapshot = async (dateToSave = selectedDate) => {
    setErrorMsg('');
    setStatusMsg('');
    if (!normalizeEmail(gmailInput)) {
      setErrorMsg('A valid Gmail address is required on every profile.');
      return;
    }
    setIsBusy(true);
    try {
      const built = buildDailyReport(currentSnapshot, dateToSave, activeAccount || {});
      onUpsertDailyArchive?.(dateToSave, built);
      const res = await apiSaveDailyReport({ date: dateToSave, snapshot: currentSnapshot });
      if (res.ok) {
        setStatusMsg(
          `Saved precise report for ${dateToSave} (${res.data.totalDaysArchived} total days in vault).`
        );
      } else {
        setStatusMsg(`Saved ${dateToSave} locally to your Daily Vault (cloud sync will retry when online).`);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleDispatchAndSave = async (channel, openLinkAfter) => {
    setErrorMsg('');
    setStatusMsg('');
    if (!normalizeEmail(gmailInput)) {
      setErrorMsg('A valid Gmail address is required on every profile.');
      return;
    }
    setIsBusy(true);
    try {
      const built = buildDailyReport(currentSnapshot, selectedDate, activeAccount || {
        gmail: gmailInput,
        phone: phoneInput
      });
      onUpsertDailyArchive?.(selectedDate, built);

      const res = await apiSendDailyReport({
        date: selectedDate,
        channel,
        gmail: gmailInput.trim() || activeAccount?.gmail || '',
        phone: phoneInput.trim() || activeAccount?.phone || '',
        customWebhookUrl: webhookInput.trim() || activeAccount?.customWebhookUrl || '',
        snapshot: currentSnapshot
      });

      if (res.ok) {
        setLastDelivery(res.data.delivery);
        const del = res.data.delivery;
        if (channel === 'gmail' && del.serverEmailSent) {
          setStatusMsg(`Email sent directly to ${gmailInput || activeAccount?.gmail} & archived for ${selectedDate}!`);
          return;
        }
        if (channel === 'mobile' && del.serverSmsSent) {
          setStatusMsg(`SMS sent directly to ${phoneInput || activeAccount?.phone} & archived for ${selectedDate}!`);
          return;
        }
        if (channel === 'webhook' && del.webhookSent) {
          setStatusMsg(`Report pushed to your webhook & archived for ${selectedDate}!`);
          return;
        }
        if (del.webhookError) {
          setErrorMsg(del.webhookError);
        }
      }

      if (openLinkAfter) {
        window.open(openLinkAfter, '_blank', 'noopener,noreferrer');
        setStatusMsg(
          `Daily log for ${selectedDate} saved to Vault and opened in your messaging/mail composer.`
        );
      } else {
        setStatusMsg(`Daily log for ${selectedDate} saved to Vault.`);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(previewReport.preciseText || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('Clipboard blocked by browser — use Download .txt below.');
    }
  };

  const handleDownloadTxt = (reportObj = previewReport) => {
    const blob = new Blob([reportObj.preciseText || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tribe_daily_report_${reportObj.date}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMsg(`Downloaded report for ${reportObj.date}.`);
  };

  const handleDownloadCsvHistory = () => {
    const combined = {
      ...dailyArchives,
      [getTodayIsoDate()]: buildDailyReport(currentSnapshot, getTodayIsoDate(), activeAccount || {})
    };
    const csv = buildDailyArchivesCsv(combined);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tribe_daily_history_${getTodayIsoDate()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${Object.keys(combined).length} day(s) to CSV.`);
  };

  const modal = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white border border-[#efe8dc] p-5 shadow-2xl space-y-4 max-h-[85dvh] overflow-y-auto no-scrollbar"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#efe8dc]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ff5a1f]/15 border border-[#ff5a1f]/30 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#ff5a1f]" />
            </div>
            <div>
              <h3 className="font-condensed font-black text-lg text-[#16151a] uppercase tracking-wider">
                Account &amp; Daily Vault
              </h3>
              <p className="text-[11px] font-mono text-[#8a8578] truncate max-w-[230px]">
                {activeAccount
                  ? activeAccount.gmail || activeAccount.phone
                  : 'Sign in with Gmail or Mobile Number'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
            aria-label="Close Account & Daily Vault"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Tab Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white border border-[#efe8dc]">
          {[
            { id: 'account', label: activeAccount ? 'Account' : 'Login / Link' },
            { id: 'send', label: 'Send Report' },
            { id: 'vault', label: `Vault (${Object.keys(dailyArchives || {}).length || 1})` }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setErrorMsg('');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-condensed font-black uppercase tracking-wider transition-all ${
                activeTab === t.id
                  ? 'bg-[#ff5a1f] text-white shadow'
                  : 'text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-600 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="p-3 rounded-2xl bg-[#ff5a1f]/15 border border-[#ff5a1f]/40 text-[#ff5a1f] text-xs font-semibold flex items-start gap-2">
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* TAB 1: GMAIL & MOBILE LOGIN / ACCOUNT SETTINGS */}
        {activeTab === 'account' && !activeAccount && (
          <form onSubmit={handleLoginOrCreate} className="space-y-3">
            <div className="p-3 rounded-2xl bg-white border border-[#efe8dc] text-[11px] text-[#4a463d] leading-relaxed">
              Sign in or create your private cloud vault using your <strong className="text-[#ff5a1f]">Gmail</strong> and/or <strong className="text-[#ff5a1f]">Mobile Number</strong>. All workouts, meals, weights, &amp; Watch logs are archived daily and accessible from any phone or browser.
            </div>

            <div className="flex gap-1.5 text-[10px] font-mono">
              {[
                { id: 'auto', label: 'Sign In / Auto-Create' },
                { id: 'login', label: 'Existing Login' },
                { id: 'register', label: 'New Account' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAuthMode(m.id)}
                  className={`flex-1 py-1.5 rounded-xl border font-bold transition-all ${
                    authMode === m.id
                      ? 'bg-[#faf5ee] border-[#ff5a1f]/60 text-[#ff5a1f]'
                      : 'bg-white border-[#efe8dc] text-[#8a8578]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1 flex items-center gap-1">
                <Mail className="w-3 h-3 text-[#ff5a1f]" /> Gmail / Email Address
              </label>
              <input
                type="email"
                value={gmailInput}
                onChange={(e) => setGmailInput(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1 flex items-center gap-1">
                <Phone className="w-3 h-3 text-[#ff5a1f]" /> Mobile Number (with country code)
              </label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Display Name</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#ff5a1f]" /> Vault PIN / Passcode
                </label>
                <input
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="4+ chars"
                  required
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-3 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] disabled:opacity-60 text-white font-condensed font-black text-sm uppercase tracking-wider shadow-lg shadow-[#ff5a1f]/20 flex items-center justify-center gap-2"
            >
              {isBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>{isBusy ? 'Connecting Vault...' : 'Sign In & Sync Cloud Vault'}</span>
            </button>
          </form>
        )}

        {activeTab === 'account' && activeAccount && (
          <form onSubmit={handleUpdateContact} className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-white border border-[#ff5a1f]/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase text-[#ff5a1f] font-bold">
                  Cloud Vault Connected
                </div>
                <div className="text-sm font-black text-[#16151a] truncate">{activeAccount.name}</div>
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-[#8a8578]">
                  <span className="truncate max-w-[140px]">ID: {activeAccount.id}</span>
                  <span>• Auto-Save {autoDailySave ? 'ON' : 'OFF'}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-2 rounded-xl bg-[#faf5ee] hover:bg-rose-500/20 text-[#4a463d] hover:text-rose-600 border border-[#efe8dc] text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Linked Gmail</label>
              <input
                type="email"
                value={gmailInput}
                onChange={(e) => setGmailInput(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Linked Mobile Number</label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1 flex items-center gap-1">
                <Webhook className="w-3 h-3 text-[#0e9f8f]" /> Auto-Delivery Webhook URL (Optional Zapier / Make / n8n)
              </label>
              <input
                type="url"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder="https://hook.make.com/..."
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>

            <label className="flex items-center justify-between p-3 rounded-2xl bg-white border border-[#efe8dc] cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#16151a]">Auto-Save Daily Summary</div>
                <div className="text-[10px] text-[#8a8578]">
                  Snapshots weight, macros, workouts &amp; steps every day on sync
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoDailySave}
                onChange={(e) => setAutoDailySave(e.target.checked)}
                className="w-4 h-4 accent-[#ff5a1f]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-2xl bg-white border border-[#efe8dc] cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#16151a]">Autonomous Daily Mail (9:00 PM)</div>
                <div className="text-[10px] text-[#8a8578]">
                  Automatically emails your daily report without asking
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoDailyEmail}
                onChange={(e) => setAutoDailyEmail(e.target.checked)}
                className="w-4 h-4 accent-[#ff5a1f]"
              />
            </label>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-xs uppercase tracking-wider"
            >
              {isBusy ? 'Saving...' : 'Save Contact & Delivery Preferences'}
            </button>
          </form>
        )}

        {/* TAB 2: PRECISE DAILY REPORT & SEND TO GMAIL / MOBILE */}
        {activeTab === 'send' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#4a463d] font-mono">
                <Calendar className="w-4 h-4 text-[#ff5a1f]" />
                <span>Report Date:</span>
              </div>
              <input
                type="date"
                value={selectedDate}
                max={getTodayIsoDate()}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#efe8dc] text-xs font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>

            {!activeAccount && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  value={gmailInput}
                  onChange={(e) => setGmailInput(e.target.value)}
                  placeholder="Recipient Gmail (optional)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[11px] text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                />
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Mobile +91... (optional)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-[11px] font-mono text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>
            )}

            {/* Structured Precise Preview */}
            <div className="rounded-2xl bg-[#faf5ee] border border-[#efe8dc] p-3 max-h-56 overflow-y-auto">
              <pre className="text-[11px] font-mono text-[#16151a] whitespace-pre-wrap leading-relaxed">
                {previewReport.preciseText}
              </pre>
            </div>

            {/* Primary Save Today to Cloud Vault */}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleSaveTodaySnapshot(selectedDate)}
              className="w-full py-2.5 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              <Archive className="w-4 h-4" />
              <span>Save Precise Log ({selectedDate}) to Daily Vault</span>
            </button>

            {/* Direct Send Channels */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!quickLinks.gmailComposeUrl || isBusy}
                onClick={() => handleDispatchAndSave('gmail', quickLinks.gmailComposeUrl)}
                className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#faf5ee] disabled:opacity-65 disabled:bg-[#f4eee4] disabled:text-[#8a8578] border border-[#efe8dc] text-[#16151a] text-xs font-bold flex items-center justify-center gap-1.5 leading-tight"
                title={quickLinks.gmailComposeUrl ? 'Save & open Gmail pre-filled' : 'Enter a Gmail address first'}
              >
                <Mail className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>Send to Gmail</span>
                {!capabilities.serverEmailConfigured && <ExternalLink className="w-3 h-3 text-[#8a8578] shrink-0" />}
              </button>

              <button
                type="button"
                disabled={!quickLinks.whatsappUrl || isBusy}
                onClick={() => handleDispatchAndSave('mobile', quickLinks.whatsappUrl)}
                className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#faf5ee] disabled:opacity-65 disabled:bg-[#f4eee4] disabled:text-[#8a8578] border border-[#efe8dc] text-[#16151a] text-xs font-bold flex items-center justify-center gap-1.5 leading-tight"
                title={quickLinks.whatsappUrl ? 'Save & open WhatsApp pre-filled' : 'Enter a mobile number first'}
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#0e9f8f] shrink-0" />
                <span>WhatsApp</span>
                <ExternalLink className="w-3 h-3 text-[#8a8578] shrink-0" />
              </button>

              <button
                type="button"
                disabled={!quickLinks.smsUrl || isBusy}
                onClick={() => handleDispatchAndSave('mobile', quickLinks.smsUrl)}
                className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#faf5ee] disabled:opacity-65 disabled:bg-[#f4eee4] disabled:text-[#8a8578] border border-[#efe8dc] text-[#16151a] text-xs font-bold flex items-center justify-center gap-1.5 leading-tight"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#0e9f8f] shrink-0" />
                <span>SMS Mobile</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#16151a] text-xs font-bold flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#ff5a1f]" /> : <Copy className="w-3.5 h-3.5 text-[#8a8578]" />}
                <span>{copied ? 'Copied!' : 'Copy Report'}</span>
              </button>
            </div>

            {quickLinks.mailtoUrl && (
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#8a8578] pt-1">
                <a
                  href={quickLinks.mailtoUrl}
                  onClick={() => handleSaveTodaySnapshot(selectedDate)}
                  className="text-[#0e9f8f] hover:underline flex items-center gap-1"
                >
                  <Send className="w-3 h-3" /> Open Default Mail App
                </a>
                <button
                  type="button"
                  onClick={() => handleDownloadTxt(previewReport)}
                  className="text-[#ff5a1f] hover:underline flex items-center gap-1"
                >
                  <FileText className="w-3 h-3" /> Download .txt
                </button>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-[#faf5ee] border border-[#efe8dc] flex items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0">
                <div className="font-bold text-[#16151a]">
                  Autonomous Daily Email: {autoDailyEmail ? 'Enabled (9:00 PM IST & Daily)' : 'Paused'}
                </div>
                <div className="text-[10px] font-mono text-[#8a8578] truncate">
                  {capabilities.serverEmailConfigured
                    ? `Active via cloud server (${capabilities.emailProvider || 'smtp'}) -> ${gmailInput || activeAccount?.gmail || 'your Gmail'}`
                    : 'Needs GMAIL_SMTP_USER + GMAIL_APP_PASSWORD (or RESEND_API_KEY) on cloud server env'}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase shrink-0 ${
                  capabilities.serverEmailConfigured
                    ? 'bg-[#0e9f8f]/15 text-[#0e9f8f]'
                    : 'bg-amber-500/15 text-amber-700'
                }`}
              >
                {capabilities.serverEmailConfigured ? 'Auto Active' : 'Setup Env'}
              </span>
            </div>

            {!capabilities.serverEmailConfigured && !capabilities.serverSmsConfigured && (
              <p className="text-[10px] font-mono text-[#8a8578] leading-relaxed pt-1 border-t border-[#efe8dc]">
                Note: Add <code className="text-[#4a463d]">GMAIL_SMTP_USER</code> + <code className="text-[#4a463d]">GMAIL_APP_PASSWORD</code> (or <code className="text-[#4a463d]">RESEND_API_KEY</code>) and <code className="text-[#4a463d]">CRON_SECRET</code> in your cloud server env so nightly reports land in your Gmail automatically.
              </p>
            )}
            {lastDelivery?.webhookSent && (
              <p className="text-[10px] font-mono text-[#ff5a1f]">
                Webhook delivery confirmed for {selectedDate}.
              </p>
            )}
          </div>
        )}

        {/* TAB 3: SAVED DAILY VAULT (ACCESSIBLE ANYTIME) */}
        {activeTab === 'vault' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#8a8578] font-mono">
                {sortedArchivedDates.length} saved day(s) available anytime
              </span>
              <button
                type="button"
                onClick={handleDownloadCsvHistory}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#ff5a1f] text-[11px] font-bold flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Export All CSV
              </button>
            </div>

            <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
              {sortedArchivedDates.map((dateStr) => {
                const isToday = dateStr === getTodayIsoDate();
                const entry =
                  isToday || !dailyArchives?.[dateStr]
                    ? buildDailyReport(currentSnapshot, dateStr, activeAccount || {})
                    : dailyArchives[dateStr];
                const st = entry?.structured || {};
                return (
                  <div
                    key={dateStr}
                    className="p-3 rounded-2xl bg-white border border-[#efe8dc] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-black text-[#16151a]">{dateStr}</span>
                        {isToday && (
                          <span className="px-1.5 py-0.5 rounded bg-[#ff5a1f]/15 text-[#ff5a1f] text-[9px] font-mono font-bold uppercase">
                            Live Today
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[#8a8578] mt-0.5 truncate">
                        {st.nutrition?.calories ?? 0} kcal · {st.nutrition?.protein ?? 0}g P ·{' '}
                        {st.workouts?.count ?? 0} workouts · {(st.activity?.steps ?? 0).toLocaleString()} steps
                        {st.body?.weightKg ? ` · ${st.body.weightKg}kg` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(dateStr);
                          setActiveTab('send');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#faf5ee] hover:bg-[#ff5a1f] text-[#16151a] hover:text-white text-[10px] font-condensed font-black uppercase transition-colors"
                      >
                        View / Send
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadTxt(entry)}
                        className="p-1.5 rounded-lg bg-white text-[#8a8578] hover:text-[#16151a] border border-[#efe8dc]"
                        title="Download .txt"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
