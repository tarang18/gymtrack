import {
  buildAndroidOAuthReturnResponse,
  encryptSecretJson,
  decryptSecretJson,
  signHmacState,
  verifyHmacState
} from './cryptoVault.js';
import { DEFAULT_DATABASE, createFreshProfileSnapshot } from '../src/data/defaultData.js';

export const SPOTIFY_OAUTH_SCOPES = [
  'user-read-email',
  'user-read-private',
  'user-read-currently-playing',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-recently-played',
  'user-top-read',
  'playlist-read-private',
  'playlist-read-collaborative'
].join(' ');

const ALLOWED_RETURN_ORIGINS = [
  'https://tarang18.github.io',
  'https://gymtrack-tribe.vercel.app',
  'https://gymtrack.tribe-gymtrack.workers.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5050'
];

export function getSpotifyOAuthSettings(headers = {}) {
  const clientId = String(process.env.SPOTIFY_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.SPOTIFY_CLIENT_SECRET || '').trim();
  const host = headers['x-forwarded-host'] || headers.host || 'gymtrack-tribe.vercel.app';
  const proto = String(headers['x-forwarded-proto'] || '').includes('http')
    ? String(headers['x-forwarded-proto']).split(',')[0].trim()
    : host.startsWith('localhost') || host.startsWith('127.')
    ? 'http'
    : 'https';
  const origin = `${proto}://${host}`;
  return {
    spotifyEnabled: Boolean(clientId && clientSecret),
    spotifyClientId: clientId,
    spotifyRedirectUri: String(
      process.env.SPOTIFY_REDIRECT_URI || `${origin}/api/integrations/spotify/auth/callback`
    ).trim(),
    clientSecret
  };
}

function isAllowedReturnTarget(rawUrl) {
  if (!rawUrl) return false;
  const trimmed = String(rawUrl).trim();
  if (trimmed.startsWith('tribe://auth')) return true;
  try {
    const parsed = new URL(trimmed);
    return ALLOWED_RETURN_ORIGINS.includes(parsed.origin);
  } catch {
    return false;
  }
}

function buildReturnUrl(returnTo, paramsObj) {
  if (returnTo.startsWith('tribe://auth')) {
    return `tribe://auth?${new URLSearchParams(paramsObj).toString()}`;
  }
  const target = new URL(returnTo);
  for (const [k, v] of Object.entries(paramsObj)) {
    target.searchParams.set(k, v);
  }
  return target.toString();
}

function secretScopeKey(accountId) {
  return `spotify_secret_${String(accountId || '').replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export function normalizeSpotifyTrackItem(
  item,
  { isPlaying = false, progressMs = 0, device = null, context = null, tempoBpm = null, energy = null } = {}
) {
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
    bpm: tempoBpm ? Math.round(tempoBpm) : null,
    energyPercent: typeof energy === 'number' ? Math.round(energy * 100) : null,
    deviceId: device?.id || null,
    deviceName: device?.name || (isPlaying ? 'Spotify App' : 'Recently Played'),
    deviceType: device?.type || '',
    volumePercent: typeof device?.volume_percent === 'number' ? device.volume_percent : null,
    contextUri: context?.uri || null,
    uri: item.uri || null,
    spotifyUrl: item.external_urls?.spotify || 'https://open.spotify.com',
    syncedAt: new Date().toISOString()
  };
}

async function fetchSpotifyWithRetry(fetchFn, url, options = {}, retries = 1) {
  let lastRes = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetchFn(url, options);
      lastRes = res;
      if (res.status !== 502 && res.status !== 503 && res.status !== 504) {
        return res;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 180 * (attempt + 1)));
      }
    } catch {
      lastRes = {
        ok: false,
        status: 503,
        text: async () => '',
        json: async () => null
      };
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 180 * (attempt + 1)));
      }
    }
  }
  return lastRes || { ok: false, status: 503, text: async () => '', json: async () => null };
}

async function refreshServerSpotifyToken({ refreshToken, settings, fetchFn = fetch }) {
  if (!refreshToken || !settings?.spotifyEnabled) return null;
  const authHeader = Buffer.from(`${settings.spotifyClientId}:${settings.clientSecret}`).toString('base64');
  const res = await fetchSpotifyWithRetry(fetchFn, 'https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    }).toString()
  });
  if (!res.ok) return null;
  const json = await res.json().catch(() => null);
  if (!json?.access_token) return null;
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token || refreshToken,
    expiresAt: Date.now() + (json.expires_in || 3600) * 1000,
    scope: json.scope || SPOTIFY_OAUTH_SCOPES
  };
}

function normalizeSpotifyDevices(rawDevices = []) {
  return (Array.isArray(rawDevices) ? rawDevices : []).map((d) => ({
    id: d.id,
    name: d.name,
    type: d.type,
    isActive: Boolean(d.is_active ?? d.isActive),
    isRestricted: Boolean(d.is_restricted ?? d.isRestricted),
    volumePercent: d.volume_percent ?? d.volumePercent ?? null
  }));
}

async function fetchAvailableSpotifyDevices(accessToken, fetchFn = fetch) {
  try {
    const res = await fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/player/devices', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) return [];
    const json = await res.json().catch(() => ({}));
    return normalizeSpotifyDevices(json.devices);
  } catch {
    return [];
  }
}

function pickPreferredSpotifyDevice(devices = [], preferredDeviceId = null) {
  const usable = devices.filter((d) => d?.id && !d.isRestricted);
  if (preferredDeviceId) {
    const exact = usable.find((d) => d.id === preferredDeviceId);
    if (exact) return exact;
  }
  return (
    usable.find((d) => d.isActive) ||
    usable.find((d) => d.type === 'Smartphone') ||
    usable[0] ||
    null
  );
}

function appendDeviceQuery(url, deviceId) {
  if (!deviceId) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}device_id=${encodeURIComponent(deviceId)}`;
}

