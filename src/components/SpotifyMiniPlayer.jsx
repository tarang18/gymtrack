import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Speaker,
  Smartphone,
  Laptop,
  Tv,
  ChevronUp,
  ChevronDown,
  Music,
  RefreshCw
} from 'lucide-react';
import SpotifyDevicePicker from './SpotifyDevicePicker';
import {
  SPOTIFY_TOKEN_KEY,
  executeSpotifyPlaybackAction,
  getActiveSpotifyDevice,
  getSpotifyDeviceCategory,
  getSpotifyDeviceLabel,
  refreshSpotifyDevicesOnly
} from '../utils/spotifyControls';

function MiniDeviceIcon({ device, className = 'w-3.5 h-3.5' }) {
  const cat = getSpotifyDeviceCategory(device);
  if (cat === 'smartphone') return <Smartphone className={className} />;
  if (cat === 'computer') return <Laptop className={className} />;
  if (cat === 'tv') return <Tv className={className} />;
  return <Speaker className={className} />;
}

export default function SpotifyMiniPlayer({
  spotifyState,
  setSpotifyState,
  onOpenFullPlayer,
  onRefreshLive
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showDevices, setShowDevices] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [busyDeviceId, setBusyDeviceId] = useState(null);
  const [isRefreshingDevices, setIsRefreshingDevices] = useState(false);
  const [errorNote, setErrorNote] = useState('');
  const [liveProgressMs, setLiveProgressMs] = useState(spotifyState?.currentTrack?.progressMs || 0);

  const track = spotifyState?.currentTrack;
  const hasVisibleMusic = Boolean(spotifyState?.connected || track);

  useEffect(() => {
    setLiveProgressMs(track?.progressMs || 0);
  }, [track?.id, track?.progressMs]);

  useEffect(() => {
    if (!track?.isPlaying || !track?.durationMs) return;
    const id = setInterval(() => {
      setLiveProgressMs((prev) => Math.min(track.durationMs, prev + 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [track?.isPlaying, track?.durationMs]);

  if (!hasVisibleMusic) return null;

  const activeDevice = getActiveSpotifyDevice(spotifyState);
  const deviceLabel = getSpotifyDeviceLabel(spotifyState);
  const devices = Array.isArray(spotifyState?.devices) ? spotifyState.devices : [];
  const progressPct = track?.durationMs
    ? Math.min(100, Math.round((liveProgressMs / track.durationMs) * 100))
    : 0;

  const getPkceToken = async () => {
    try {
      const raw = localStorage.getItem(SPOTIFY_TOKEN_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.accessToken || null;
    } catch {
      return null;
    }
  };

  const runAction = async (action, payload = null, targetDeviceId = null) => {
    setErrorNote('');
    setBusyAction(action);
    if (action === 'transfer_device') setBusyDeviceId(targetDeviceId || payload);
    try {
      const result = await executeSpotifyPlaybackAction({
        action,
        payload,
        deviceId: targetDeviceId || activeDevice?.id || null,
        spotifyState,
        setSpotifyState,
        refreshLive: onRefreshLive,
        getPkceAccessToken: getPkceToken
      });
      if (!result?.ok) {
        if (result?.code === 'NO_ACTIVE_DEVICE') {
          setShowDevices(true);
        }
        if (result?.error) {
          setErrorNote(result.error);
        }
      }
      return result;
    } finally {
      setBusyAction('');
      setBusyDeviceId(null);
    }
  };

  const handleRefreshDevices = async () => {
    setIsRefreshingDevices(true);
    try {
      await refreshSpotifyDevicesOnly({ spotifyState, setSpotifyState });
    } finally {
      setIsRefreshingDevices(false);
    }
  };

  if (isCollapsed) {
    return (
      <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-3 z-40 pointer-events-none">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="pointer-events-auto flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-[#16151a] text-white border border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.35)] hover:border-[#1DB954]/60 transition-all"
        >
          <span className="w-6 h-6 rounded-full bg-[#1DB954] flex items-center justify-center text-[#071f10]">
            <Music className="w-3.5 h-3.5" />
          </span>
          <span className="text-[11px] font-bold max-w-[130px] truncate">
            {track?.title || 'Spotify Ready'}
          </span>
          <ChevronUp className="w-3.5 h-3.5 text-white/60" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 px-2.5 sm:px-3 pointer-events-none">
      <div className="max-w-md mx-auto pointer-events-auto relative">
        <div className="rounded-2xl bg-[#16151a]/95 backdrop-blur-md text-white border border-white/12 shadow-[0_14px_34px_rgba(0,0,0,0.34)] overflow-visible">
          {track?.durationMs > 0 && (
            <div className="h-[2.5px] w-full bg-white/10 rounded-t-2xl overflow-hidden">
              <div
                className="h-full bg-[#1DB954] transition-[width] duration-700"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-2.5 py-2">
            {/* Track Info & Jump to Full Player */}
            <button
              type="button"
              onClick={() => onOpenFullPlayer?.()}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
            >
              {track?.albumArt ? (
                <img
                  src={track.albumArt}
                  alt={track.title || 'Spotify track'}
                  className="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/10"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-[#1DB954]/20 border border-[#1DB954]/30 flex items-center justify-center shrink-0 text-[#1DB954]">
                  <Music className="w-4 h-4" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  {track?.title || 'Spotify Connected'}
                </p>
                <p className="text-[10.5px] text-white/65 truncate leading-tight mt-0.5">
                  {track?.artist || spotifyState?.spotifyProfile?.displayName || 'Tap Speaker to pick device'}
                </p>
                {deviceLabel && (
                  <p className="text-[9.5px] font-mono text-[#1DB954] truncate mt-0.5 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1DB954] inline-block" />
                    <span>{deviceLabel}</span>
                  </p>
                )}
              </div>
            </button>

            {/* Quick Controls + Device Selector */}
            <div className="flex items-center gap-1 shrink-0 relative">
              <button
                type="button"
                onClick={() => {
                  setShowDevices((v) => !v);
                  if (!showDevices) handleRefreshDevices();
                }}
                className={`p-2 rounded-xl transition-colors relative ${
                  showDevices || activeDevice
                    ? 'text-[#1DB954] bg-[#1DB954]/15 hover:bg-[#1DB954]/25'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
                title={deviceLabel ? `Playing on ${deviceLabel} — switch device` : 'Choose Spotify device'}
              >
                <MiniDeviceIcon device={activeDevice} className="w-4 h-4" />
                {devices.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#1DB954]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => runAction('previous')}
                disabled={Boolean(busyAction)}
                className="p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
                title="Previous track"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => runAction('toggle')}
                disabled={Boolean(busyAction)}
                className="w-8 h-8 rounded-full bg-[#1DB954] text-[#071f10] flex items-center justify-center hover:brightness-105 active:scale-95 transition-all shadow-sm disabled:opacity-60"
                title={track?.isPlaying ? 'Pause' : 'Play'}
              >
                {busyAction === 'toggle' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : track?.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => runAction('next')}
                disabled={Boolean(busyAction)}
                className="p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
                title="Next track"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDevices(false);
                  setIsCollapsed(true);
                }}
                className="p-1 rounded-lg text-white/45 hover:text-white hover:bg-white/10 transition-colors"
                title="Minimize mini-player"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {showDevices && (
                <SpotifyDevicePicker
                  devices={devices}
                  spotifyState={spotifyState}
                  busyDeviceId={busyDeviceId}
                  isRefreshing={isRefreshingDevices}
                  placement="top"
                  align="right"
                  onRefreshDevices={handleRefreshDevices}
                  onSelectDevice={(dev) => runAction('transfer_device', dev.id, dev.id)}
                  onClose={() => setShowDevices(false)}
                />
              )}
            </div>
          </div>

          {errorNote && (
            <div className="px-3 pb-2 text-[10.5px] text-amber-300 flex items-center justify-between gap-2">
              <span className="truncate">{errorNote}</span>
              <button
                type="button"
                onClick={() => setErrorNote('')}
                className="text-white/60 hover:text-white font-bold shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
