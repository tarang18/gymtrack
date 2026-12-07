import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  Smartphone, 
  Copy, 
  Check, 
  X, 
  ExternalLink, 
  Zap, 
  ShieldCheck, 
  Footprints,
  Share2
} from 'lucide-react';

export default function MobilePhoneConnectModal({
  isOpen,
  onClose,
  tunnelUrl = 'https://edward-wires-subscription-asking.trycloudflare.com'
}) {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  // Compute live active URL (prefer current public/hosted URL when deployed online)
  const isLocalHost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const activeUrl =
    typeof window !== 'undefined' && !isLocalHost
      ? `${window.location.origin}${window.location.pathname}`
      : tunnelUrl;

  useEffect(() => {
    if (!isOpen) return;

    // Generate crisp QR code
    QRCode.toDataURL(activeUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#ccff00' // Electric neon lime background with black modules for high-contrast scanning!
      },
      errorCorrectionLevel: 'M'
    })
      .then(url => setQrCodeDataUrl(url))
      .catch(err => console.error('Failed to generate QR code', err));
  }, [isOpen, activeUrl]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in select-none"
    >
      <div 
        onClick={e => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl relative text-center"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#14161f] border border-[#232734] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-[#ccff00]/15 border border-[#ccff00]/40 flex items-center justify-center text-[#ccff00] mb-3 shadow-lg shadow-[#ccff00]/20">
            <Smartphone className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h3 className="text-2xl font-condensed font-black text-white uppercase tracking-wider">
            Open On Mobile Phone
          </h3>
          <p className="text-xs text-[#8e95a5] mt-1 max-w-[260px]">
            Scan with your iPhone or Android camera to run the app with live pedometer step tracking!
          </p>
        </div>

        {/* High-Contrast QR Code Card */}
        <div className="my-5 p-4 rounded-3xl bg-[#14161f] border border-[#232734] flex flex-col items-center justify-center relative">
          <div className="relative p-2.5 bg-[#ccff00] rounded-2xl shadow-xl shadow-[#ccff00]/20">
            {qrCodeDataUrl ? (
              <img 
                src={qrCodeDataUrl} 
                alt="Scan to open on Mobile" 
                className="w-48 h-48 rounded-xl object-contain"
              />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-black font-mono text-xs">
                Generating QR...
              </div>
            )}
          </div>
          <span className="text-[10px] font-mono font-bold text-[#8e95a5] uppercase tracking-widest mt-2.5 flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-[#ccff00]" /> Instant Phone Camera Scan
          </span>
        </div>

        {/* Copy Link Button */}
        <div className="space-y-2">
          <button
            onClick={handleCopyLink}
            className="w-full py-3 rounded-2xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] hover:border-[#ccff00]/60 text-white font-mono text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#ccff00] stroke-[3]" />
                <span className="text-[#ccff00]">Link Copied to Clipboard!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#ccff00]" />
                <span className="truncate max-w-[210px]">{activeUrl}</span>
              </>
            )}
          </button>

          {/* Quick instructions pill */}
          <div className="p-3 rounded-2xl bg-[#14161f]/60 border border-[#232734] text-left text-[11px] text-[#8e95a5] space-y-1.5">
            <div className="flex items-center gap-1.5 text-white font-bold uppercase tracking-wider text-[10px] font-mono">
              <Share2 className="w-3 h-3 text-[#ccff00]" /> Install as Native Phone App:
            </div>
            <p className="leading-tight">
              • <strong className="text-slate-200">iPhone (Safari):</strong> Tap Share icon → tap <span className="text-[#ccff00]">"Add to Home Screen"</span>
            </p>
            <p className="leading-tight">
              • <strong className="text-slate-200">Android (Chrome):</strong> Tap 3 dots menu → tap <span className="text-[#ccff00]">"Install App"</span>
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