function buildSpotifyControlRequest({ action, payload, isCurrentlyPlaying, deviceId }) {
  if (action === 'toggle') {
    const endpoint = isCurrentlyPlaying ? 'pause' : 'play';
    return {
      url: appendDeviceQuery(`https://api.spotify.com/v1/me/player/${endpoint}`, deviceId),
      spMethod: 'PUT',
      spBody: undefined
    };
  }
  if (action === 'next' || action === 'previous') {
    return {
      url: appendDeviceQuery(`https://api.spotify.com/v1/me/player/${action}`, deviceId),
      spMethod: 'POST',
      spBody: undefined
    };
  }
  if (action === 'play_context') {
    return {
      url: appendDeviceQuery('https://api.spotify.com/v1/me/player/play', deviceId),
      spMethod: 'PUT',
      spBody: JSON.stringify({ context_uri: payload })
    };
  }
  if (action === 'play_track') {
    return {
      url: appendDeviceQuery('https://api.spotify.com/v1/me/player/play', deviceId),
      spMethod: 'PUT',
      spBody: JSON.stringify({ uris: [payload] })
    };
  }
  if (action === 'transfer_device') {
    const targetDeviceId = payload || deviceId;
    if (!targetDeviceId) return null;
    return {
      url: 'https://api.spotify.com/v1/me/player',
      spMethod: 'PUT',
      spBody: JSON.stringify({ device_ids: [targetDeviceId], play: true })
    };
  }
  return null;
}

