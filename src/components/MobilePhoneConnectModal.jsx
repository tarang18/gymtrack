import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Smartphone,
  Copy,
  Check,
  X,
  Zap,
  Share2,
  Download
} from 'lucide-react';

const ANDROID_APK_URL =
  'https://github.com/tarang18/gymtrack/releases/download/android-latest/tribe-gymtrack-android.apk';

export default function MobilePhoneConnectModal({
  isOpen,
  onClose,
  tunnelUrl = 'https://tarang18.github.io/gymtrack/'
}) {
  const [qrMode, setQrMode] = useState('apk'); // 'apk' | 'web'
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const isNativeAndroid =
    typeof window !== 'undefined' && Boolean(window.TribeAndroidBridge);

  // Compute live active URL (prefer current public/hosted URL when deployed online)
  const isLocalHost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const webUrl =
    typeof window !== 'undefined' && !isLocalHost && window.location.hostname !== 'appassets.androidplatform.net'
      ? `${window.location.origin}${window.location.pathname}`
      : tunnelUrl;

  const activeUrl = qrMode === 'apk' && !isNativeAndroid ? ANDROID_APK_URL : webUrl;

  useEffect(() => {
    if (!isOpen) return;

    QRCode.toDataURL(activeUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#ff5a1f'
      },
      errorCorrectionLevel: 'M'
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error('Failed to generate QR code', err));
  }, [isOpen, activeUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const modal = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white border border-[#efe8dc] p-6 shadow-2xl relative text-center max-h-[85dvh] overflow-y-auto no-scrollbar"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close mobile connect modal"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-[#ff5a1f]/15 border border-[#ff5a1f]/40 flex items-center justify-center text-[#ff5a1f] mb-3 shadow-lg shadow-[#ff5a1f]/20">
            <Smartphone className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h3 className="text-2xl font-condensed font-black text-[#16151a] uppercase tracking-wider">
            Get Mobile App
          </h3>
          <p className="text-xs text-[#8a8578] mt-1 max-w-[270px]">
            Download the OnePlus / Android APK with Health Connect step sync, or open the live PWA.
          </p>
        </div>

        {/* Mode Toggle (Android APK QR vs Live Web App QR) */}
        {!isNativeAndroid && (
          <div className="mt-4 grid grid-cols-2 gap-1.5 bg-white p-1 rounded-2xl border border-[#efe8dc]">
            <button
              type="button"
              onClick={() => setQrMode('apk')}
              className={`py-2 rounded-xl text-[11px] font-condensed font-black uppercase tracking-wider transition-all ${
                qrMode === 'apk'
                  ? 'bg-[#ff5a1f] text-white shadow-md'
                  : 'text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              Android APK
            </button>
            <button
              type="button"
              onClick={() => setQrMode('web')}
              className={`py-2 rounded-xl text-[11px] font-condensed font-black uppercase tracking-wider transition-all ${
                qrMode === 'web'
                  ? 'bg-[#ff5a1f] text-white shadow-md'
                  : 'text-[#8a8578] hover:text-[#16151a]'
              }`}
            >
              Web App (PWA)
            </button>
          </div>
        )}

        {/* High-Contrast QR Code Card */}
        <div className="my-4 p-4 rounded-3xl bg-white border border-[#efe8dc] flex flex-col items-center justify-center relative">
          <div className="relative p-2.5 bg-[#ff5a1f] rounded-2xl shadow-xl shadow-[#ff5a1f]/20">
            {qrCodeDataUrl ? (
              <img
                src={qrCodeDataUrl}
                alt="Scan on Phone"
                className="w-44 h-44 rounded-xl object-contain"
              />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-black font-mono text-xs">
                Generating QR...
              </div>
            )}
          </div>
          <span className="text-[10px] font-mono font-bold text-[#8a8578] uppercase tracking-widest mt-2.5 flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-[#ff5a1f]" />
            {qrMode === 'apk' && !isNativeAndroid ? 'Scan to Download Android APK' : 'Scan to Open Web App'}
          </span>
        </div>

        {/* Direct Android APK Download CTA + Copy Link */}
        <div className="space-y-2.5">
          {!isNativeAndroid && (
            <a
              href={ANDROID_APK_URL}
              target="_blank"
              rel="noopener noreferrer"
              download="tribe-gymtrack-android.apk"
              className="w-full py-3.5 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] active:scale-[0.98] text-white font-condensed font-black text-sm uppercase tracking-wider shadow-lg shadow-[#ff5a1f]/25 flex items-center justify-center gap-2 transition-all"
            >
              <Download className="w-4 h-4 stroke-[3]" />
              <span>Download Final APK (v1.5.0)</span>
            </a>
          )}

          <button
            onClick={handleCopyLink}
            className="w-full py-3 rounded-2xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] hover:border-[#ff5a1f]/60 text-[#16151a] font-mono text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#ff5a1f] stroke-[3]" />
                <span className="text-[#ff5a1f]">Link Copied to Clipboard!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#ff5a1f] shrink-0" />
                <span className="truncate max-w-[230px]">{activeUrl}</span>
              </>
            )}
          </button>

          {/* Install instructions */}
          <div className="p-3 rounded-2xl bg-[#faf5ee] border border-[#efe8dc] text-left text-[11px] text-[#8a8578] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#16151a] font-bold uppercase tracking-wider text-[10px] font-mono">
              <Share2 className="w-3 h-3 text-[#ff5a1f]" /> Install on Your Phone:
            </div>
            <p className="leading-tight">
              • <strong className="text-[#16151a]">OnePlus / Android APK:</strong> Tap <span className="text-[#ff5a1f]">Download Android APK</span> above, open file, allow install &amp; grant Health Connect access.
            </p>
            <p className="leading-tight">
              • <strong className="text-[#16151a]">iPhone / Browser PWA:</strong> Share → <span className="text-[#ff5a1f]">&quot;Add to Home Screen&quot;</span> (Chrome ⋮ → Install App).
            </p>
            <p className="leading-tight pt-1 border-t border-[#efe8dc]">
              • <strong className="text-[#16151a]">Online Cloud Sync:</strong> Connected live to <span className="text-[#ff5a1f] font-mono">gymtrack-tribe.vercel.app</span> — all workouts, Spotify, Apple Watch &amp; nutrition changes persist across devices.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
