import { apiControlSpotifyPlayback, apiFetchSpotifyDevices, apiFetchSpotifyLive } from './apiClient';

export const SPOTIFY_CLIENT_ID_KEY = 'gymtrack_spotify_client_id';
export const SPOTIFY_TOKEN_KEY = 'gymtrack_spotify_oauth';

export function isSpotifyDeviceActive(device) {
  return Boolean(device?.isActive ?? device?.is_active);
}

export function getSpotifyDeviceCategory(device) {
  const type = String(device?.type || '').toLowerCase();
  if (type === 'smartphone' || type === 'tablet') return 'smartphone';
  if (type === 'computer') return 'computer';
  if (type === 'tv' || type === 'cast_video' || type === 'stb') return 'tv';
  return 'speaker';
}

export function formatSpotifyMs(ms = 0) {
  const totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function getActiveSpotifyDevice(spotifyState) {
  const list = Array.isArray(spotifyState?.devices) ? spotifyState.devices : [];
  return list.find((d) => isSpotifyDeviceActive(d)) || null;
}

export function getSpotifyDeviceLabel(spotifyState) {
  const active = getActiveSpotifyDevice(spotifyState);
  if (active?.name) return active.name;
  const trackDevice = spotifyState?.currentTrack?.deviceName;
  if (trackDevice && trackDevice !== 'Recently Played' && trackDevice !== 'Spotify App') {
    return trackDevice;
  }
  const list = Array.isArray(spotifyState?.devices) ? spotifyState.devices : [];
  if (list.length > 0) return list[0].name;
  return '';
}

export function hasAndroidSpotifyBridge() {
  return typeof window !== 'undefined' && Boolean(window.TribeSpotifyBridge);
}

export function wakeNativeSpotifyDevice(spotifyState) {
  if (typeof window === 'undefined') return false;
  const fallbackTarget = spotifyState?.playlists?.[0]?.uri || spotifyState?.currentTrack?.uri || '';
  const trackUrl = spotifyState?.currentTrack?.spotifyUrl;
  if (window.TribeSpotifyBridge?.wakeSpotifyPlayback) {
    return Boolean(window.TribeSpotifyBridge.wakeSpotifyPlayback(fallbackTarget));
  }
  if (window.TribeSpotifyBridge?.openSpotifyApp) {
    return Boolean(window.TribeSpotifyBridge.openSpotifyApp());
  }
  window.open(trackUrl || 'https://open.spotify.com', '_blank', 'noopener,noreferrer');
  return true;
}

/**
 * Shared Spotify Connect device & playback control dispatcher across
 * SpotifyMonitorCard and SpotifyMiniPlayer.
 */
export async function executeSpotifyPlaybackAction({
  action,
  payload = null,
  deviceId = null,
  spotifyState,
  setSpotifyState,
  refreshLive,
  getPkceAccessToken
}) {
  const isPlayingNow = Boolean(spotifyState?.currentTrack?.isPlaying);
  const isServerOAuth = spotifyState?.mode === 'server-oauth' && Boolean(spotifyState?.connected);
  const hasNativeBridge = hasAndroidSpotifyBridge();

  if (isServerOAuth) {
    const res = await apiControlSpotifyPlayback({
      action,
      payload,
      isCurrentlyPlaying: isPlayingNow,
      deviceId
    });

    if (res?.ok) {
      if (setSpotifyState) {
        setSpotifyState((prev) => {
          const prevTrack = prev?.currentTrack;
          const nextDevices = Array.isArray(res.data?.devices)
            ? res.data.devices
            : prev?.devices || [];
          const nextDevice = res.data?.activatedDevice || nextDevices.find((d) => isSpotifyDeviceActive(d));
          const nextTrack = prevTrack
            ? {
                ...prevTrack,
                isPlaying:
                  action === 'toggle'
                    ? !prevTrack.isPlaying
                    : action === 'transfer_device' || action === 'play_context' || action === 'play_track'
                    ? true
                    : prevTrack.isPlaying,
                deviceId: nextDevice?.id || prevTrack.deviceId,
                deviceName: nextDevice?.name || prevTrack.deviceName,
                deviceType: nextDevice?.type || prevTrack.deviceType
              }
            : prevTrack;
          return {
            ...(prev || {}),
            devices: nextDevices,
            currentTrack: nextTrack
          };
        });
      }
      if (refreshLive) {
        setTimeout(() => refreshLive(true), action === 'transfer_device' ? 450 : 650);
      }
      return { ok: true, data: res.data };
    }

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
      return {
        ok: false,
        status: 401,
        code: 'SPOTIFY_RECONNECT_REQUIRED',
        reconnectRequired: true,
        error: res?.data?.error || 'Spotify session expired. Please tap Reconnect Spotify.'
      };
    }

    if (res?.data?.code === 'NO_ACTIVE_DEVICE' || res?.status === 404) {
      if (res?.data?.devices && setSpotifyState) {
        setSpotifyState((prev) => ({ ...(prev || {}), devices: res.data.devices }));
      }
      return {
        ok: false,
        code: 'NO_ACTIVE_DEVICE',
        devices: res?.data?.devices || [],
        error: res?.data?.error || res?.error || 'No active Spotify device found.'
      };
    }

    if (
      res?.status === 502 ||
      res?.status === 503 ||
      res?.data?.code === 'SPOTIFY_UPSTREAM_RETRY' ||
      /bad gateway|service unavailable/i.test(res?.data?.error || res?.error || '')
    ) {
      if (hasNativeBridge && ['toggle', 'next', 'previous'].includes(action)) {
        const ok = window.TribeSpotifyBridge.sendMediaAction(action);
        if (ok) {
          setTimeout(() => window.TribeSpotifyBridge?.refreshPlaybackAsync?.(), 450);
          return { ok: true, viaNative: true };
        }
      }
      if (res?.data?.devices && setSpotifyState) {
        setSpotifyState((prev) => ({ ...(prev || {}), devices: res.data.devices }));
      }
      return {
        ok: false,
        status: res?.status || 503,
        code: 'SPOTIFY_UPSTREAM_RETRY',
        devices: res?.data?.devices || spotifyState?.devices || [],
        error: 'Spotify Connect is asleep or busy right now — tap Wake Spotify or pick a device below.'
      };
    }

    if (res?.status === 403 && hasNativeBridge && ['toggle', 'next', 'previous'].includes(action)) {
      const ok = window.TribeSpotifyBridge.sendMediaAction(action);
      if (ok) {
        setTimeout(() => window.TribeSpotifyBridge?.refreshPlaybackAsync?.(), 450);
        return { ok: true, viaNative: true };
      }
    }

    return {
      ok: false,
      status: res?.status || 400,
      code: res?.data?.code,
      error: res?.data?.error || res?.error || 'Unable to control Spotify playback.'
    };
  }

  // Fallback: Android NotificationListener MediaSession controls
  if (hasNativeBridge && window.TribeSpotifyBridge?.hasNotificationAccess?.() && ['toggle', 'next', 'previous'].includes(action)) {
    const ok = window.TribeSpotifyBridge.sendMediaAction(action);
    if (ok) {
      setTimeout(() => window.TribeSpotifyBridge?.refreshPlaybackAsync?.(), 450);
      return { ok: true, viaNative: true };
    }
  }

  // Fallback: Local PKCE token playback control
  if (getPkceAccessToken) {
    const token = await getPkceAccessToken();
    if (!token) {
      return { ok: false, error: 'Connect Spotify first to control playback.' };
    }
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    const withDevice = (base) => {
      if (!deviceId) return base;
      return `${base}${base.includes('?') ? '&' : '?'}device_id=${encodeURIComponent(deviceId)}`;
    };

    let res;
    if (action === 'toggle') {
      res = await fetch(withDevice(`https://api.spotify.com/v1/me/player/${isPlayingNow ? 'pause' : 'play'}`), {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
    } else if (action === 'next' || action === 'previous') {
      res = await fetch(withDevice(`https://api.spotify.com/v1/me/player/${action}`), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
    } else if (action === 'play_context') {
      res = await fetch(withDevice('https://api.spotify.com/v1/me/player/play'), {
        method: 'PUT',
        headers,
        body: JSON.stringify({ context_uri: payload })
      });
    } else if (action === 'play_track') {
      res = await fetch(withDevice('https://api.spotify.com/v1/me/player/play'), {
        method: 'PUT',
        headers,
        body: JSON.stringify({ uris: [payload] })
      });
    } else if (action === 'transfer_device') {
      const targetId = payload || deviceId;
      res = await fetch('https://api.spotify.com/v1/me/player', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ device_ids: [targetId], play: true })
      });
    }

    if (res?.ok || res?.status === 204) {
      if (refreshLive) setTimeout(() => refreshLive(true), 500);
      return { ok: true };
    }
    if (res?.status === 404) {
      return {
        ok: false,
        code: 'NO_ACTIVE_DEVICE',
        error: 'Spotify is asleep right now — open Spotify on your phone or PC, then tap Play.'
      };
    }
    return {
      ok: false,
      status: res?.status,
      error: res?.status === 403 ? 'Spotify Premium is required for remote playback control.' : `Spotify returned HTTP ${res?.status}`
    };
  }

  return { ok: false, error: 'Connect Spotify to control playback.' };
}

