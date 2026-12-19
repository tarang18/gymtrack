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
import { FLUTTER_BOUNCE, FLUTTER_SPRING } from './MotionPrimitives';

function MiniDeviceIcon({ device, className = 'w-3.5 h-3.5' }) {
  const cat = getSpotifyDeviceCategory(device);
  if (cat === 'smartphone') return <Smartphone className={className} />;
  if (cat === 'computer') return <Laptop className={className} />;
  if (cat === 'tv') return <Tv className={className} />;
  return <Speaker className={className} />;
}

function formatMiniTime(ms) {
  const sec = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function MiniEqBars({ playing }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
      <span
        className={`w-[2px] rounded-full bg-[#1DB954] ${playing ? 'spotify-eq-bar h-3' : 'h-1.5 opacity-55'}`}
        style={playing ? { animationDelay: '0ms' } : undefined}
      />
      <span
        className={`w-[2px] rounded-full bg-[#5be49b] ${playing ? 'spotify-eq-bar h-3' : 'h-2.5 opacity-55'}`}
        style={playing ? { animationDelay: '150ms' } : undefined}
      />
      <span
        className={`w-[2px] rounded-full bg-[#1DB954] ${playing ? 'spotify-eq-bar h-3' : 'h-2 opacity-55'}`}
        style={playing ? { animationDelay: '300ms' } : undefined}
      />
      <span
        className={`w-[2px] rounded-full bg-[#5be49b] ${playing ? 'spotify-eq-bar h-3' : 'h-1 opacity-55'}`}
        style={playing ? { animationDelay: '450ms' } : undefined}
      />
    </span>
  );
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
  const isPlaying = Boolean(track?.isPlaying && !reconnectRequired);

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
          layout
          initial={{ opacity: 0, scale: 0.9, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={FLUTTER_SPRING}
          className={`pointer-events-auto relative flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-[#121319]/92 backdrop-blur-xl text-white border transition-all shadow-[0_12px_30px_rgba(0,0,0,0.42)] ${
            isPlaying ? 'border-[#1DB954]/50 shadow-[0_10px_28px_rgba(29,185,84,0.22)]' : 'border-white/15'
          }`}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            whileHover={{ scale: 1.06 }}
            onClick={(e) => {
              e.stopPropagation();
              if (reconnectRequired) onOpenFullPlayer?.();
              else runAction('toggle');
            }}
            aria-label={isPlaying ? 'Pause Spotify' : 'Play Spotify'}
            className="w-7 h-7 rounded-full bg-gradient-to-br from-[#1ed760] to-[#1DB954] flex items-center justify-center text-[#04180b] shrink-0 shadow-[0_2px_10px_rgba(29,185,84,0.45)]"
          >
            {busyAction === 'toggle' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </motion.button>
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className="flex items-center gap-2 py-0.5 text-left"
          >
            <MiniEqBars playing={isPlaying} />
            <span className="text-[11px] font-bold max-w-[125px] truncate tracking-tight">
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
        layout
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={FLUTTER_SPRING}
        className="max-w-md mx-auto pointer-events-auto relative"
      >
        <div
          className={`relative rounded-[22px] bg-[#13141b]/94 backdrop-blur-xl text-white border transition-all overflow-visible ${
            isPlaying
              ? 'border-[#1DB954]/45 shadow-[0_16px_38px_rgba(0,0,0,0.45),0_0_24px_rgba(29,185,84,0.14)]'
              : 'border-white/14 shadow-[0_14px_34px_rgba(0,0,0,0.38)]'
          }`}
        >
          {/* Ambient radial glow backdrop behind album art */}
          <div className="absolute inset-0 rounded-[22px] overflow-hidden pointer-events-none" aria-hidden="true">
            <div
              className="absolute -left-8 -top-8 w-44 h-36 rounded-full blur-2xl transition-opacity duration-500"
              style={{
                background: isPlaying
                  ? 'radial-gradient(circle, rgba(29,185,84,0.28) 0%, rgba(255,90,31,0.12) 55%, transparent 80%)'
                  : 'radial-gradient(circle, rgba(255,90,31,0.16) 0%, transparent 75%)',
                opacity: isPlaying ? 1 : 0.65
              }}
            />
            {track?.albumArt && !artBroken && (
              <img
                src={track.albumArt}
                alt=""
                className="absolute left-0 top-0 h-full w-32 object-cover opacity-20 blur-xl scale-125"
              />
            )}
          </div>

          {/* Slim glowing top playback progress strip */}
          {track?.durationMs > 0 && (
            <div className="relative z-10 h-[3px] w-full bg-white/10 rounded-t-[22px] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#1DB954] via-[#4ade80] to-[#5be49b] transition-[width] duration-700 relative"
                style={{ width: `${progressPct}%` }}
              >
                {isPlaying && (
                  <span className="absolute right-0 top-0 bottom-0 w-3 bg-white/75 blur-[2px]" />
                )}
              </div>
            </div>
          )}

          <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-2.5">
            {/* Track Art & Info */}
            <button
              type="button"
              onClick={() => onOpenFullPlayer?.()}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
            >
              <motion.div
                animate={isPlaying ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                transition={isPlaying ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' } : undefined}
                className="relative shrink-0"
              >
                {!artBroken && track?.albumArt ? (
                  <img
                    src={track.albumArt}
                    alt={track.title || 'Spotify track'}
                    onError={() => setArtBroken(true)}
                    className={`w-11 h-11 rounded-2xl object-cover ring-1 ${
                      isPlaying ? 'ring-[#1DB954]/60 shadow-[0_6px_16px_rgba(29,185,84,0.3)]' : 'ring-white/15'
                    }`}
                  />
                ) : (
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1DB954]/30 to-[#0e9f8f]/20 ring-1 ring-[#1DB954]/40 flex items-center justify-center text-[#1DB954]">
                    <Music className={`w-4.5 h-4.5 ${isPlaying ? 'animate-pulse' : ''}`} />
                  </div>
                )}
                {isPlaying && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#1DB954] border-2 border-[#13141b] shadow-sm" />
                )}
              </motion.div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MiniEqBars playing={isPlaying} />
                  <p className="text-[12.5px] font-extrabold text-white truncate leading-tight tracking-tight group-hover:text-[#5be49b] transition-colors">
                    {reconnectRequired && !track ? 'Spotify Session Paused' : track?.title || 'Spotify Connected'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                  <p className="text-[10.5px] text-white/70 truncate leading-tight">
                    {reconnectRequired
                      ? 'Tap Reconnect for live audio'
                      : track?.artist || spotifyState?.spotifyProfile?.displayName || 'Tap Speaker to pick device'}
                  </p>
                  {track?.durationMs > 0 && !reconnectRequired && (
                    <span className="shrink-0 font-mono text-[9px] text-white/45 tabular-nums">
                      · {formatMiniTime(liveProgressMs)}/{formatMiniTime(track.durationMs)}
                    </span>
                  )}
                </div>

                {deviceLabel && !reconnectRequired && (
                  <div className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-full bg-white/[0.07] border border-white/10 max-w-full">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isPlaying ? 'bg-[#1DB954] animate-pulse' : 'bg-[#1DB954]/75'}`} />
                    <span className="text-[9px] font-mono text-[#5be49b] truncate">{deviceLabel}</span>
                  </div>
                )}
              </div>
            </button>

            {/* Quick Playback Controls & Device Switcher */}
            <div className="flex items-center gap-1 shrink-0 relative">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setShowDevices((v) => !v);
                  if (!showDevices) handleRefreshDevices();
                }}
                className={`p-2 rounded-xl transition-colors relative border ${
                  showDevices || activeDevice
                    ? 'text-[#5be49b] bg-[#1DB954]/15 border-[#1DB954]/35 hover:bg-[#1DB954]/25'
                    : 'text-white/75 border-white/10 hover:text-white hover:bg-white/10'
                }`}
                title={deviceLabel ? `Playing on ${deviceLabel} — switch device` : 'Choose Spotify device'}
              >
                <MiniDeviceIcon device={activeDevice} className="w-3.5 h-3.5" />
                {devices.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#1DB954] ring-2 ring-[#13141b]" />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.86 }}
                onClick={() => runAction('previous')}
                disabled={Boolean(busyAction)}
                className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
                title="Previous track"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                whileHover={{ scale: 1.06 }}
                transition={FLUTTER_BOUNCE}
                onClick={() => runAction('toggle')}
                disabled={Boolean(busyAction)}
                className={`w-9 h-9 rounded-full bg-gradient-to-br from-[#1ed760] to-[#1DB954] text-[#04180b] flex items-center justify-center transition-shadow disabled:opacity-60 ${
                  isPlaying
                    ? 'shadow-[0_4px_16px_rgba(29,185,84,0.5)]'
                    : 'shadow-[0_2px_10px_rgba(29,185,84,0.3)]'
                }`}
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {busyAction === 'toggle' ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.86 }}
                onClick={() => runAction('next')}
                disabled={Boolean(busyAction)}
                className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
                title="Next track"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => {
                  setShowDevices(false);
                  setIsCollapsed(true);
                }}
                className="p-1 rounded-lg text-white/45 hover:text-white hover:bg-white/10 transition-colors"
                title="Minimize mini-player"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </motion.button>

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
                className="relative z-10 px-3 pb-2.5 text-[10.5px] text-amber-300 flex flex-wrap items-center justify-between gap-2"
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