export async function fetchCompleteSpotifyData(accessToken, { fetchFn = fetch } = {}) {
  const headers = { Authorization: `Bearer ${accessToken}` };

  const [meRes, playerRes, devicesRes, playlistsRes, recentRes, topTracksRes] = await Promise.all([
    fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me', { headers }),
    fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/player?additional_types=track,episode', { headers }),
    fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/player/devices', { headers }),
    fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/playlists?limit=20', { headers }),
    fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/player/recently-played?limit=15', { headers }),
    fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/top/tracks?limit=10&time_range=short_term', { headers })
  ]);

  if (meRes.status === 401 || playerRes.status === 401) {
    return { unauthorized: true };
  }
  if ((meRes.status >= 500 || playerRes.status >= 500) && !meRes.ok && !playerRes.ok && !devicesRes.ok && !recentRes.ok) {
    return {
      upstreamError: true,
      status: meRes.status >= 500 ? meRes.status : playerRes.status,
      error: 'Spotify servers are briefly busy. Keeping your synced session.'
    };
  }
  if (meRes.status === 403) {
    const rawErr = await meRes.text().catch(() => '');
    let parsedErr = '';
    try {
      parsedErr = JSON.parse(rawErr)?.error?.message || '';
    } catch {
      parsedErr = rawErr;
    }
    const devBlocked = /not.*registered|allowlist|developer/i.test(parsedErr || rawErr);
    return {
      forbidden: true,
      error: devBlocked
        ? 'Spotify access denied: add this Spotify email in Spotify Developer Dashboard -> Users and Access (Development Mode).'
        : parsedErr || 'Spotify denied account access (HTTP 403). Please check Spotify permissions and reconnect.'
    };
  }

  let spotifyProfile = null;
  if (meRes.ok) {
    const me = await meRes.json().catch(() => null);
    if (me?.id) {
      spotifyProfile = {
        id: me.id,
        displayName: me.display_name || me.id,
        email: me.email || '',
        country: me.country || '',
        product: me.product || 'free',
        followers: me.followers?.total ?? 0,
        avatarUrl: me.images?.[0]?.url || '',
        profileUrl: me.external_urls?.spotify || ''
      };
    }
  }

  let devices = [];
  if (devicesRes.ok) {
    const dJson = await devicesRes.json().catch(() => ({}));
    devices = normalizeSpotifyDevices(dJson.devices);
  }

  let playlists = [];
  if (playlistsRes.ok) {
    const plJson = await playlistsRes.json().catch(() => ({}));
    playlists = (plJson.items || []).map((p) => ({
      id: p.id,
      name: p.name,
      uri: p.uri,
      tracks: p.tracks?.total || 0,
      image: p.images?.[0]?.url || '',
      owner: p.owner?.display_name || ''
    }));
  }

  let activeTrack = null;
  if (playerRes.status === 200) {
    const pJson = await playerRes.json().catch(() => null);
    if (pJson?.item) {
      activeTrack = normalizeSpotifyTrackItem(pJson.item, {
        isPlaying: pJson.is_playing,
        progressMs: pJson.progress_ms,
        device: pJson.device,
        context: pJson.context
      });
    }
  } else {
    const cpRes = await fetchFn(
      'https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode',
      { headers }
    );
    if (cpRes.status === 200) {
      const cpJson = await cpRes.json().catch(() => null);
      if (cpJson?.item) {
        activeTrack = normalizeSpotifyTrackItem(cpJson.item, {
          isPlaying: cpJson.is_playing,
          progressMs: cpJson.progress_ms,
          context: cpJson.context
        });
      }
    }
  }

  let recentTracks = [];
  if (recentRes.ok) {
    const rJson = await recentRes.json().catch(() => ({}));
    recentTracks = (rJson.items || [])
      .map((row) => ({
        ...normalizeSpotifyTrackItem(row.track, { isPlaying: false, progressMs: 0 }),
        playedAt: row.played_at
      }))
      .filter(Boolean);
    if (!activeTrack && recentTracks.length > 0) {
      activeTrack = recentTracks[0];
    }
  }

  let topTracks = [];
  if (topTracksRes.ok) {
    const tJson = await topTracksRes.json().catch(() => ({}));
    topTracks = (tJson.items || [])
      .map((item) => normalizeSpotifyTrackItem(item, { isPlaying: false, progressMs: 0 }))
      .filter(Boolean);
  }

  // Enrich active track with tempo (BPM) + energy if permitted cleanly
  if (activeTrack?.id && !String(activeTrack.id).startsWith('sp_')) {
    try {
      const afRes = await fetchFn(`https://api.spotify.com/v1/audio-features/${encodeURIComponent(activeTrack.id)}`, {
        headers
      });
      if (afRes.ok) {
        const af = await afRes.json().catch(() => null);
        if (af?.tempo) {
          activeTrack = {
            ...activeTrack,
            bpm: Math.round(af.tempo),
            energyPercent: typeof af.energy === 'number' ? Math.round(af.energy * 100) : null
          };
        }
      }
    } catch {
      // Non-fatal audio-features restriction fallback
    }
  }

  return {
    connected: true,
    mode: 'server-oauth',
    spotifyProfile,
    currentTrack: activeTrack,
    devices,
    playlists,
    recentTracks,
    topTracks,
    lastSyncedAt: new Date().toISOString()
  };
}

async function getValidServerSpotifyToken({
  accountId,
  headers,
  loadScope,
  saveScope,
  fetchFn = fetch
}) {
  const envelope = await loadScope(secretScopeKey(accountId));
  const stored = decryptSecretJson(envelope);
  if (!stored?.accessToken) return null;

  const settings = getSpotifyOAuthSettings(headers);
  if (stored.expiresAt && Date.now() > stored.expiresAt - 60000) {
    const refreshed = await refreshServerSpotifyToken({
      refreshToken: stored.refreshToken,
      settings,
      fetchFn
    });
    if (refreshed?.accessToken) {
      await saveScope(encryptSecretJson(refreshed), secretScopeKey(accountId));
      return { token: refreshed.accessToken, settings, stored: refreshed };
    }
  }

  return { token: stored.accessToken, settings, stored };
}