export async function refreshSpotifyDevicesOnly({ spotifyState, setSpotifyState }) {
  if (spotifyState?.mode !== 'server-oauth' || !spotifyState?.connected) {
    return null;
  }
  const res = await apiFetchSpotifyDevices();
  if (
    res?.status === 401 ||
    res?.data?.code === 'SPOTIFY_RECONNECT_REQUIRED' ||
    (res?.ok && res?.data?.hasServerToken === false)
  ) {
    setSpotifyState?.((prev) => ({
      ...(prev || {}),
      connected: false,
      mode: 'needs-reconnect',
      reconnectRequired: true,
      hasServerToken: false
    }));
    return [];
  }
  if (res?.ok && Array.isArray(res.data?.devices) && !res.data?.upstreamTransientError) {
    setSpotifyState?.((prev) => ({
      ...(prev || {}),
      devices: res.data.devices
    }));
    return res.data.devices;
  }
  const live = await apiFetchSpotifyLive();
  if (live?.status === 401 || live?.data?.code === 'SPOTIFY_RECONNECT_REQUIRED') {
    setSpotifyState?.((prev) => ({
      ...(prev || {}),
      connected: false,
      mode: 'needs-reconnect',
      reconnectRequired: true,
      hasServerToken: false
    }));
    return [];
  }
  if (live?.ok && live.data && !live.data.upstreamTransientError) {
    setSpotifyState?.((prev) => ({ ...(prev || {}), ...live.data }));
    return live.data.devices || [];
  }
  return null;
}
