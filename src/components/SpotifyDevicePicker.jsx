import React, { useState } from 'react';
import {
  Smartphone,
  Laptop,
  Tv,
  Speaker,
  RefreshCw,
  Check,
  ExternalLink,
  Volume2,
  X
} from 'lucide-react';
import {
  getSpotifyDeviceCategory,
  isSpotifyDeviceActive,
  wakeNativeSpotifyDevice
} from '../utils/spotifyControls';

function DeviceIcon({ device, className = 'w-4 h-4' }) {
  const cat = getSpotifyDeviceCategory(device);
  if (cat === 'smartphone') return <Smartphone className={className} />;
  if (cat === 'computer') return <Laptop className={className} />;
  if (cat === 'tv') return <Tv className={className} />;
  return <Speaker className={className} />;
}

export default function SpotifyDevicePicker({
  devices = [],
  spotifyState,
  onSelectDevice,
  onRefreshDevices,
  onClose,
  busyDeviceId = null,
  isRefreshing = false,
  align = 'right',
  placement = 'bottom'
}) {
  const [localError, setLocalError] = useState('');
  const list = Array.isArray(devices) ? devices : [];
  const positionClass = placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';
  const alignClass = align === 'left' ? 'left-0' : 'right-0';

  const handleSelect = async (dev) => {
    setLocalError('');
    const result = await onSelectDevice?.(dev);
    if (result && result.ok === false && result.error) {
      setLocalError(result.error);
    } else {
      onClose?.();
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`absolute ${positionClass} ${alignClass} z-[60] w-72 max-w-[88vw] rounded-2xl border border-[#2a2832] bg-[#16151a] text-white shadow-[0_18px_45px_rgba(0,0,0,0.45)] p-3`}
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#1DB954] font-bold">
            Spotify Connect
          </p>
          <p className="text-[11px] text-white/60">Choose playback device</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setLocalError('');
              onRefreshDevices?.();
            }}
            disabled={isRefreshing}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            title="Refresh devices"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#1DB954]' : ''}`} />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close device picker"
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
              title="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {localError && (
        <div className="mb-2 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200 leading-snug">
          {localError}
        </div>
      )}

      {list.length > 0 ? (
        <div className="space-y-1.5 max-h-52 overflow-y-auto no-scrollbar pr-0.5">
          {list.map((d) => {
            const active = isSpotifyDeviceActive(d);
            const isBusy = busyDeviceId === d.id;
            return (
              <button
                key={d.id || d.name}
                type="button"
                disabled={d.isRestricted || isBusy}
                onClick={() => handleSelect(d)}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all ${
                  active
                    ? 'bg-[#1DB954]/20 border border-[#1DB954]/60 text-white'
                    : 'bg-white/5 hover:bg-white/10 border border-transparent text-white/85'
                } ${d.isRestricted ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      active ? 'bg-[#1DB954] text-[#0b2916]' : 'bg-white/10 text-white/75'
                    }`}
                  >
                    <DeviceIcon device={d} className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{d.name || 'Spotify Device'}</p>
                    <p className="text-[10px] font-mono text-white/55 flex items-center gap-1.5">
                      <span>{d.type || 'Device'}</span>
                      {typeof d.volumePercent === 'number' && (
                        <span className="inline-flex items-center gap-0.5">
                          <Volume2 className="w-2.5 h-2.5" />
                          {d.volumePercent}%
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[10px] font-mono font-bold">
                  {isBusy ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#1DB954]" />
                  ) : active ? (
                    <span className="inline-flex items-center gap-1 text-[#1DB954]">
                      <Check className="w-3.5 h-3.5" />
                      Active
                    </span>
                  ) : (
                    <span className="text-white/50">Use</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center space-y-2">
          <p className="text-xs font-semibold text-white/85">No active Spotify devices spotted yet</p>
          <p className="text-[11px] text-white/55 leading-snug">
            Open Spotify on your phone, PC, or speaker for 2 seconds, then tap Refresh.
          </p>
        </div>
      )}

      <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            wakeNativeSpotifyDevice(spotifyState);
            setTimeout(() => onRefreshDevices?.(), 1500);
          }}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#1DB954] text-[#071f10] font-bold text-[11px] hover:brightness-105 transition"
        >
          <ExternalLink className="w-3 h-3" />
          Open Spotify App
        </button>
      </div>
    </div>
  );
}
