import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import SpotifyDevicePicker from './SpotifyDevicePicker';
import {
  SPOTIFY_TOKEN_KEY,
  executeSpotifyPlaybackAction,
  getActiveSpotifyDevice,
  getSpotifyDeviceCategory,
  getSpotifyDeviceLabel,
  refreshSpotifyDevicesOnly,
  wakeNativeSpotifyDevice
} from '../utils/spotifyControls';
import { FLUTTER_SPRING } from './MotionPrimitives';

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
  const [errorCode, setErrorCode] = useState('');
  const [lastFailedAction, setLastFailedAction] = useState(null);
  const [artBroken, setArtBroken] = useState(false);
  const [liveProgressMs, setLiveProgressMs] = useState(spotifyState?.currentTrack?.progressMs || 0);

  const track = spotifyState?.currentTrack;
  const reconnectRequired = Boolean(spotifyState?.reconnectRequired || spotifyState?.mode === 'needs-reconnect');
  const hasVisibleMusic = Boolean(spotifyState?.connected || track || reconnectRequired);

  useEffect(() => {
    setArtBroken(false);
  }, [track?.albumArt]);

  useEffect(() => {
    if (!showDevices) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowDevices(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDevices]);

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
    setErrorCode('');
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
        setErrorCode(result?.code || '');
        setLastFailedAction({ action, payload, deviceId: targetDeviceId });
        if (result?.code === 'NO_ACTIVE_DEVICE' || result?.code === 'SPOTIFY_UPSTREAM_RETRY') {
          setShowDevices(true);
        }
        if (result?.error) {
          setErrorNote(result.error);
        }
      } else {
        setLastFailedAction(null);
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
      const fresh = await refreshSpotifyDevicesOnly({ spotifyState, setSpotifyState });
      if (fresh === null) {
        setErrorCode('SPOTIFY_UPSTREAM_RETRY');
        setErrorNote('Could not reach Spotify devices yet. Tap Wake Spotify once.');
      }
    } finally {
      setIsRefreshingDevices(false);
    }
  };

  if (isCollapsed) {
    return (
      <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-3 z-40 pointer-events-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={FLUTTER_SPRING}
          className="pointer-events-auto flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-[#16151a]/95 backdrop-blur-md text-white border border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.35)] hover:border-[#1DB954]/60 transition-colors"
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={(e) => {
              e.stopPropagation();
              if (reconnectRequired) onOpenFullPlayer?.();
              else runAction('toggle');
            }}
            aria-label={track?.isPlaying ? 'Pause Spotify' : 'Play Spotify'}
            className="w-7 h-7 rounded-full bg-[#1DB954] flex items-center justify-center text-[#071f10] shrink-0"
          >
            {busyAction === 'toggle' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : track?.isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </motion.button>
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className="flex items-center gap-1.5 py-1 pr-0.5 text-left"
          >
            <span className="text-[11px] font-bold max-w-[125px] truncate">
              {reconnectRequired && !track ? 'Reconnect Spotify' : track?.title || 'Spotify Ready'}
            </span>
            <ChevronUp className="w-3.5 h-3.5 text-white/60" />
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 px-2.5 sm:px-3 pointer-events-none">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={FLUTTER_SPRING}
        className="max-w-md mx-auto pointer-events-auto relative"
      >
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
              {!artBroken && track?.albumArt ? (
                <img
                  src={track.albumArt}
                  alt={track.title || 'Spotify track'}
                  onError={() => setArtBroken(true)}
                  className="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/10"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-[#1DB954]/20 border border-[#1DB954]/30 flex items-center justify-center shrink-0 text-[#1DB954]">
                  <Music className={`w-4 h-4 ${track?.isPlaying ? 'animate-pulse' : ''}`} />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  {reconnectRequired && !track ? 'Spotify Session Paused' : track?.title || 'Spotify Connected'}
                </p>
                <p className="text-[10.5px] text-white/65 truncate leading-tight mt-0.5">
                  {reconnectRequired
                    ? 'Tap Reconnect for 1-tap live playback'
                    : track?.artist || spotifyState?.spotifyProfile?.displayName || 'Tap Speaker to pick device'}
                </p>
                {deviceLabel && !reconnectRequired && (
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

          <AnimatePresence>
            {(errorNote || reconnectRequired) && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="px-3 pb-2 text-[10.5px] text-amber-300 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="min-w-0 flex-1 leading-snug">
                  {errorNote || 'Spotify session expired. Tap Reconnect in full player.'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(reconnectRequired || errorCode === 'SPOTIFY_RECONNECT_REQUIRED') ? (
                    <button
                      type="button"
                      onClick={() => onOpenFullPlayer?.()}
                      className="px-2.5 py-1 rounded-lg bg-[#1DB954] text-[#07130c] font-black text-[10px] uppercase"
                    >
                      Reconnect
                    </button>
                  ) : (
                    <>
                      {(errorCode === 'NO_ACTIVE_DEVICE' || errorCode === 'SPOTIFY_UPSTREAM_RETRY') && (
                        <button
                          type="button"
                          onClick={() => {
                            wakeNativeSpotifyDevice(spotifyState);
                            setTimeout(() => handleRefreshDevices(), 1600);
                          }}
                          className="px-2 py-1 rounded-lg bg-[#1DB954] text-[#07130c] font-black text-[10px] flex items-center gap-1"
                        >
                          <ExternalLink className="w-2.5 h-2.5" /> Wake
                        </button>
                      )}
                      {lastFailedAction && (
                        <button
                          type="button"
                          onClick={() => runAction(lastFailedAction.action, lastFailedAction.payload, lastFailedAction.deviceId)}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[10px]"
                        >
                          Retry
                        </button>
                      )}
                    </>
                  )}
                  {errorNote && (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorNote('');
                        setErrorCode('');
                      }}
                      className="text-white/60 hover:text-white font-bold"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
