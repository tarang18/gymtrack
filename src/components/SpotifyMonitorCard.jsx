import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { FLUTTER_SPRING } from './MotionPrimitives';
import {
  Music,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ExternalLink,
  RefreshCw,
  Check,
  X,
  Disc3,
  Radio,
  Copy,
  Sliders,
  Unlink,
  Laptop,
  Smartphone,
  Speaker,
  Tv,
  ChevronDown,
  Volume2,
  Clock,
  Link2
} from 'lucide-react';
import {
  apiSyncSpotify,
  apiFetchSpotifyOembed,
  apiGetAuthConfig,
  getSpotifyOAuthStartUrl,
  apiPollSpotifyHandoff,
  apiFetchSpotifyLive,
  apiDisconnectSpotify
} from '../utils/apiClient';
import SpotifyDevicePicker from './SpotifyDevicePicker';
import {
  executeSpotifyPlaybackAction,
  getActiveSpotifyDevice,
  getSpotifyDeviceCategory,
  getSpotifyDeviceLabel,
  isSpotifyDeviceActive,
  refreshSpotifyDevicesOnly
} from '../utils/spotifyControls';

const SPOTIFY_AUTH_KEY = 'gymtrack_spotify_oauth';
const SPOTIFY_VERIFIER_KEY = 'gymtrack_spotify_pkce_verifier';
const SPOTIFY_CLIENT_KEY = 'gymtrack_spotify_client_id';
const SPOTIFY_SCOPES = [
  'user-read-currently-playing',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-recently-played',
  'playlist-read-private',
  'playlist-read-collaborative'
].join(' ');