export async function handleSpotifyOAuthRoutes({
  pathname,
  method,
  headers = {},
  searchParams = new URLSearchParams(),
  getBody,
  loadScope,
  saveScope,
  resolveAccountSession,
  appendActivity,
  fetchFn = fetch
}) {
  // 1. Start 1-Tap Server-Side Spotify OAuth (Web + Android APK)
  if (pathname === '/api/integrations/spotify/auth/start' && method === 'GET') {
    const settings = getSpotifyOAuthSettings(headers);
    if (!settings.spotifyEnabled) {
      return {
        status: 503,
        body: {
          error: 'Spotify 1-tap OAuth requires SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET on Vercel.'
        }
      };
    }

    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (!resolved.authenticated || !resolved.account?.id) {
      return { status: 401, body: { error: 'Sign in to your TRIBE profile first before connecting Spotify.' } };
    }

    const platform = searchParams.get('platform') || 'web';
    const handoff = String(searchParams.get('handoff') || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);
    const switchAccount = searchParams.get('switchAccount') === '1' || searchParams.get('showDialog') === '1';
    const rawReturnTo =
      searchParams.get('returnTo') ||
      (platform === 'android' ? 'tribe://auth' : 'https://tarang18.github.io/gymtrack/');
    const returnTo = isAllowedReturnTarget(rawReturnTo)
      ? rawReturnTo
      : 'https://tarang18.github.io/gymtrack/';

    const state = signHmacState({
      accountId: resolved.account.id,
      returnTo,
      platform,
      handoff,
      exp: Date.now() + 10 * 60 * 1000
    });

    const authUrl = new URL('https://accounts.spotify.com/authorize');
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', settings.spotifyClientId);
    authUrl.searchParams.set('scope', SPOTIFY_OAUTH_SCOPES);
    authUrl.searchParams.set('redirect_uri', settings.spotifyRedirectUri);
    authUrl.searchParams.set('state', state);
    if (switchAccount) {
      authUrl.searchParams.set('show_dialog', 'true');
    }

    return {
      status: 302,
      redirectUrl: authUrl.toString(),
      body: { redirectUrl: authUrl.toString() }
    };
  }

  // 2. Callback -> exchange code on backend, encrypt tokens, fetch complete Spotify data, redirect cleanly
  if (pathname === '/api/integrations/spotify/auth/callback' && method === 'GET') {
    const settings = getSpotifyOAuthSettings(headers);
    const code = searchParams.get('code') || '';
    const state = searchParams.get('state') || '';
    const oauthErr = searchParams.get('error') || '';
    const parsed = verifyHmacState(state);
    const returnTo =
      parsed?.returnTo && isAllowedReturnTarget(parsed.returnTo)
        ? parsed.returnTo
        : 'https://tarang18.github.io/gymtrack/';

    const saveHandoffOutcome = async (payload) => {
      const hId = parsed?.handoff;
      if (!hId) return;
      try {
        await saveScope({ ...payload, exp: Date.now() + 5 * 60 * 1000 }, `oauth_spotify_handoff_${hId}`);
      } catch {
        // Non-fatal handoff cache failure
      }
    };

    const respondSpotifyReturn = (paramsObj, fallbackBody) =>
      buildAndroidOAuthReturnResponse({
        returnTo,
        paramsObj,
        badgeLabel: 'TRIBE Spotify',
        successHeading: 'Spotify Connected',
        errorHeading: 'Spotify Connection Cancelled',
        fallbackBody
      });

    if (oauthErr || !code || !parsed?.accountId || !settings.spotifyEnabled) {
      const errMsg = oauthErr || 'Spotify authorization cancelled or expired.';
      await saveHandoffOutcome({ spotifyError: errMsg });
      return respondSpotifyReturn(
        { spotifyError: errMsg },
        { error: oauthErr || 'Spotify callback failed' }
      );
    }

    try {
      const basicAuth = Buffer.from(`${settings.spotifyClientId}:${settings.clientSecret}`).toString('base64');
      const tokenRes = await fetchSpotifyWithRetry(fetchFn, 'https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: settings.spotifyRedirectUri
        }).toString()
      });

      const tokens = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokens?.access_token) {
        const errMsg = tokens?.error_description || 'Spotify token exchange failed.';
        await saveHandoffOutcome({ spotifyError: errMsg });
        return respondSpotifyReturn(
          { spotifyError: errMsg },
          { error: 'Spotify token exchange failed' }
        );
      }

      const secretRecord = {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || '',
        expiresAt: Date.now() + (tokens.expires_in || 3600) * 1000,
        scope: tokens.scope || SPOTIFY_OAUTH_SCOPES,
        updatedAt: new Date().toISOString()
      };
      await saveScope(encryptSecretJson(secretRecord), secretScopeKey(parsed.accountId));

      const completeData = await fetchCompleteSpotifyData(tokens.access_token, { fetchFn });
      if (completeData?.forbidden) {
        await saveHandoffOutcome({ spotifyError: completeData.error });
        return respondSpotifyReturn(
          { spotifyError: completeData.error },
          { error: completeData.error }
        );
      }
      const acctScope = `acct_${parsed.accountId}`;
      const db = (await loadScope(acctScope)) || createFreshProfileSnapshot({ name: 'Athlete' });
      const normalizedConnectData = completeData?.upstreamError
        ? {
            connected: true,
            mode: 'server-oauth',
            reconnectRequired: false,
            lastSyncedAt: new Date().toISOString()
          }
        : completeData;
      db.spotifyState = {
        ...(db.spotifyState || DEFAULT_DATABASE.spotifyState),
        ...normalizedConnectData
      };
      if (Array.isArray(db.profiles) && db.activeProfileId) {
        db.profiles = db.profiles.map((p) =>
          p.id === db.activeProfileId && p.data
            ? { ...p, data: { ...p.data, spotifyState: db.spotifyState } }
            : p
        );
      }
      appendActivity?.(db, {
        type: 'spotify',
        title: 'Connected Spotify Account',
        description: `${completeData?.spotifyProfile?.displayName || 'Spotify'} • ${completeData?.playlists?.length || 0} playlists synced`,
        icon: 'Music',
        badgeColor: 'lime'
      });
      await saveScope(db, acctScope);
      await saveHandoffOutcome({
        spotifyStatus: 'connected',
        spotifyProfile: completeData?.spotifyProfile || null
      });

      return respondSpotifyReturn(
        { spotify: 'connected' },
        { success: true, redirectUrl: buildReturnUrl(returnTo, { spotify: 'connected' }) }
      );
    } catch (err) {
      const errMsg = err?.message || 'Unable to complete Spotify sign-in.';
      await saveHandoffOutcome({ spotifyError: errMsg });
      return respondSpotifyReturn(
        { spotifyError: errMsg },
        { error: errMsg }
      );
    }
  }

  // 2b. Poll Chrome Custom Tabs handoff state (for seamless Android 1-tap connect)
  if (pathname === '/api/integrations/spotify/auth/poll' && method === 'GET') {
    const handoff = String(searchParams.get('handoff') || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);
    if (!handoff) {
      return { status: 400, body: { error: 'Missing handoff ID.' } };
    }
    const entry = await loadScope(`oauth_spotify_handoff_${handoff}`);
    if (!entry) {
      return { status: 200, body: { status: 'pending' } };
    }
    if (!entry.exp || Date.now() > entry.exp) {
      return { status: 200, body: { status: 'expired', error: 'Spotify sign-in timed out. Please try again.' } };
    }
    await saveScope(null, `oauth_spotify_handoff_${handoff}`).catch(() => {});
    if (entry.spotifyError) {
      return { status: 200, body: { status: 'error', error: entry.spotifyError } };
    }
    if (entry.spotifyStatus === 'connected') {
      return { status: 200, body: { status: 'ready', spotifyStatus: 'connected', spotifyProfile: entry.spotifyProfile || null } };
    }
    return { status: 200, body: { status: 'pending' } };
  }

  // 3. Authenticated live complete Spotify fetch (auto-refreshes server token)
  if (pathname === '/api/integrations/spotify/live' && method === 'GET') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) return { status: resolved.errorStatus, body: resolved.errorBody };
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Authentication required.' } };
    }

    const tokenCtx = await getValidServerSpotifyToken({
      accountId: resolved.account.id,
      headers,
      loadScope,
      saveScope,
      fetchFn
    });
    if (!tokenCtx?.token) {
      const db = (await loadScope(resolved.scopeKey)) || {};
      const existing = db.spotifyState || DEFAULT_DATABASE.spotifyState;
      const staleServer = Boolean(existing?.connected && existing?.mode === 'server-oauth');
      const nextSpotify = staleServer
        ? {
            ...existing,
            connected: false,
            mode: 'needs-reconnect',
            reconnectRequired: true
          }
        : existing;
      if (staleServer && db && typeof db === 'object') {
        db.spotifyState = nextSpotify;
        if (Array.isArray(db.profiles) && db.activeProfileId) {
          db.profiles = db.profiles.map((p) =>
            p.id === db.activeProfileId && p.data
              ? { ...p, data: { ...p.data, spotifyState: nextSpotify } }
              : p
          );
        }
        await saveScope(db, resolved.scopeKey);
      }
      return {
        status: 200,
        body: {
          ...nextSpotify,
          hasServerToken: false
        }
      };
    }

    let fetched = await fetchCompleteSpotifyData(tokenCtx.token, { fetchFn });
    if (fetched?.unauthorized && tokenCtx.stored?.refreshToken) {
      const refreshed = await refreshServerSpotifyToken({
        refreshToken: tokenCtx.stored.refreshToken,
        settings: tokenCtx.settings,
        fetchFn
      });
      if (refreshed?.accessToken) {
        await saveScope(encryptSecretJson(refreshed), secretScopeKey(resolved.account.id));
        fetched = await fetchCompleteSpotifyData(refreshed.accessToken, { fetchFn });
      }
    }

    if (fetched?.unauthorized) {
      const db = (await loadScope(resolved.scopeKey)) || null;
      if (db && typeof db === 'object') {
        db.spotifyState = {
          ...(db.spotifyState || DEFAULT_DATABASE.spotifyState),
          connected: false,
          mode: 'needs-reconnect',
          reconnectRequired: true
        };
        if (Array.isArray(db.profiles) && db.activeProfileId) {
          db.profiles = db.profiles.map((p) =>
            p.id === db.activeProfileId && p.data
              ? { ...p, data: { ...p.data, spotifyState: db.spotifyState } }
              : p
          );
        }
        await saveScope(db, resolved.scopeKey);
      }
      return {
        status: 401,
        body: {
          code: 'SPOTIFY_RECONNECT_REQUIRED',
          reconnectRequired: true,
          hasServerToken: false,
          error: 'Spotify session expired. Please reconnect Spotify in 1 tap.'
        }
      };
    }
    if (fetched?.forbidden) {
      return {
        status: 403,
        body: {
          code: 'SPOTIFY_FORBIDDEN',
          error: fetched.error || 'Spotify denied access to this account.'
        }
      };
    }
    if (fetched?.upstreamError) {
      const db = (await loadScope(resolved.scopeKey)) || {};
      const existing = db.spotifyState || DEFAULT_DATABASE.spotifyState;
      return {
        status: 200,
        body: {
          ...existing,
          connected: existing?.connected ?? true,
          mode: existing?.mode === 'needs-reconnect' ? 'server-oauth' : existing?.mode || 'server-oauth',
          reconnectRequired: false,
          hasServerToken: true,
          upstreamTransientError: true,
          upstreamNote: fetched.error
        }
      };
    }

    const db = (await loadScope(resolved.scopeKey)) || createFreshProfileSnapshot({ name: resolved.account.name });
    db.spotifyState = {
      ...(db.spotifyState || DEFAULT_DATABASE.spotifyState),
      ...fetched,
      reconnectRequired: false
    };
    if (Array.isArray(db.profiles) && db.activeProfileId) {
      db.profiles = db.profiles.map((p) =>
        p.id === db.activeProfileId && p.data
          ? { ...p, data: { ...p.data, spotifyState: db.spotifyState } }
          : p
      );
    }
    await saveScope(db, resolved.scopeKey);

    return {
      status: 200,
      body: {
        ...db.spotifyState,
        hasServerToken: true
      }
    };
  }

  // 3b. Lightweight Spotify Connect Devices endpoint
  if (pathname === '/api/integrations/spotify/devices' && method === 'GET') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) return { status: resolved.errorStatus, body: resolved.errorBody };
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Authentication required.' } };
    }

    const tokenCtx = await getValidServerSpotifyToken({
      accountId: resolved.account.id,
      headers,
      loadScope,
      saveScope,
      fetchFn
    });
    if (!tokenCtx?.token) {
      return { status: 200, body: { devices: [], hasServerToken: false } };
    }

    let devRes = await fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/player/devices', {
      headers: { Authorization: `Bearer ${tokenCtx.token}` }
    });
    if (devRes.status === 401 && tokenCtx.stored?.refreshToken) {
      const refreshed = await refreshServerSpotifyToken({
        refreshToken: tokenCtx.stored.refreshToken,
        settings: tokenCtx.settings,
        fetchFn
      });
      if (refreshed?.accessToken) {
        await saveScope(encryptSecretJson(refreshed), secretScopeKey(resolved.account.id));
        devRes = await fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/player/devices', {
          headers: { Authorization: `Bearer ${refreshed.accessToken}` }
        });
      }
    }
    if (devRes.status === 401) {
      return {
        status: 401,
        body: {
          code: 'SPOTIFY_RECONNECT_REQUIRED',
          reconnectRequired: true,
          hasServerToken: false,
          error: 'Spotify session expired. Please reconnect Spotify in 1 tap.'
        }
      };
    }
    if (devRes.status === 403) {
      const rawErr = await devRes.text().catch(() => '');
      let msg = '';
      try {
        msg = JSON.parse(rawErr)?.error?.message || '';
      } catch {
        msg = rawErr;
      }
      return {
        status: 403,
        body: {
          code: 'SPOTIFY_FORBIDDEN',
          error: msg || 'Spotify denied device listing (HTTP 403).'
        }
      };
    }
    if (devRes.status >= 500) {
      const db = (await loadScope(resolved.scopeKey)) || {};
      return {
        status: 200,
        body: {
          devices: Array.isArray(db?.spotifyState?.devices) ? db.spotifyState.devices : [],
          hasServerToken: true,
          upstreamTransientError: true
        }
      };
    }
    const devJson = devRes.ok ? await devRes.json().catch(() => ({})) : {};
    const devices = normalizeSpotifyDevices(devJson.devices);
    return { status: 200, body: { devices, hasServerToken: true } };
  }

  // 4. Authenticated Server-Side Playback Control
  if (pathname === '/api/integrations/spotify/control' && method === 'POST') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) return { status: resolved.errorStatus, body: resolved.errorBody };
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Authentication required.' } };
    }

    const tokenCtx = await getValidServerSpotifyToken({
      accountId: resolved.account.id,
      headers,
      loadScope,
      saveScope,
      fetchFn
    });
    if (!tokenCtx?.token) {
      return {
        status: 401,
        body: {
          code: 'SPOTIFY_RECONNECT_REQUIRED',
          reconnectRequired: true,
          hasServerToken: false,
          error: 'Spotify session needs 1-tap reconnect before controlling playback.'
        }
      };
    }

    const body = await getBody();
    const { action, payload, isCurrentlyPlaying, deviceId } = body;
    const req = buildSpotifyControlRequest({ action, payload, isCurrentlyPlaying, deviceId });
    if (!req) {
      return { status: 400, body: { error: 'Unsupported Spotify playback action.' } };
    }

    let activeToken = tokenCtx.token;
    const sendSpotifyReq = (targetReq, tok = activeToken) =>
      fetchSpotifyWithRetry(fetchFn, targetReq.url, {
        method: targetReq.spMethod,
        headers: {
          Authorization: `Bearer ${tok}`,
          ...(targetReq.spBody ? { 'Content-Type': 'application/json' } : {})
        },
        body: targetReq.spBody
      });

    let res = await sendSpotifyReq(req);

    if (res.status === 401 && tokenCtx.stored?.refreshToken) {
      const refreshed = await refreshServerSpotifyToken({
        refreshToken: tokenCtx.stored.refreshToken,
        settings: tokenCtx.settings,
        fetchFn
      });
      if (refreshed?.accessToken) {
        await saveScope(encryptSecretJson(refreshed), secretScopeKey(resolved.account.id));
        activeToken = refreshed.accessToken;
        res = await sendSpotifyReq(req, activeToken);
      }
    }

    if (res.status === 401) {
      return {
        status: 401,
        body: {
          code: 'SPOTIFY_RECONNECT_REQUIRED',
          reconnectRequired: true,
          hasServerToken: false,
          error: 'Spotify session expired. Please reconnect Spotify in 1 tap.'
        }
      };
    }

    // Retry once without explicit device_id when Spotify returns 404/502/503 on a stale device query
    if ((res.status === 404 || res.status === 502 || res.status === 503) && deviceId && action !== 'transfer_device') {
      const fallbackReq = buildSpotifyControlRequest({
        action,
        payload,
        isCurrentlyPlaying,
        deviceId: null
      });
      if (fallbackReq) {
        res = await sendSpotifyReq(fallbackReq);
      }
    }

    // Auto-discover & wake an idle Spotify device if Connect has no active session or returns transient 502/503
    if (res.status === 404 || res.status === 502 || res.status === 503) {
      const devices = await fetchAvailableSpotifyDevices(activeToken, fetchFn);
      const targetDevice = pickPreferredSpotifyDevice(devices, deviceId);

      if (targetDevice?.id && action !== 'transfer_device') {
        const wakePlay = !(action === 'toggle' && isCurrentlyPlaying);
        const wakeRes = await fetchSpotifyWithRetry(fetchFn, 'https://api.spotify.com/v1/me/player', {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${activeToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ device_ids: [targetDevice.id], play: wakePlay })
        });

        const updatedDevices = devices.map((d) => ({
          ...d,
          isActive: d.id === targetDevice.id
        }));

        await new Promise((r) => setTimeout(r, action === 'toggle' ? 200 : 250));
        res = await sendSpotifyReq(
          buildSpotifyControlRequest({
            action,
            payload,
            isCurrentlyPlaying,
            deviceId: targetDevice.id
          })
        );
        if (res.ok || (action === 'toggle' && wakeRes?.ok && res.status === 404)) {
          return {
            status: 200,
            body: {
              success: true,
              activatedDevice: { ...targetDevice, isActive: true },
              devices: updatedDevices
            }
          };
        }
      }

      if (res.status === 404 || !targetDevice?.id) {
        return {
          status: 404,
          body: {
            code: 'NO_ACTIVE_DEVICE',
            devices,
            error:
              'Spotify is asleep right now — open Spotify on your phone or PC, or pick a device below.'
          }
        };
      }
      if (res.status === 502 || res.status === 503) {
        return {
          status: 503,
          body: {
            code: 'SPOTIFY_UPSTREAM_RETRY',
            devices,
            error:
              'Spotify Connect is waking up or temporarily busy. Tap Wake Spotify or retry in a moment.'
          }
        };
      }
    }

    if (res.status === 403) {
      const rawErr = await res.text().catch(() => '');
      let errObj = null;
      try {
        errObj = JSON.parse(rawErr)?.error || null;
      } catch {
        errObj = null;
      }
      const reason = String(errObj?.reason || '').toUpperCase();
      const msg = String(errObj?.message || rawErr || '').trim();
      if (reason === 'PREMIUM_REQUIRED' || /premium/i.test(msg)) {
        return {
          status: 403,
          body: {
            code: 'PREMIUM_REQUIRED',
            error: 'Playback control requires Spotify Premium (Live listening still syncs!).'
          }
        };
      }
      if (action === 'toggle' && /restriction violated/i.test(msg)) {
        return {
          status: 200,
          body: { success: true, note: 'Playback state is already up to date.' }
        };
      }
      return {
        status: 403,
        body: {
          code: reason || 'SPOTIFY_FORBIDDEN',
          error: msg || 'Spotify rejected playback control for this track or device.'
        }
      };
    }
    if (!res.ok) {
      const rawErr = await res.text().catch(() => '');
      let msg = '';
      try {
        msg = JSON.parse(rawErr)?.error?.message || '';
      } catch {
        msg = '';
      }
      if (res.status >= 500 || /bad gateway|service unavailable/i.test(msg)) {
        return {
          status: 503,
          body: {
            code: 'SPOTIFY_UPSTREAM_RETRY',
            error: 'Spotify Connect is busy right now. Tap Wake Spotify or retry in a moment.'
          }
        };
      }
      return {
        status: res.status,
        body: { error: msg || `Spotify playback returned HTTP ${res.status}` }
      };
    }
    if (action === 'transfer_device') {
      const targetDeviceId = payload || deviceId;
      await new Promise((r) => setTimeout(r, 220));
      const fetchedDevices = await fetchAvailableSpotifyDevices(activeToken, fetchFn);
      const devices = fetchedDevices.map((d) =>
        targetDeviceId ? { ...d, isActive: d.id === targetDeviceId } : d
      );
      const activatedDevice = devices.find((d) => d.id === targetDeviceId) || devices.find((d) => d.isActive) || null;
      return { status: 200, body: { success: true, activatedDevice, devices } };
    }
    return { status: 200, body: { success: true } };
  }

  // 5. Disconnect Spotify securely (wipe encrypted server token + reset state)
  if (pathname === '/api/integrations/spotify/disconnect' && method === 'POST') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) return { status: resolved.errorStatus, body: resolved.errorBody };
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Authentication required.' } };
    }

    await saveScope({}, secretScopeKey(resolved.account.id));
    const db = (await loadScope(resolved.scopeKey)) || {};
    db.spotifyState = {
      connected: false,
      mode: 'disconnected',
      spotifyProfile: null,
      currentTrack: null,
      devices: [],
      playlists: [],
      recentTracks: [],
      topTracks: [],
      lastSyncedAt: new Date().toISOString()
    };
    if (Array.isArray(db.profiles) && db.activeProfileId) {
      db.profiles = db.profiles.map((p) =>
        p.id === db.activeProfileId && p.data
          ? { ...p, data: { ...p.data, spotifyState: db.spotifyState } }
          : p
      );
    }
    await saveScope(db, resolved.scopeKey);
    return { status: 200, body: { success: true, spotifyState: db.spotifyState } };
  }

  return null;
}