function SpotifyMark({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

function SpotifyEqualizer({ playing = true }) {
  return (
    <span className="inline-flex items-end gap-[2.5px] h-3 shrink-0" aria-hidden="true">
      <span
        className={`w-[2.5px] rounded-full bg-[#1DB954] ${playing ? 'spotify-eq-bar h-3' : 'h-1.5 opacity-60'}`}
        style={playing ? { animationDelay: '0ms' } : undefined}
      />
      <span
        className={`w-[2.5px] rounded-full bg-[#1ed760] ${playing ? 'spotify-eq-bar h-3' : 'h-2.5 opacity-60'}`}
        style={playing ? { animationDelay: '180ms' } : undefined}
      />
      <span
        className={`w-[2.5px] rounded-full bg-[#1DB954] ${playing ? 'spotify-eq-bar h-3' : 'h-2 opacity-60'}`}
        style={playing ? { animationDelay: '340ms' } : undefined}
      />
    </span>
  );
}

function randomString(len = 64) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

async function pkceChallenge(verifier) {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function formatMs(ms) {
  const sec = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function normalizeSpotifyItem(item, { isPlaying = false, progressMs = 0, device = null, context = null } = {}) {
  if (!item) return null;
  const artists =
    item.artists?.map((a) => a.name).join(', ') ||
    item.show?.publisher ||
    item.show?.name ||
    'Spotify';
  const albumArt =
    item.album?.images?.[0]?.url ||
    item.images?.[0]?.url ||
    item.show?.images?.[0]?.url ||
    '';
  return {
    id: item.id || `sp_${Date.now()}`,
    title: item.name || 'Unknown Track',
    artist: artists,
    album: item.album?.name || item.show?.name || '',
    albumArt,
    durationMs: item.duration_ms || 0,
    progressMs: progressMs || 0,
    isPlaying: Boolean(isPlaying),
    deviceId: device?.id || null,
    deviceName: device?.name || (isPlaying ? 'Spotify App' : 'Recently Played'),
    deviceType: device?.type || '',
    volumePercent: typeof device?.volume_percent === 'number' ? device.volume_percent : null,
    contextUri: context?.uri || null,
    spotifyUrl: item.external_urls?.spotify || 'https://open.spotify.com',
    syncedAt: new Date().toISOString()
  };
}

export default function SpotifyMonitorCard({
  spotifyState,
  setSpotifyState,
  onRecordActivity,
  compact = false
}) {
  const hasNativeBridge = typeof window !== 'undefined' && Boolean(window.TribeSpotifyBridge);
  const isAndroidApp =
    typeof window !== 'undefined' &&
    (Boolean(window.TribeAndroidBridge) || window.location.hostname === 'appassets.androidplatform.net');
  const [nativeAccess, setNativeAccess] = useState(() =>
    hasNativeBridge ? Boolean(window.TribeSpotifyBridge.hasNotificationAccess?.()) : false
  );
  const [serverSpotifyEnabled, setServerSpotifyEnabled] = useState(false);

  const [clientId, setClientId] = useState(() => localStorage.getItem(SPOTIFY_CLIENT_KEY) || spotifyState?.clientId || '');
  const [authData, setAuthData] = useState(() => {
    try {
      const raw = localStorage.getItem(SPOTIFY_AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [setupTab, setSetupTab] = useState('oauth'); // 'oauth', 'mobile', 'link'
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [spotifyBusy, setSpotifyBusy] = useState(false);
  const [showInlineDevices, setShowInlineDevices] = useState(false);
  const [busyDeviceId, setBusyDeviceId] = useState(null);
  const [isRefreshingDevices, setIsRefreshingDevices] = useState(false);
  const [showAdvancedOAuth, setShowAdvancedOAuth] = useState(false);
  const [devices, setDevices] = useState([]);
  const [recentTracks, setRecentTracks] = useState([]);
  const [noActiveDevicePrompt, setNoActiveDevicePrompt] = useState(null);
  const [liveProgressMs, setLiveProgressMs] = useState(spotifyState?.currentTrack?.progressMs || 0);

  const [spotifyLinkInput, setSpotifyLinkInput] = useState('');
  const [fetchingLink, setFetchingLink] = useState(false);
  const [pinTrack, setPinTrack] = useState(spotifyState?.currentTrack?.title || '');
  const [pinArtist, setPinArtist] = useState(spotifyState?.currentTrack?.artist || '');
  const [pinPlaylist, setPinPlaylist] = useState(spotifyState?.currentTrack?.playlist || 'Gym PR Mode');
  const [pinBpm, setPinBpm] = useState(spotifyState?.currentTrack?.bpm || '138');
  const [pinArtUrl, setPinArtUrl] = useState('');
  const [artBroken, setArtBroken] = useState(false);

  const lastLoggedTrackIdRef = useRef('');
  const lastNativePushRef = useRef({ key: '', ts: 0 });
  const spotifyHandoffRef = useRef('');
  const spotifyHandoffTimerRef = useRef(null);
  const spotifyStartUrlRef = useRef('');
  const spotifyStateRef = useRef(spotifyState);
  spotifyStateRef.current = spotifyState;

  const redirectUri =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://tarang18.github.io/gymtrack/';

  const persistSpotify = useCallback(
    (next, { skipCloud = false } = {}) => {
      if (setSpotifyState) setSpotifyState(next);
      if (!skipCloud) apiSyncSpotify(next).catch(() => {});
    },
    [setSpotifyState]
  );

  // Sync smooth local progress bar when state updates
  useEffect(() => {
    setLiveProgressMs(spotifyState?.currentTrack?.progressMs || 0);
  }, [spotifyState?.currentTrack?.id, spotifyState?.currentTrack?.progressMs]);

  useEffect(() => {
    setArtBroken(false);
  }, [spotifyState?.currentTrack?.albumArt]);

  useEffect(() => {
    if (!showSetupModal && !showInlineDevices) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowSetupModal(false);
        setShowInlineDevices(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSetupModal, showInlineDevices]);

  // Smooth 1-second progress ticker while track is actively playing (pauses when tab hidden)
  useEffect(() => {
    const track = spotifyState?.currentTrack;
    if (!track?.isPlaying || !track?.durationMs) return;
    const tick = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setLiveProgressMs((prev) => Math.min(track.durationMs, prev + 1000));
    }, 1000);
    return () => clearInterval(tick);
  }, [spotifyState?.currentTrack?.isPlaying, spotifyState?.currentTrack?.durationMs]);

  // Android Native Spotify MediaSession listener (direct zero-Client-ID Spotify access!)
  useEffect(() => {
    if (!hasNativeBridge) return;

    const handleNativePayload = (rawJson) => {
      try {
        const data = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
        if (!data) return;
        setNativeAccess(Boolean(data.hasAccess));
        if (!data.hasAccess) return;

        const currentState = spotifyStateRef.current || {};
        const hasServerOAuth = currentState.mode === 'server-oauth' && Boolean(currentState.connected);

        if (!data.hasTrack || !data.title) {
          if (!hasServerOAuth && currentState.mode !== 'android-direct') {
            persistSpotify(
              {
                ...currentState,
                connected: true,
                mode: 'android-direct',
                lastSyncedAt: new Date().toISOString()
              },
              { skipCloud: true }
            );
          }
          return;
        }

        const nativeTrack = {
          id: `android_${data.title}_${data.artist}`.replace(/\s+/g, '_').slice(0, 64),
          title: data.title,
          artist: data.artist || 'Spotify',
          album: data.album || '',
          albumArt: data.albumArt || '',
          durationMs: data.durationMs || 0,
          progressMs: data.progressMs || 0,
          isPlaying: Boolean(data.isPlaying),
          deviceName: data.deviceName || 'This Android Phone (Spotify)',
          spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(`${data.title} ${data.artist || ''}`.trim())}`,
          syncedAt: new Date().toISOString()
        };

        const trackKey = `${nativeTrack.title}|${nativeTrack.artist}|${nativeTrack.isPlaying}`;
        const now = Date.now();
        const shouldSyncCloud =
          !hasServerOAuth &&
          (lastNativePushRef.current.key !== trackKey || now - lastNativePushRef.current.ts > 12000);

        if (shouldSyncCloud) {
          lastNativePushRef.current = { key: trackKey, ts: now };
        }

        if (nativeTrack.isPlaying && lastLoggedTrackIdRef.current !== nativeTrack.id && onRecordActivity) {
          lastLoggedTrackIdRef.current = nativeTrack.id;
          onRecordActivity({
            type: 'spotify',
            title: `Listening: ${nativeTrack.title}`,
            description: `${nativeTrack.artist} • Android Direct`,
            icon: 'Sparkles',
            badgeColor: 'lime'
          });
        }

        if (hasServerOAuth) {
          const existing = currentState.currentTrack;
          const sameTrack =
            existing &&
            String(existing.title || '').toLowerCase() === String(nativeTrack.title || '').toLowerCase() &&
            String(existing.artist || '').toLowerCase() === String(nativeTrack.artist || '').toLowerCase();

          if (!existing) {
            setLiveProgressMs(nativeTrack.progressMs);
            persistSpotify(
              {
                ...currentState,
                connected: true,
                mode: 'server-oauth',
                currentTrack: nativeTrack,
                lastSyncedAt: new Date().toISOString()
              },
              { skipCloud: true }
            );
          } else if (sameTrack) {
            // Preserve rich server-oauth metadata (deviceName, albumArt, bpm, Spotify URIs)
            setLiveProgressMs(nativeTrack.progressMs);
            if (existing.isPlaying !== nativeTrack.isPlaying) {
              persistSpotify(
                {
                  ...currentState,
                  currentTrack: {
                    ...existing,
                    isPlaying: nativeTrack.isPlaying,
                    progressMs: nativeTrack.progressMs
                  }
                },
                { skipCloud: true }
              );
            }
          }
          return;
        }

        setLiveProgressMs(nativeTrack.progressMs);
        persistSpotify(
          {
            ...currentState,
            connected: true,
            mode: 'android-direct',
            currentTrack: nativeTrack,
            lastSyncedAt: new Date().toISOString()
          },
          { skipCloud: !shouldSyncCloud }
        );
      } catch {
        // Ignore malformed bridge JSON
      }
    };

    window.__onTribeNativeSpotify = handleNativePayload;
    const pollNative = () => {
      const granted = Boolean(window.TribeSpotifyBridge?.hasNotificationAccess?.());
      setNativeAccess(granted);
      if (granted) {
        window.TribeSpotifyBridge?.refreshPlaybackAsync?.();
      }
    };

    pollNative();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') pollNative();
    }, 3000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') pollNative();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      if (window.__onTribeNativeSpotify === handleNativePayload) {
        delete window.__onTribeNativeSpotify;
      }
    };
  }, [hasNativeBridge, onRecordActivity, persistSpotify]);

  const clearStaleLocalPkce = useCallback(() => {
    try {
      localStorage.removeItem(SPOTIFY_AUTH_KEY);
    } catch {
      // Ignore storage errors
    }
    setAuthData(null);
  }, []);

  const fetchServerSpotifyLive = useCallback(async ({ silent = true } = {}) => {
    if (!silent) setIsRefreshing(true);
    try {
      const res = await apiFetchSpotifyLive();
      if (!res?.ok || !res?.data) {
        if (res?.status === 401 || res?.data?.code === 'SPOTIFY_RECONNECT_REQUIRED') {
          if (setSpotifyState) {
            setSpotifyState((prev) => ({
              ...(prev || {}),
              connected: false,
              mode: 'needs-reconnect',
              reconnectRequired: true,
              hasServerToken: false
            }));
          }
          if (!silent) setErrorMsg(res?.data?.error || res?.error || 'Spotify session expired. Tap Reconnect Spotify.');
          return false;
        }
        if (!silent && (res?.data?.error || res?.error)) {
          setErrorMsg(res?.data?.error || res?.error);
        }
        return false;
      }
      const next = res.data;
      if (next.mode === 'server-oauth' && next.connected) {
        clearStaleLocalPkce();
      }
      if (setSpotifyState) setSpotifyState(next);
      if (Array.isArray(next.devices)) setDevices(next.devices);
      if (Array.isArray(next.recentTracks)) setRecentTracks(next.recentTracks);
      if (next.currentTrack) {
        setLiveProgressMs(next.currentTrack.progressMs || 0);
        if (next.currentTrack.isPlaying && lastLoggedTrackIdRef.current !== next.currentTrack.id && onRecordActivity) {
          lastLoggedTrackIdRef.current = next.currentTrack.id;
          onRecordActivity({
            type: 'spotify',
            title: `Listening: ${next.currentTrack.title}`,
            description: `${next.currentTrack.artist} • ${next.currentTrack.deviceName || 'Spotify'}`,
            icon: 'Music',
            badgeColor: 'lime'
          });
        }
      }
      return true;
    } catch {
      if (!silent) setErrorMsg('Could not sync live Spotify state.');
      return false;
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  }, [clearStaleLocalPkce, onRecordActivity, setSpotifyState]);

  // Discover server-side 1-tap Spotify OAuth readiness + handle web/Android callbacks
  useEffect(() => {
    apiGetAuthConfig()
      .then((res) => {
        if (res?.ok && res.data) {
          setServerSpotifyEnabled(Boolean(res.data.spotifyEnabled));
        }
      })
      .catch(() => {});

    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const spStatus = params.get('spotify');
    const spErr = params.get('spotifyError');
    if (spErr) setErrorMsg(spErr);
    if (spStatus === 'connected') {
      clearStaleLocalPkce();
      setStatusMsg('Spotify connected! Syncing full profile, playlists, top tracks & live listening...');
      setTimeout(() => setStatusMsg(''), 4000);
      fetchServerSpotifyLive({ silent: false });
    }
    if (spStatus || spErr) {
      params.delete('spotify');
      params.delete('spotifyError');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );
    }

    const stopSpotifyHandoffPolling = () => {
      spotifyHandoffRef.current = '';
      if (spotifyHandoffTimerRef.current) {
        clearInterval(spotifyHandoffTimerRef.current);
        spotifyHandoffTimerRef.current = null;
      }
      try {
        sessionStorage.removeItem('tribe_pending_spotify_handoff');
      } catch {
        // Ignore storage errors
      }
    };

    const pollSpotifyHandoffOnce = async () => {
      const hId = spotifyHandoffRef.current;
      if (!hId) return;
      try {
        const res = await apiPollSpotifyHandoff(hId);
        if (!res?.ok || !res.data) return;
        if (res.data.status === 'ready') {
          stopSpotifyHandoffPolling();
          setSpotifyBusy(false);
          clearStaleLocalPkce();
          setStatusMsg('Spotify connected! Syncing full library & playback...');
          setTimeout(() => setStatusMsg(''), 4000);
          fetchServerSpotifyLive({ silent: false });
        } else if (res.data.status === 'error' || res.data.status === 'expired') {
          stopSpotifyHandoffPolling();
          setSpotifyBusy(false);
          if (res.data.error) setErrorMsg(res.data.error);
        }
      } catch {
        // Ignore transient network errors while user authorizes Spotify
      }
    };

    const startSpotifyPollingIfPending = () => {
      try {
        const saved = sessionStorage.getItem('tribe_pending_spotify_handoff');
        if (saved && !spotifyHandoffRef.current) {
          spotifyHandoffRef.current = saved;
          setSpotifyBusy(true);
        }
      } catch {
        // Ignore storage errors
      }
      if (!spotifyHandoffRef.current || spotifyHandoffTimerRef.current) return;
      const startedAt = Date.now();
      pollSpotifyHandoffOnce();
      spotifyHandoffTimerRef.current = setInterval(() => {
        if (!spotifyHandoffRef.current || Date.now() - startedAt > 3 * 60 * 1000) {
          stopSpotifyHandoffPolling();
          setSpotifyBusy(false);
          return;
        }
        pollSpotifyHandoffOnce();
      }, 1800);
    };
    startSpotifyPollingIfPending();

    const consumeBufferedSpotify = () => {
      const pending = typeof window !== 'undefined' ? window.__tribePendingOAuth : null;
      if (pending) {
        if (pending.spotifyError) {
          stopSpotifyHandoffPolling();
          setSpotifyBusy(false);
          setErrorMsg(pending.spotifyError);
          pending.spotifyError = null;
        }
        if (pending.spotifyStatus === 'connected') {
          stopSpotifyHandoffPolling();
          setSpotifyBusy(false);
          pending.spotifyStatus = null;
          setStatusMsg('Spotify connected! Syncing full library & playback...');
          setTimeout(() => setStatusMsg(''), 4000);
          fetchServerSpotifyLive({ silent: false });
          return;
        }
      }
      if (spotifyHandoffRef.current) {
        pollSpotifyHandoffOnce();
      }
    };
    consumeBufferedSpotify();

    const onAndroidSpotify = (ev) => {
      stopSpotifyHandoffPolling();
      setSpotifyBusy(false);
      if (typeof window !== 'undefined' && window.__tribePendingOAuth) {
        window.__tribePendingOAuth.spotifyStatus = null;
        window.__tribePendingOAuth.spotifyError = null;
      }
      if (ev?.detail?.error) setErrorMsg(ev.detail.error);
      if (ev?.detail?.status === 'connected') {
        setStatusMsg('Spotify connected! Syncing full library & playback...');
        setTimeout(() => setStatusMsg(''), 4000);
        fetchServerSpotifyLive({ silent: false });
      }
    };
    const onHandoffEvent = (ev) => {
      if (ev?.detail?.handoffId) {
        spotifyHandoffRef.current = ev.detail.handoffId;
        startSpotifyPollingIfPending();
      }
    };
    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        consumeBufferedSpotify();
      }
    };
    window.addEventListener('tribe-spotify-callback', onAndroidSpotify);
    window.addEventListener('tribe-spotify-handoff-start', onHandoffEvent);
    window.addEventListener('focus', consumeBufferedSpotify);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      stopSpotifyHandoffPolling();
      window.removeEventListener('tribe-spotify-callback', onAndroidSpotify);
      window.removeEventListener('tribe-spotify-handoff-start', onHandoffEvent);
      window.removeEventListener('focus', consumeBufferedSpotify);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [fetchServerSpotifyLive]);

  useEffect(() => {
    if (spotifyState?.mode !== 'server-oauth' || !spotifyState?.connected) return;
    fetchServerSpotifyLive({ silent: true });
    const poll = () => {
      if (document.visibilityState === 'visible') {
        fetchServerSpotifyLive({ silent: true });
      }
    };
    const interval = setInterval(poll, 5000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [spotifyState?.mode, spotifyState?.connected, fetchServerSpotifyLive]);

  const refreshAccessToken = useCallback(async (refreshToken, activeClientId) => {
    if (!refreshToken || !activeClientId) return null;
    try {
      const body = new URLSearchParams({
        client_id: activeClientId,
        grant_type: 'refresh_token',
        refresh_token: refreshToken
      });
      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
      if (!res.ok) return null;
      const json = await res.json();
      const nextAuth = {
        accessToken: json.access_token,
        refreshToken: json.refresh_token || refreshToken,
        expiresAt: Date.now() + (json.expires_in || 3600) * 1000
      };
      localStorage.setItem(SPOTIFY_AUTH_KEY, JSON.stringify(nextAuth));
      setAuthData(nextAuth);
      return nextAuth;
    } catch {
      return null;
    }
  }, []);

  // Handle OAuth PKCE redirect callback
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const oauthErr = params.get('error');

    if (state === 'gymtrack_spotify' && oauthErr) {
      setErrorMsg(`Spotify authorization declined: ${oauthErr}`);
      params.delete('error');
      params.delete('state');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );
      return;
    }

    if (code && state === 'gymtrack_spotify') {
      const verifier = localStorage.getItem(SPOTIFY_VERIFIER_KEY);
      const savedClientId = localStorage.getItem(SPOTIFY_CLIENT_KEY) || clientId;
      params.delete('code');
      params.delete('state');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );

      if (!verifier || !savedClientId) {
        setErrorMsg('Spotify PKCE verifier missing — please reconnect.');
        return;
      }

      fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: savedClientId,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          code_verifier: verifier
        })
      })
        .then((r) => r.json())
        .then((json) => {
          localStorage.removeItem(SPOTIFY_VERIFIER_KEY);
          if (json.access_token) {
            const nextAuth = {
              accessToken: json.access_token,
              refreshToken: json.refresh_token || '',
              expiresAt: Date.now() + (json.expires_in || 3600) * 1000
            };
            localStorage.setItem(SPOTIFY_AUTH_KEY, JSON.stringify(nextAuth));
            setAuthData(nextAuth);
            setStatusMsg('Spotify connected! Monitoring live playback.');
            setTimeout(() => setStatusMsg(''), 4000);
          } else {
            setErrorMsg(json.error_description || 'Spotify token exchange failed.');
          }
        })
        .catch(() => {
          setErrorMsg('Network error exchanging Spotify token.');
        });
    }
  }, [clientId, redirectUri]);

  const getValidToken = useCallback(async () => {
    if (!authData?.accessToken) return null;
    if (authData.expiresAt && Date.now() > authData.expiresAt - 60000) {
      const refreshed = await refreshAccessToken(authData.refreshToken, clientId);
      if (refreshed?.accessToken) return refreshed.accessToken;
    }
    return authData.accessToken;
  }, [authData, clientId, refreshAccessToken]);

  const fetchSpotifyPlayback = useCallback(async ({ silent = false } = {}) => {
    if (spotifyState?.mode === 'server-oauth' && spotifyState?.connected) {
      clearStaleLocalPkce();
      return;
    }
    const token = await getValidToken();
    if (!token) return;
    if (!silent) {
      setIsRefreshing(true);
      setErrorMsg('');
    }

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [playerRes, playlistsRes, devicesRes] = await Promise.all([
        fetch('https://api.spotify.com/v1/me/player?additional_types=track,episode', { headers }),
        fetch('https://api.spotify.com/v1/me/playlists?limit=6', { headers }),
        fetch('https://api.spotify.com/v1/me/player/devices', { headers })
      ]);

      let playlists = spotifyState?.playlists || [];
      if (playlistsRes.ok) {
        const plJson = await playlistsRes.json();
        playlists = (plJson.items || []).map((p) => ({
          id: p.id,
          name: p.name,
          uri: p.uri,
          tracks: p.tracks?.total || 0,
          image: p.images?.[0]?.url || ''
        }));
      }

      if (devicesRes.ok) {
        const devJson = await devicesRes.json();
        setDevices(devJson.devices || []);
      }

      if (playerRes.status === 401) {
        const refreshed = await refreshAccessToken(authData?.refreshToken, clientId);
        if (!refreshed?.accessToken) {
          clearStaleLocalPkce();
          setErrorMsg('Spotify session expired — tap Continue with Spotify to reconnect.');
          return;
        }
      }

      let activeTrack = null;
      if (playerRes.status === 200) {
        const pJson = await playerRes.json();
        activeTrack = normalizeSpotifyItem(pJson.item, {
          isPlaying: pJson.is_playing,
          progressMs: pJson.progress_ms,
          device: pJson.device,
          context: pJson.context
        });
      }

      if (!activeTrack) {
        const cpRes = await fetch(
          'https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode',
          { headers }
        );
        if (cpRes.status === 200) {
          const cpJson = await cpRes.json();
          activeTrack = normalizeSpotifyItem(cpJson.item, {
            isPlaying: cpJson.is_playing,
            progressMs: cpJson.progress_ms,
            context: cpJson.context
          });
        }
      }

      const recentRes = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=4', { headers });
      let recentList = [];
      if (recentRes.ok) {
        const rJson = await recentRes.json();
        recentList = (rJson.items || [])
          .map((row) => ({
            ...normalizeSpotifyItem(row.track, { isPlaying: false, progressMs: 0 }),
            playedAt: row.played_at
          }))
          .filter(Boolean);
        setRecentTracks(recentList);
        if (!activeTrack && recentList.length > 0) {
          activeTrack = recentList[0];
        }
      }

      if (activeTrack) {
        setLiveProgressMs(activeTrack.progressMs || 0);
        if (activeTrack.isPlaying && lastLoggedTrackIdRef.current !== activeTrack.id && onRecordActivity) {
          lastLoggedTrackIdRef.current = activeTrack.id;
          onRecordActivity({
            type: 'spotify',
            title: `Listening: ${activeTrack.title}`,
            description: `${activeTrack.artist} • ${activeTrack.deviceName}`,
            icon: 'Sparkles',
            badgeColor: 'lime'
          });
        }
      }

      persistSpotify({
        ...spotifyState,
        connected: true,
        clientId,
        mode: 'oauth',
        currentTrack: activeTrack || spotifyState?.currentTrack || null,
        recentTracks: recentList.length > 0 ? recentList : (spotifyState?.recentTracks || []),
        playlists,
        lastSyncedAt: new Date().toISOString()
      });
    } catch {
      if (!silent) setErrorMsg('Unable to reach Spotify Web API right now.');
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  }, [authData?.refreshToken, clearStaleLocalPkce, clientId, getValidToken, onRecordActivity, persistSpotify, refreshAccessToken, spotifyState]);

  useEffect(() => {
    if (!authData?.accessToken || (spotifyState?.mode === 'server-oauth' && spotifyState?.connected)) return;
    fetchSpotifyPlayback({ silent: true });
    const poll = () => {
      if (document.visibilityState === 'visible') fetchSpotifyPlayback({ silent: true });
    };
    const interval = setInterval(poll, 4000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [authData?.accessToken, fetchSpotifyPlayback, spotifyState?.connected, spotifyState?.mode]);

  const handleOneTapSpotifyConnect = async ({ switchAccount = false } = {}) => {
    setErrorMsg('');
    let isReady = serverSpotifyEnabled;
    if (!isReady) {
      try {
        const cfg = await apiGetAuthConfig();
        isReady = Boolean(cfg?.ok && cfg?.data?.spotifyEnabled);
        if (isReady) setServerSpotifyEnabled(true);
      } catch {
        // Keep false
      }
    }
    if (!isReady) {
      setSetupTab('oauth');
      setShowSetupModal(true);
      setErrorMsg('Spotify 1-tap OAuth requires SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET on the server.');
      return;
    }
    const handoffId = `sp_h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const startUrl = getSpotifyOAuthStartUrl({
      platform: isAndroidApp ? 'android' : 'web',
      returnTo: isAndroidApp
        ? 'tribe://auth'
        : `${window.location.origin}${window.location.pathname}`,
      handoff: handoffId,
      switchAccount
    });
    spotifyStartUrlRef.current = startUrl;
    if (isAndroidApp) {
      setSpotifyBusy(true);
      try {
        sessionStorage.setItem('tribe_pending_spotify_handoff', handoffId);
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('tribe-spotify-handoff-start', { detail: { handoffId } }));
    } else {
      setSpotifyBusy(true);
      setTimeout(() => setSpotifyBusy(false), 15000);
    }
    window.location.href = startUrl;
  };

  const handleStartSpotifyOAuth = async (e) => {
    e.preventDefault();
    const trimmed = clientId.trim();
    if (!trimmed) {
      setErrorMsg('Enter your Spotify Client ID first (or use Direct Mobile APK / Link mode).');
      return;
    }
    localStorage.setItem(SPOTIFY_CLIENT_KEY, trimmed);
    const verifier = randomString(64);
    localStorage.setItem(SPOTIFY_VERIFIER_KEY, verifier);
    const challenge = await pkceChallenge(verifier);

    const authUrl = new URL('https://accounts.spotify.com/authorize');
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', trimmed);
    authUrl.searchParams.set('scope', SPOTIFY_SCOPES);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('state', 'gymtrack_spotify');
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('code_challenge', challenge);
    window.location.href = authUrl.toString();
  };

  const availableDevices = (devices?.length > 0 ? devices : spotifyState?.devices || []).filter(Boolean);
  const activeDevice = getActiveSpotifyDevice({ devices: availableDevices });
  const activeDeviceLabel = getSpotifyDeviceLabel({ ...spotifyState, devices: availableDevices });

  const handleRefreshDevices = async () => {
    setIsRefreshingDevices(true);
    try {
      if (spotifyState?.mode === 'server-oauth' && spotifyState?.connected) {
        const fresh = await refreshSpotifyDevicesOnly({ spotifyState, setSpotifyState });
        if (Array.isArray(fresh)) setDevices(fresh);
        else if (fresh === null) setErrorMsg('Could not refresh Spotify devices yet. Tap Wake Spotify or Retry.');
      } else if (authData?.accessToken) {
        await fetchSpotifyPlayback();
      }
    } finally {
      setIsRefreshingDevices(false);
    }
  };

  const resolveSpotifyLaunchTarget = (action, payload) => {
    const uri = typeof payload === 'string' ? payload.trim() : '';
    if (uri.startsWith('spotify:playlist:')) {
      const id = uri.split(':')[2];
      return { nativeUri: uri, webUrl: `https://open.spotify.com/playlist/${id}` };
    }
    if (uri.startsWith('spotify:track:')) {
      const id = uri.split(':')[2];
      return { nativeUri: uri, webUrl: `https://open.spotify.com/track/${id}` };
    }
    if (uri.startsWith('spotify:album:')) {
      const id = uri.split(':')[2];
      return { nativeUri: uri, webUrl: `https://open.spotify.com/album/${id}` };
    }
    if (uri.startsWith('https://open.spotify.com/')) {
      return { nativeUri: uri, webUrl: uri };
    }
    const trackUrl = spotifyState?.currentTrack?.spotifyUrl;
    return {
      nativeUri: trackUrl || 'spotify://',
      webUrl: trackUrl || 'https://open.spotify.com'
    };
  };

  const handleWakeSpotify = async (promptCtx = noActiveDevicePrompt) => {
    setErrorMsg('');
    const { nativeUri, webUrl } = resolveSpotifyLaunchTarget(promptCtx?.action, promptCtx?.payload);

    if (hasNativeBridge) {
      if (promptCtx?.action === 'play_context' || promptCtx?.action === 'play_track') {
        window.TribeSpotifyBridge?.openSpotifyUri?.(nativeUri || webUrl);
      } else {
        const woke = window.TribeSpotifyBridge?.wakeSpotifyPlayback?.();
        if (!woke) window.TribeSpotifyBridge?.openSpotifyApp?.();
      }
    } else if (typeof window !== 'undefined') {
      window.open(webUrl || 'https://open.spotify.com', '_blank', 'noopener,noreferrer');
    }

    setStatusMsg('Waking Spotify... once it opens, tap Retry Play.');
    setTimeout(() => setStatusMsg(''), 4500);
    setTimeout(() => {
      if (isServerOAuth) fetchServerSpotifyLive({ silent: true });
      else if (authData?.accessToken) fetchSpotifyPlayback();
      else window.TribeSpotifyBridge?.refreshPlaybackAsync?.();
    }, 1800);
    setTimeout(() => {
      if (isServerOAuth) fetchServerSpotifyLive({ silent: true });
      else if (authData?.accessToken) fetchSpotifyPlayback();
    }, 3600);
  };

  const handlePlaybackCommand = async (action, payload = null, explicitDeviceId = null) => {
    setErrorMsg('');
    setNoActiveDevicePrompt(null);
    if (action === 'transfer_device') {
      setBusyDeviceId(explicitDeviceId || payload);
    }

    const pickTargetDeviceId = (list = availableDevices) => {
      if (explicitDeviceId) return explicitDeviceId;
      const usable = (list || []).filter((d) => d?.id && !(d.isRestricted ?? d.is_restricted));
      return (
        usable.find((d) => isSpotifyDeviceActive(d))?.id ||
        usable.find((d) => d.type === 'Smartphone')?.id ||
        usable[0]?.id ||
        null
      );
    };

    try {
      const targetDeviceId = action === 'transfer_device' ? explicitDeviceId || payload : pickTargetDeviceId();
      const result = await executeSpotifyPlaybackAction({
        action,
        payload,
        deviceId: targetDeviceId,
        spotifyState: { ...spotifyState, devices: availableDevices },
        setSpotifyState: (updater) => {
          if (setSpotifyState) setSpotifyState(updater);
        },
        refreshLive: (silent) => {
          if (spotifyState?.mode === 'server-oauth') {
            fetchServerSpotifyLive({ silent });
          } else if (authData?.accessToken) {
            fetchSpotifyPlayback();
          }
        },
        getPkceAccessToken: getValidToken
      });

      if (Array.isArray(result?.data?.devices)) {
        setDevices(result.data.devices);
      } else if (Array.isArray(result?.devices)) {
        setDevices(result.devices);
      }

      if (result?.ok) {
        setNoActiveDevicePrompt(null);
        if (result.viaNative) {
          setStatusMsg('Playing via Spotify on your phone.');
          setTimeout(() => setStatusMsg(''), 2500);
        } else if (action === 'transfer_device' && result.data?.activatedDevice?.name) {
          setStatusMsg(`Switched playback to ${result.data.activatedDevice.name}`);
          setTimeout(() => setStatusMsg(''), 3000);
        }
        return result;
      }

      const isPremiumRequired = result?.code === 'PREMIUM_REQUIRED' || /premium/i.test(result?.error || '');
      const isNoDevice =
        result?.code === 'NO_ACTIVE_DEVICE' ||
        result?.code === 'SPOTIFY_UPSTREAM_RETRY' ||
        result?.status === 404 ||
        result?.status === 502 ||
        result?.status === 503 ||
        /active device|asleep|NO_ACTIVE_DEVICE|bad gateway|service unavailable/i.test(result?.error || '');

      if (isNoDevice || isPremiumRequired) {
        if (hasNativeBridge && (action === 'play_context' || action === 'play_track')) {
          const { nativeUri } = resolveSpotifyLaunchTarget(action, payload);
          window.TribeSpotifyBridge?.openSpotifyUri?.(nativeUri);
          setStatusMsg('Opening directly in your Spotify app...');
          setTimeout(() => setStatusMsg(''), 3000);
          return result;
        }
        if (hasNativeBridge && action === 'toggle') {
          const fallbackTarget = spotifyState?.playlists?.[0]?.uri || spotifyState?.currentTrack?.spotifyUrl || 'spotify://';
          window.TribeSpotifyBridge?.openSpotifyUri?.(fallbackTarget);
          setStatusMsg('Launching Spotify on your phone...');
          setTimeout(() => setStatusMsg(''), 3000);
          return result;
        }
        if (isPremiumRequired && (action === 'play_context' || action === 'play_track')) {
          const { webUrl } = resolveSpotifyLaunchTarget(action, payload);
          window.open(webUrl || 'https://open.spotify.com', '_blank', 'noopener,noreferrer');
          setStatusMsg('Opened track/playlist in Spotify.');
          setTimeout(() => setStatusMsg(''), 4000);
          return result;
        }
        setNoActiveDevicePrompt({
          action,
          payload,
          isPremiumRequired
        });
        return result;
      }

      setErrorMsg(result?.error || 'Spotify playback command failed.');
      return result;
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleFetchSpotifyLink = async () => {
    const raw = spotifyLinkInput.trim();
    if (!raw.startsWith('https://open.spotify.com/')) {
      setErrorMsg('Paste a valid https://open.spotify.com/track/... link.');
      return;
    }
    setFetchingLink(true);
    setErrorMsg('');
    try {
      const meta = await apiFetchSpotifyOembed(raw);
      if (!meta || meta.error) {
        setErrorMsg(meta?.error || 'Could not fetch Spotify link metadata.');
        return;
      }
      setPinTrack(meta.title || '');
      setPinArtist('');
      if (meta.thumbnailUrl) setPinArtUrl(meta.thumbnailUrl);
      setStatusMsg(`Fetched "${meta.title}" from Spotify!`);
      setTimeout(() => setStatusMsg(''), 3000);
    } finally {
      setFetchingLink(false);
    }
  };

  const handleSavePinnedSession = (e) => {
    e.preventDefault();
    if (!pinTrack.trim()) return;
    const pinned = {
      id: `pin_${Date.now()}`,
      title: pinTrack.trim(),
      artist: pinArtist.trim() || 'Workout Mix',
      playlist: pinPlaylist.trim() || 'Training Session',
      albumArt: pinArtUrl || '',
      bpm: parseInt(pinBpm, 10) || 138,
      isPlaying: true,
      deviceName: 'Pinned Audio',
      spotifyUrl:
        spotifyLinkInput.trim().startsWith('https://open.spotify.com/')
          ? spotifyLinkInput.trim()
          : `https://open.spotify.com/search/${encodeURIComponent(`${pinTrack} ${pinArtist}`.trim())}`,
      syncedAt: new Date().toISOString()
    };
    persistSpotify({
      ...spotifyState,
      connected: Boolean(authData?.accessToken || nativeAccess),
      clientId,
      mode: authData?.accessToken ? 'oauth' : nativeAccess ? 'android-direct' : 'pinned',
      currentTrack: pinned,
      lastSyncedAt: new Date().toISOString()
    });
    if (onRecordActivity) {
      onRecordActivity({
        type: 'spotify',
        title: `Pinned Spotify Track: ${pinned.title}`,
        description: `${pinned.artist} • ${pinned.bpm} BPM (${pinned.playlist})`,
        icon: 'Sparkles',
        badgeColor: 'lime'
      });
    }
    setShowSetupModal(false);
    setStatusMsg('Track synced to Spotify Live Bar!');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleDisconnect = async () => {
    localStorage.removeItem(SPOTIFY_AUTH_KEY);
    setAuthData(null);
    setDevices([]);
    if (spotifyState?.mode === 'server-oauth') {
      const res = await apiDisconnectSpotify();
      if (res?.ok && res.data?.spotifyState && setSpotifyState) {
        setSpotifyState(res.data.spotifyState);
        return;
      }
    }
    persistSpotify({
      ...spotifyState,
      connected: false,
      mode: 'disconnected',
      spotifyProfile: null,
      currentTrack: null,
      playlists: [],
      topTracks: [],
      recentTracks: []
    });
  };

  const track = spotifyState?.currentTrack;
  const isServerOAuth = spotifyState?.mode === 'server-oauth' && Boolean(spotifyState?.connected);
  const isLocalOAuth = Boolean(authData?.accessToken);
  const isDirectMobile = !isServerOAuth && hasNativeBridge && nativeAccess;
  const isCloudLive =
    !isServerOAuth &&
    !isLocalOAuth &&
    !isDirectMobile &&
    spotifyState?.mode === 'oauth' &&
    Boolean(track);
  const canControlPlayback = isServerOAuth || isLocalOAuth || isDirectMobile;
  const progressPct =
    track?.durationMs > 0 ? Math.min(100, Math.round(((liveProgressMs || 0) / track.durationMs) * 100)) : 0;
  const shownRecents = recentTracks.length > 0 ? recentTracks : (spotifyState?.recentTracks || []);

  return (
    <motion.div
      id={compact ? undefined : 'tribe-spotify-card'}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={FLUTTER_SPRING}
      className={`flutter-card rounded-3xl bg-white border shadow-xl transition-all ${
        track?.isPlaying
          ? 'border-[#1DB954]/50 shadow-[0_14px_34px_rgba(29,185,84,0.16)]'
          : 'border-[#efe8dc] hover:border-[#1DB954]/35'
      } ${compact ? 'p-4' : 'p-5 space-y-3'}`}
    >
      {/* Header Row */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.div
              animate={track?.isPlaying ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              transition={track?.isPlaying ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
              className="w-9 h-9 rounded-2xl bg-[#1DB954] text-white flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(29,185,84,0.28)]"
            >
              <SpotifyMark className="w-5 h-5" />
            </motion.div>
            <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-black uppercase tracking-tight text-[#16151a]">
                Spotify Live
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border whitespace-nowrap shrink-0 flex items-center gap-1 ${
                  isDirectMobile || isLocalOAuth || isServerOAuth
                    ? 'bg-[#1DB954]/12 border-[#1DB954]/40 text-[#1DB954]'
                    : isCloudLive
                    ? 'bg-[#1DB954]/10 border-[#1DB954]/30 text-[#1DB954]'
                    : track
                    ? 'bg-[#ff5a1f]/15 border-[#ff5a1f]/30 text-[#ff5a1f]'
                    : 'bg-[#faf5ee] border-[#e8e0d2] text-[#8a8578]'
                }`}
              >
                {track?.isPlaying && <SpotifyEqualizer playing />}
                <span>
                  {isServerOAuth
                    ? 'Connected'
                    : isDirectMobile
                    ? 'Phone Direct'
                    : isLocalOAuth
                    ? 'Live API'
                    : isCloudLive
                    ? 'Live Cloud'
                    : track
                    ? 'Pinned'
                    : 'Ready'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 relative">
            {(isServerOAuth || isLocalOAuth) && (
              <button
                type="button"
                onClick={() => {
                  setShowInlineDevices((v) => !v);
                  if (!showInlineDevices) handleRefreshDevices();
                }}
                className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center gap-1 transition-colors ${
                  showInlineDevices || activeDevice
                    ? 'bg-[#1DB954]/12 border-[#1DB954]/40 text-[#148a3c]'
                    : 'bg-[#faf5ee] border-[#efe8dc] text-[#4a463d] hover:text-[#1DB954]'
                }`}
                title={activeDeviceLabel ? `Playing on ${activeDeviceLabel}` : 'Choose Spotify device'}
              >
                {getSpotifyDeviceCategory(activeDevice) === 'smartphone' ? (
                  <Smartphone className="w-3.5 h-3.5 text-[#1DB954]" />
                ) : getSpotifyDeviceCategory(activeDevice) === 'computer' ? (
                  <Laptop className="w-3.5 h-3.5 text-[#1DB954]" />
                ) : getSpotifyDeviceCategory(activeDevice) === 'tv' ? (
                  <Tv className="w-3.5 h-3.5 text-[#1DB954]" />
                ) : (
                  <Speaker className="w-3.5 h-3.5 text-[#1DB954]" />
                )}
                <span className="max-w-[76px] truncate hidden sm:inline">
                  {activeDeviceLabel || 'Devices'}
                </span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
            )}
            {(isServerOAuth || isLocalOAuth || isDirectMobile) && (
              <button
                type="button"
                onClick={() =>
                  isServerOAuth
                    ? fetchServerSpotifyLive({ silent: false })
                    : isDirectMobile
                    ? window.TribeSpotifyBridge?.refreshPlaybackAsync?.()
                    : fetchSpotifyPlayback()
                }
                className="p-2 rounded-xl bg-white border border-[#efe8dc] text-[#4a463d] hover:text-[#1DB954] transition-colors"
                title="Refresh Spotify playback"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#1DB954]' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSetupTab(serverSpotifyEnabled ? 'oauth' : hasNativeBridge ? 'mobile' : 'oauth');
                setShowSetupModal(true);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#faf5ee] hover:bg-[#efe8dc] border border-[#efe8dc] text-[10px] font-bold uppercase tracking-wider text-[#4a463d] hover:text-[#16151a] flex items-center gap-1 transition-colors"
            >
              <Sliders className="w-3 h-3 text-[#1DB954]" />
              <span>{isServerOAuth || isDirectMobile || isLocalOAuth ? 'Manage' : 'Options'}</span>
            </button>

            {showInlineDevices && (
              <SpotifyDevicePicker
                devices={availableDevices}
                spotifyState={spotifyState}
                busyDeviceId={busyDeviceId}
                isRefreshing={isRefreshingDevices}
                placement="bottom"
                align="right"
                onRefreshDevices={handleRefreshDevices}
                onSelectDevice={(dev) => handlePlaybackCommand('transfer_device', dev.id, dev.id)}
                onClose={() => setShowInlineDevices(false)}
              />
            )}
          </div>
        </div>

        <p className="text-[11px] font-mono text-[#8a8578] leading-snug truncate pl-[46px]">
          {isServerOAuth
            ? `${spotifyState?.spotifyProfile?.displayName || 'Spotify Account'}${spotifyState?.spotifyProfile?.product ? ` (${spotifyState.spotifyProfile.product})` : ''}${track?.deviceName ? ` • ${track.deviceName}` : ''}`
            : isDirectMobile
            ? 'Reading Spotify directly from phone — no login keys needed'
            : isLocalOAuth
            ? `Auto-syncing every 4s${track?.deviceName ? ` • ${track.deviceName}` : ''}`
            : isCloudLive
            ? `Mirrored live${track?.deviceName ? ` from ${track.deviceName}` : ''}`
            : serverSpotifyEnabled
            ? '1-tap soundtrack & BPM telemetry'
            : hasNativeBridge
            ? 'Tap Allow Phone Access once for auto Spotify tracking'
            : 'Live playback, BPM match & playlists'}
        </p>
      </div>

      {statusMsg && (
        <div className="mt-2 p-2.5 rounded-xl bg-[#faf5ee] border border-[#1DB954]/30 text-[#1DB954] text-[11px] font-bold flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" /> {statusMsg}
        </div>
      )}

      {noActiveDevicePrompt && (
        <div className="mt-2 p-3 rounded-2xl bg-[#1DB954]/10 border border-[#1DB954]/35 text-[#16151a] space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] font-semibold leading-snug">
              {noActiveDevicePrompt.isPremiumRequired
                ? 'Spotify Free does not allow remote API start — tap Open Spotify to start music directly in the Spotify app.'
                : 'Spotify is currently asleep — wake it on your phone or browser so playback has an active device.'}
            </div>
            <button
              type="button"
              onClick={() => setNoActiveDevicePrompt(null)}
              className="text-[#8a8578] hover:text-[#16151a] shrink-0"
              aria-label="Dismiss Spotify prompt"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleWakeSpotify(noActiveDevicePrompt)}
              className="px-3 py-1.5 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-[#07130c] font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-sm"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Wake Spotify</span>
            </button>
            <button
              type="button"
              onClick={() => handlePlaybackCommand(noActiveDevicePrompt.action, noActiveDevicePrompt.payload)}
              className="px-3 py-1.5 rounded-xl bg-white border border-[#efe8dc] hover:border-[#1DB954]/40 text-[#16151a] font-bold text-[10px] uppercase tracking-wider flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3 text-[#1DB954]" />
              <span>Retry Play</span>
            </button>
            {availableDevices.map((dev) => (
              <button
                type="button"
                key={dev.id || dev.name}
                onClick={() => dev.id && handlePlaybackCommand(noActiveDevicePrompt.action, noActiveDevicePrompt.payload, dev.id)}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-[#efe8dc] hover:border-[#1DB954] text-[#16151a] font-bold text-[10px] flex items-center gap-1"
              >
                {dev.type === 'Smartphone' ? <Smartphone className="w-3 h-3 text-[#1DB954]" /> : <Laptop className="w-3 h-3 text-[#1DB954]" />}
                <span>{dev.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mt-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 text-[11px] font-medium flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-rose-700 hover:text-[#16151a]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Track Display */}
      {track ? (
        <div className="mt-3 p-3.5 rounded-2xl bg-gradient-to-br from-[#effaf3] to-[#faf5ee] border border-[#1DB954]/30 space-y-2.5 shadow-inner relative overflow-hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {!artBroken && track.albumArt ? (
                <div className="relative shrink-0">
                  <img
                    src={track.albumArt}
                    alt={track.title}
                    loading="lazy"
                    decoding="async"
                    onError={() => setArtBroken(true)}
                    className={`w-12 h-12 rounded-xl object-cover border ${
                      track.isPlaying
                        ? 'border-[#1DB954]/60 shadow-[0_4px_14px_rgba(29,185,84,0.28)]'
                        : 'border-[#efe8dc]'
                    }`}
                  />
                  {track.isPlaying && (
                    <span className="absolute -bottom-1 -right-1 px-1 py-0.5 rounded bg-[#1DB954] text-white text-[8px] font-black shadow-sm">
                      LIVE
                    </span>
                  )}
                </div>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#faf5ee] border border-[#1DB954]/30 flex items-center justify-center shrink-0">
                  <Disc3 className={`w-5 h-5 text-[#1DB954] ${track.isPlaying ? 'animate-spin' : ''}`} />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <SpotifyEqualizer playing={Boolean(track.isPlaying)} />
                  <span className="text-[9px] font-mono uppercase tracking-wider text-[#1DB954] font-bold">
                    {track.isPlaying ? 'Now Listening' : 'Paused / Recent'}
                  </span>
                  {track.volumePercent !== null && track.volumePercent !== undefined && (
                    <span className="text-[9px] font-mono text-[#8a8578] flex items-center gap-0.5">
                      <Volume2 className="w-2.5 h-2.5" />
                      {track.volumePercent}%
                    </span>
                  )}
                </div>
                <div className="text-xs font-black text-[#16151a] truncate">{track.title}</div>
                <div className="text-[11px] text-[#8a8578] truncate">
                  {track.artist}
                  {track.album ? ` • ${track.album}` : ''}
                  {track.bpm ? ` • ${track.bpm} BPM` : ''}
                  {track.energyPercent ? ` • ${track.energyPercent}% Energy` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {canControlPlayback ? (
                <>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handlePlaybackCommand('previous')}
                    className="p-1.5 rounded-lg bg-[#faf5ee] text-[#4a463d] hover:text-[#16151a]"
                    title="Previous track"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    whileHover={{ scale: 1.05 }}
                    onClick={() => handlePlaybackCommand('toggle')}
                    className="p-2 rounded-xl bg-[#1DB954] text-white hover:bg-[#17a449] transition-colors shadow-sm"
                    title={track.isPlaying ? 'Pause' : 'Play'}
                  >
                    {track.isPlaying ? <Pause className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-white" />}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handlePlaybackCommand('next')}
                    className="p-1.5 rounded-lg bg-[#faf5ee] text-[#4a463d] hover:text-[#16151a]"
                    title="Next track"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </motion.button>
                </>
              ) : (
                <a
                  href={track.spotifyUrl || 'https://open.spotify.com'}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-[#1DB954] text-white hover:bg-[#17a449] font-black text-[10px] uppercase flex items-center gap-1 transition-colors"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {track.durationMs > 0 && (
            <div className="space-y-1">
              <div className="w-full h-1.5 rounded-full bg-[#faf5ee] overflow-hidden">
                <div className="h-full bg-[#1DB954] transition-all duration-700" style={{ width: `${progressPct}%` }} />
              </div>
              <div className="flex justify-between items-center text-[9px] font-mono text-[#8a8578]">
                <span>{formatMs(liveProgressMs)}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (isServerOAuth || isLocalOAuth) {
                      setShowInlineDevices(true);
                      handleRefreshDevices();
                    }
                  }}
                  className="text-[#148a3c] font-bold hover:underline flex items-center gap-1"
                  title="Switch Spotify playback device"
                >
                  <Speaker className="w-2.5 h-2.5" />
                  <span>{activeDeviceLabel || track.deviceName || 'Spotify'}</span>
                </button>
                <span>{formatMs(track.durationMs)}</span>
              </div>
            </div>
          )}
        </div>
      ) : (isServerOAuth || isLocalOAuth || isDirectMobile) ? (
        <div className="mt-3 p-3.5 rounded-2xl bg-gradient-to-br from-[#effaf3] to-[#faf5ee] border border-[#1DB954]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1DB954]/15 border border-[#1DB954]/35 flex items-center justify-center shrink-0">
              <Disc3 className="w-5 h-5 text-[#1DB954]" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-[#16151a] truncate">
                Spotify Connected — Ready to Play
              </div>
              <div className="text-[10px] font-mono text-[#8a8578] truncate">
                {availableDevices.length > 0
                  ? `Active device: ${activeDeviceLabel || availableDevices[0]?.name}`
                  : 'Tap Play, pick a device, or open Spotify to start'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {(isServerOAuth || isLocalOAuth) && (
              <button
                type="button"
                onClick={() => {
                  setShowInlineDevices((v) => !v);
                  if (!showInlineDevices) handleRefreshDevices();
                }}
                className="px-2.5 py-2 rounded-xl bg-white border border-[#efe8dc] hover:border-[#1DB954]/40 text-[#148a3c] font-bold text-[10px] uppercase tracking-wider flex items-center gap-1"
              >
                <Speaker className="w-3 h-3" />
                <span>Devices</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handlePlaybackCommand('toggle')}
              className="px-3 py-2 rounded-xl bg-[#1DB954] hover:bg-[#17a449] text-white font-black text-[11px] uppercase tracking-wider flex items-center gap-1 shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={() => handleWakeSpotify({ action: 'toggle' })}
              className="px-2.5 py-2 rounded-xl bg-white border border-[#efe8dc] hover:border-[#1DB954]/40 text-[#16151a] font-bold text-[10px] uppercase tracking-wider flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3 text-[#1DB954]" />
              <span>Open</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#0e1b14] via-[#131822] to-[#111319] border border-[#1DB954]/35 text-white shadow-[0_12px_28px_rgba(0,0,0,0.22)]">
          <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#1DB954]/20 blur-2xl" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#1DB954]/15 border border-[#1DB954]/45 flex items-center justify-center shrink-0">
                <SpotifyMark className="w-6 h-6 text-[#1ed760]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SpotifyEqualizer playing />
                  <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#1ed760]">
                    Workout Soundtrack
                  </span>
                </div>
                <div className="text-sm font-black tracking-tight text-white truncate mt-0.5">
                  {spotifyState?.reconnectRequired ? 'Reconnect Spotify in 1 Tap' : '1-Tap Spotify Sign-In'}
                </div>
                <div className="text-[11px] text-white/70 truncate">
                  {spotifyState?.reconnectRequired
                    ? 'Your Spotify token expired — tap once to refresh playback & devices'
                    : 'Control playback, switch devices & mini-player'}
                </div>
              </div>
            </div>
          </div>

          <div className="relative mt-3.5 flex flex-wrap items-center gap-2">
            {serverSpotifyEnabled ? (
              <>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  whileHover={{ y: -1 }}
                  disabled={spotifyBusy}
                  onClick={() => handleOneTapSpotifyConnect({ switchAccount: false })}
                  className="flex-1 min-w-[205px] whitespace-nowrap py-2.5 px-4 rounded-full bg-[#1DB954] hover:bg-[#1ed760] disabled:opacity-75 text-[#07130c] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(29,185,84,0.38)] transition-all"
                >
                  {spotifyBusy ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Waiting for Spotify...</span>
                    </>
                  ) : (
                    <>
                      <SpotifyMark className="w-4 h-4 shrink-0" />
                      <span>Continue with Spotify</span>
                    </>
                  )}
                </motion.button>
                {spotifyBusy && (
                  <button
                    type="button"
                    onClick={() => {
                      if (spotifyStartUrlRef.current) {
                        window.location.href = spotifyStartUrlRef.current;
                      }
                    }}
                    className="py-2.5 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-[11px] transition-colors"
                  >
                    Open Again
                  </button>
                )}
              </>
            ) : hasNativeBridge && !nativeAccess ? (
              <button
                type="button"
                onClick={() => window.TribeSpotifyBridge?.openNotificationAccessSettings?.()}
                className="flex-1 py-2.5 px-4 rounded-full bg-[#1DB954] hover:bg-[#1ed760] active:scale-[0.98] text-[#07130c] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(29,185,84,0.38)] transition-all"
              >
                <Smartphone className="w-4 h-4" />
                <span>Connect Spotify Direct</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSetupTab(hasNativeBridge ? 'mobile' : 'oauth');
                  setShowSetupModal(true);
                }}
                className="flex-1 min-w-[205px] whitespace-nowrap py-2.5 px-4 rounded-full bg-[#1DB954] hover:bg-[#1ed760] active:scale-[0.98] text-[#07130c] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(29,185,84,0.38)] transition-all"
              >
                <SpotifyMark className="w-4 h-4 shrink-0" />
                <span>Continue with Spotify</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSetupTab('link');
                setShowSetupModal(true);
              }}
              className="py-2.5 px-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-[11px] flex items-center gap-1.5 transition-colors shrink-0"
              title="Paste Spotify track link"
            >
              <Link2 className="w-3.5 h-3.5 text-[#1ed760]" />
              <span>Link</span>
            </button>
          </div>
        </div>
      )}

      {!compact && spotifyState?.playlists?.length > 0 && (
        <div className="pt-2 border-t border-[#efe8dc]">
          <div className="text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-2">
            Your Spotify Playlists {isServerOAuth || isLocalOAuth ? '(Tap Play)' : ''}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {spotifyState.playlists.map((pl) => (
              <motion.div
                key={pl.id}
                whileTap={{ scale: 0.97 }}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-[#efe8dc] hover:border-[#1DB954]/45 flex items-center gap-2 shrink-0 transition-colors"
              >
                {(isServerOAuth || isLocalOAuth) && (
                  <button
                    type="button"
                    onClick={() => handlePlaybackCommand('play_context', pl.uri)}
                    className="w-5 h-5 rounded-full bg-[#1DB954] text-white flex items-center justify-center shrink-0"
                    title={`Play ${pl.name}`}
                  >
                    <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                  </button>
                )}
                <a
                  href={`https://open.spotify.com/playlist/${pl.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[#16151a] hover:text-[#1DB954] font-semibold"
                >
                  {pl.name} <span className="text-[10px] text-[#8a8578]">({pl.tracks})</span>
                </a>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {!compact && spotifyState?.topTracks?.length > 0 && (
        <div className="pt-2 border-t border-[#efe8dc] space-y-1.5">
          <div className="text-[10px] font-mono font-bold uppercase text-[#8a8578]">
            Top Workout Tracks
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {spotifyState.topTracks.slice(0, 6).map((t) => (
              <motion.button
                key={t.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() =>
                  isServerOAuth && t.uri
                    ? handlePlaybackCommand('play_track', t.uri)
                    : window.open(t.spotifyUrl || 'https://open.spotify.com', '_blank', 'noreferrer')
                }
                className="px-2.5 py-1.5 rounded-xl bg-white border border-[#efe8dc] hover:border-[#1DB954]/40 text-left flex items-center gap-2 shrink-0 max-w-[180px] transition-colors"
              >
                {t.albumArt ? (
                  <img
                    src={t.albumArt}
                    alt={t.title}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    className="w-7 h-7 rounded-lg object-cover shrink-0"
                  />
                ) : null}
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#16151a] truncate">{t.title}</div>
                  <div className="text-[10px] text-[#8a8578] truncate">{t.artist}</div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {!compact && shownRecents.length > 0 && (
        <div className="pt-2 border-t border-[#efe8dc] space-y-1.5">
          <div className="text-[10px] font-mono font-bold uppercase text-[#8a8578] flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#1DB954]" />
            <span>Recently Listened</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {shownRecents.slice(0, 3).map((item, idx) => (
              <button
                type="button"
                key={`${item.id}_${idx}`}
                onClick={() =>
                  isServerOAuth && item.uri
                    ? handlePlaybackCommand('play_track', item.uri)
                    : hasNativeBridge
                    ? window.TribeSpotifyBridge?.openSpotifyUri?.(item.spotifyUrl || 'https://open.spotify.com')
                    : window.open(item.spotifyUrl || 'https://open.spotify.com', '_blank', 'noopener,noreferrer')
                }
                className="w-full text-left flex items-center justify-between p-2 rounded-xl bg-white border border-[#efe8dc] hover:border-[#1DB954]/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#16151a] truncate">{item.title}</div>
                  <div className="text-[10px] text-[#8a8578] truncate">{item.artist}</div>
                </div>
                {isServerOAuth && item.uri ? (
                  <Play className="w-3.5 h-3.5 text-[#1DB954] fill-[#1DB954] shrink-0 ml-2" />
                ) : (
                  <ExternalLink className="w-3 h-3 text-[#8a8578] shrink-0 ml-2" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Setup & Direct Connection Modal */}
      {showSetupModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowSetupModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/65 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-[#efe8dc] p-5 shadow-2xl space-y-4 max-h-[85dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efe8dc]">
              <div className="flex items-center gap-2">
                <Music className="w-5 h-5 text-[#1DB954]" />
                <h3 className="font-condensed font-black text-lg text-[#16151a] uppercase tracking-wider">
                  Spotify Integration
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close Spotify setup"
                onClick={() => setShowSetupModal(false)}
                className="w-8 h-8 rounded-full bg-[#faf5ee] border border-[#efe8dc] text-[#8a8578] hover:text-[#16151a] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#faf5ee] border border-[#efe8dc]">
              {[
                { id: 'mobile', label: 'Phone Direct' },
                { id: 'oauth', label: 'Web OAuth' },
                { id: 'link', label: 'Track Link' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSetupTab(t.id)}
                  className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                    setupTab === t.id ? 'bg-[#1DB954] text-white shadow-sm' : 'text-[#8a8578] hover:text-[#16151a]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {setupTab === 'mobile' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-white border border-[#1DB954]/30 space-y-2">
                  <div className="font-black text-[#1DB954] uppercase text-[11px] flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" /> Zero-Login Direct Mobile Sync (Android APK)
                  </div>
                  <p className="text-[11px] text-[#4a463d] leading-relaxed">
                    Reads Spotify directly from your phone&apos;s Media Session (`com.spotify.music`) — <strong>no Spotify Developer Client ID, no API key, works on Free &amp; Premium</strong>, and syncs what you are listening to live across your profile.
                  </p>
                </div>

                {hasNativeBridge ? (
                  <div className="space-y-2">
                    <div className="p-3 rounded-xl bg-white border border-[#efe8dc] flex items-center justify-between">
                      <span className="text-[#4a463d] font-bold">Android Notification Access</span>
                      <span className={`font-mono font-bold ${nativeAccess ? 'text-[#1DB954]' : 'text-amber-600'}`}>
                        {nativeAccess ? 'GRANTED' : 'REQUIRED'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.TribeSpotifyBridge?.openNotificationAccessSettings?.()}
                      className="w-full py-2.5 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-[#07130c] font-black text-xs uppercase tracking-wider transition-colors"
                    >
                      {nativeAccess ? 'Manage Android Notification Access' : 'Enable Direct Spotify Access Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.TribeSpotifyBridge?.openSpotifyApp?.()}
                      className="w-full py-2 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-bold text-xs"
                    >
                      Open Spotify App on Phone
                    </button>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] space-y-2 text-[11px] text-[#4a463d]">
                    <p>
                      You are viewing TRIBE in a web browser. Install the <strong>TRIBE Android APK</strong> so TRIBE can also read Spotify Media Sessions directly on your phone without extra permissions.
                    </p>
                    <a
                      href="https://github.com/tarang18/gymtrack/releases/download/android-latest/tribe-gymtrack-android.apk"
                      target="_blank"
                      rel="noreferrer"
                      className="block w-full py-2.5 text-center rounded-xl bg-[#1DB954] text-black font-black uppercase tracking-wider"
                    >
                      Download TRIBE Android APK
                    </a>
                  </div>
                )}
              </div>
            )}

            {setupTab === 'oauth' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-white border border-[#1DB954]/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#16151a]">1-Tap Spotify Sign-In</span>
                    <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full ${serverSpotifyEnabled ? 'bg-[#faf5ee] text-[#1DB954]' : 'bg-amber-500/15 text-amber-700'}`}>
                      {serverSpotifyEnabled ? 'Ready' : 'Needs Server Keys'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8a8578] leading-relaxed">
                    {serverSpotifyEnabled
                      ? 'Tokens stay encrypted (AES-256-GCM) on the backend and sync your profile, active devices, live playback, playlists, and top workout tracks.'
                      : 'Add SPOTIFY_CLIENT_ID & SPOTIFY_CLIENT_SECRET on Vercel to enable 1-tap OAuth without pasting any keys.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleOneTapSpotifyConnect({ switchAccount: false })}
                      className="flex-1 py-2.5 rounded-xl bg-[#1DB954] hover:brightness-105 text-[#07130c] font-black text-xs uppercase tracking-wider"
                    >
                      {isServerOAuth ? 'Reconnect Spotify' : 'Continue with Spotify'}
                    </button>
                    {isServerOAuth && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOneTapSpotifyConnect({ switchAccount: true })}
                          className="px-3 py-2.5 rounded-xl bg-[#faf5ee] border border-[#efe8dc] text-[#16151a] font-bold text-xs"
                        >
                          Switch Account
                        </button>
                        <button
                          type="button"
                          onClick={handleDisconnect}
                          className="px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 font-bold text-xs flex items-center gap-1"
                        >
                          <Unlink className="w-3.5 h-3.5" /> Disconnect
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {availableDevices.length > 0 && (
                  <div className="p-3 rounded-2xl bg-white border border-[#efe8dc] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold uppercase text-[#8a8578]">Playback Devices</span>
                      <button
                        type="button"
                        onClick={handleRefreshDevices}
                        className="text-[10px] font-bold text-[#1DB954] hover:underline flex items-center gap-1"
                      >
                        <RefreshCw className={`w-3 h-3 ${isRefreshingDevices ? 'animate-spin' : ''}`} />
                        Refresh
                      </button>
                    </div>
                    {availableDevices.map((dev) => (
                      <button
                        type="button"
                        key={dev.id || dev.name}
                        onClick={() => dev.id && handlePlaybackCommand('transfer_device', dev.id, dev.id)}
                        className={`w-full p-2 rounded-xl border text-left flex items-center justify-between text-xs ${
                          isSpotifyDeviceActive(dev)
                            ? 'bg-[#1DB954]/10 border-[#1DB954]/50 text-[#16151a]'
                            : 'bg-[#faf5ee] border-[#efe8dc] text-[#4a463d]'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {dev.type === 'Smartphone' ? (
                            <Smartphone className="w-3.5 h-3.5 text-[#1DB954]" />
                          ) : (
                            <Laptop className="w-3.5 h-3.5 text-[#8a8578]" />
                          )}
                          <span className="truncate font-bold">{dev.name}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[#1DB954] font-bold">
                          {busyDeviceId === dev.id ? 'Switching...' : isSpotifyDeviceActive(dev) ? 'Active' : 'Use'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowAdvancedOAuth((v) => !v)}
                  className="w-full py-2 px-3 rounded-xl bg-[#faf5ee] border border-[#efe8dc] text-[11px] font-bold text-[#8a8578] hover:text-[#16151a] flex items-center justify-between"
                >
                  <span>Manual Developer Client ID (Advanced PKCE)</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdvancedOAuth ? 'rotate-180' : ''}`} />
                </button>

                {showAdvancedOAuth && (
                  <div className="space-y-3 pt-1">
                    <div className="text-xs text-[#4a463d] space-y-2 leading-relaxed">
                      <div className="p-3 rounded-2xl bg-white border border-[#efe8dc] space-y-2 font-mono text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#1DB954] font-bold">1. Spotify Developer App:</span>
                          <a
                            href="https://developer.spotify.com/dashboard"
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#16151a] hover:text-[#1DB954] underline flex items-center gap-1"
                          >
                            <span>Dashboard</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="text-[#1DB954] font-bold">2. Redirect URI:</div>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 bg-[#faf5ee] border border-[#e8e0d2] px-2.5 py-1.5 rounded-lg text-[#16151a] truncate">{redirectUri}</code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(redirectUri);
                              setCopiedRedirect(true);
                              setTimeout(() => setCopiedRedirect(false), 2000);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#faf5ee] text-[#16151a] font-bold flex items-center gap-1 shrink-0"
                          >
                            {copiedRedirect ? <Check className="w-3 h-3 text-[#ff5a1f]" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedRedirect ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <form onSubmit={handleStartSpotifyOAuth} className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase text-[#8a8578] mb-1">
                          3. Paste Spotify Client ID
                        </label>
                        <input
                          type="text"
                          value={clientId}
                          onChange={(e) => setClientId(e.target.value)}
                          placeholder="32-char Client ID"
                          className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] font-mono focus:outline-none focus:border-[#1DB954]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          className="flex-1 py-2.5 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-[#07130c] font-black text-xs uppercase tracking-wider transition-colors"
                        >
                          {isLocalOAuth ? 'Re-authorize Spotify' : 'Authorize via Spotify'}
                        </button>
                        {isLocalOAuth && (
                          <button
                            type="button"
                            onClick={handleDisconnect}
                            className="px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 font-bold text-xs flex items-center gap-1"
                          >
                            <Unlink className="w-3.5 h-3.5" /> Disconnect
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {setupTab === 'link' && (
              <form onSubmit={handleSavePinnedSession} className="space-y-3">
                <div className="p-3 rounded-2xl bg-white border border-[#efe8dc] space-y-2">
                  <label className="block text-[10px] font-mono uppercase text-[#1DB954]">
                    Paste Spotify Track/Playlist Link (Auto-Fetches Cover &amp; Title)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={spotifyLinkInput}
                      onChange={(e) => setSpotifyLinkInput(e.target.value)}
                      placeholder="https://open.spotify.com/track/..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#faf5ee] border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#1DB954] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleFetchSpotifyLink}
                      disabled={fetchingLink}
                      className="px-3 py-2 rounded-xl bg-[#1DB954] text-black font-black text-xs uppercase flex items-center gap-1 shrink-0"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>{fetchingLink ? '...' : 'Fetch'}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Track Title</label>
                  <input
                    type="text"
                    value={pinTrack}
                    onChange={(e) => setPinTrack(e.target.value)}
                    placeholder="e.g. Till I Collapse"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Artist</label>
                    <input
                      type="text"
                      value={pinArtist}
                      onChange={(e) => setPinArtist(e.target.value)}
                      placeholder="e.g. Eminem"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#8a8578] mb-1">Tempo (BPM)</label>
                    <input
                      type="number"
                      value={pinBpm}
                      onChange={(e) => setPinBpm(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#efe8dc] text-xs text-[#16151a] font-mono focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-black text-xs uppercase tracking-wider"
                >
                  Save &amp; Display Track
                </button>
              </form>
            )}
          </div>
        </div>,
        document.body
      ) : null)}
    </motion.div>
  );
}
