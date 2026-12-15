import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DEFAULT_DATABASE, createFreshProfileSnapshot } from '../src/data/defaultData.js';
import { decryptSecretJson, encryptSecretJson, signHmacState, verifyHmacState } from './cryptoVault.js';
import { getSpotifyOAuthSettings } from './spotifyRouter.js';
import { getEmailProviderStatus, sendServerEmail } from './mailer.js';
import {
  normalizeEmail,
  normalizePhone,
  phoneDigitsOnly,
  phoneLookupKeys,
  getTodayIsoDate,
  getIstDateKey,
  buildDailyReport,
  buildDailyReportHtml
} from '../src/utils/dailyReportFormatter.js';

const ACCOUNTS_INDEX_SCOPE = 'accounts_index';

function hashPasscode(passcode, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(String(passcode), salt, 32).toString('hex');
  return { salt, hash };
}

function verifyPasscode(passcode, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  try {
    const derived = Buffer.from(scryptSync(String(passcode), salt, 32).toString('hex'), 'hex');
    const target = Buffer.from(String(expectedHash), 'hex');
    return derived.length === target.length && timingSafeEqual(derived, target);
  } catch {
    return false;
  }
}

function safeTokenMatch(provided, expected) {
  if (!provided || !expected) return false;
  try {
    const a = Buffer.from(String(provided), 'utf-8');
    const b = Buffer.from(String(expected), 'utf-8');
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function isSafeHttpsUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getServerCapabilities() {
  const emailStatus = getEmailProviderStatus(process.env);
  return {
    serverEmailConfigured: emailStatus.configured,
    emailProvider: emailStatus.provider,
    serverSmsConfigured: Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM_NUMBER
    ),
    serverWebhookConfigured: Boolean(process.env.TRIBE_DELIVERY_WEBHOOK_URL)
  };
}

export function publicAccountView(rec) {
  if (!rec) return null;
  return {
    id: rec.id,
    name: rec.name || 'Athlete',
    gmail: rec.gmail || '',
    phone: rec.phone || '',
    avatarUrl: rec.avatarUrl || '',
    authProvider: rec.authProvider || 'passcode',
    googleProfile: rec.googleProfile || null,
    autoDailySave: rec.autoDailySave !== false,
    autoDailyEmail: rec.autoDailyEmail !== false,
    deliveryChannel: rec.deliveryChannel || (rec.gmail && rec.phone ? 'both' : rec.gmail ? 'gmail' : 'mobile'),
    customWebhookUrl: rec.customWebhookUrl || '',
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt || rec.createdAt
  };
}

function resolvePhoneId(idx, phone) {
  const keys = phoneLookupKeys(phone);
  for (const k of keys) {
    if (idx.phoneToId[k]) return idx.phoneToId[k];
  }
  return null;
}

function indexPhoneKeys(idx, phone, accountId) {
  for (const k of phoneLookupKeys(phone)) {
    idx.phoneToId[k] = accountId;
  }
}

function unindexPhoneKeys(idx, phone) {
  for (const k of phoneLookupKeys(phone)) {
    delete idx.phoneToId[k];
  }
}

async function loadAccountsIndex(loadScope) {
  const existing = await loadScope(ACCOUNTS_INDEX_SCOPE);
  if (existing && typeof existing === 'object' && existing.accountsById) {
    return {
      accountsById: existing.accountsById || {},
      emailToId: existing.emailToId || {},
      phoneToId: existing.phoneToId || {}
    };
  }
  return { accountsById: {}, emailToId: {}, phoneToId: {} };
}

export async function resolveAccountSession({ headers = {}, searchParams, loadScope }) {
  const rawAccountId =
    headers['x-tribe-account'] ||
    headers['X-Tribe-Account'] ||
    searchParams?.get('accountId') ||
    '';
  const rawToken =
    headers['x-tribe-token'] ||
    headers['X-Tribe-Token'] ||
    searchParams?.get('token') ||
    '';

  const accountId = String(rawAccountId || '').trim();
  if (!accountId) {
    return { authenticated: false, scopeKey: 'default', account: null };
  }

  const idx = await loadAccountsIndex(loadScope);
  const rec = idx.accountsById[accountId];
  if (!rec || !safeTokenMatch(rawToken, rec.sessionToken)) {
    return {
      authenticated: false,
      errorStatus: 401,
      errorBody: { error: 'Account session invalid or expired. Please sign in again.' }
    };
  }

  return {
    authenticated: true,
    scopeKey: `acct_${rec.id}`,
    account: rec,
    index: idx
  };
}

export function upsertDailyArchiveOnDb(db, dateKey = getTodayIsoDate(), accountMeta = {}) {
  if (!db || typeof db !== 'object') return null;
  const activeSnap =
    Array.isArray(db.profiles) && db.activeProfileId
      ? db.profiles.find((p) => p.id === db.activeProfileId)?.data || db
      : db;
  const report = buildDailyReport(activeSnap, dateKey, accountMeta);

  const prevArchives =
    db.dailyArchives && typeof db.dailyArchives === 'object' ? db.dailyArchives : {};
  const nextArchives = {
    ...prevArchives,
    [dateKey]: report
  };

  // Keep up to 365 newest daily snapshots
  const sortedDates = Object.keys(nextArchives).sort((a, b) => b.localeCompare(a));
  if (sortedDates.length > 365) {
    for (const stale of sortedDates.slice(365)) {
      delete nextArchives[stale];
    }
  }
  db.dailyArchives = nextArchives;
  return report;
}

function buildDeliveryLinks(report, gmail, phone) {
  const encodedSubject = encodeURIComponent(report.subject);
  const encodedBody = encodeURIComponent(report.preciseText);
  const cleanEmail = normalizeEmail(gmail);
  const digits = phoneDigitsOnly(phone);

  return {
    gmailComposeUrl: cleanEmail
      ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(cleanEmail)}&su=${encodedSubject}&body=${encodedBody}`
      : '',
    mailtoUrl: cleanEmail
      ? `mailto:${cleanEmail}?subject=${encodedSubject}&body=${encodedBody}`
      : '',
    whatsappUrl: digits ? `https://wa.me/${digits}?text=${encodedBody}` : '',
    smsUrl: digits ? `sms:${digits}?body=${encodedBody}` : ''
  };
}

const GOOGLE_TICKETS_SCOPE = 'google_oauth_tickets';
const ALLOWED_RETURN_ORIGINS = [
  'https://tarang18.github.io',
  'https://gymtrack-tribe.vercel.app',
  'https://gymtrack.tribe-gymtrack.workers.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5050'
];

function getGoogleOAuthSettings(headers = {}) {
  const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const host = headers['x-forwarded-host'] || headers.host || 'gymtrack-tribe.vercel.app';
  const proto = String(headers['x-forwarded-proto'] || '').includes('http')
    ? String(headers['x-forwarded-proto']).split(',')[0].trim()
    : host.startsWith('localhost') || host.startsWith('127.')
    ? 'http'
    : 'https';
  const origin = `${proto}://${host}`;
  return {
    googleEnabled: Boolean(clientId),
    googleClientId: clientId,
    googleOAuthRedirectReady: Boolean(clientId && clientSecret),
    clientSecret,
    redirectUri: String(process.env.GOOGLE_REDIRECT_URI || `${origin}/api/auth/google/callback`).trim()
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

async function verifyGoogleCredentialPayload({ credential, accessToken, googleClientId, fetchFn = fetch }) {
  let idProfile = null;
  if (credential) {
    const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    const res = await fetchFn(url);
    const info = await res.json().catch(() => ({}));
    if (!res.ok || !info?.email) {
      return { error: info?.error_description || 'Invalid Google sign-in token.' };
    }
    const emailVerified = info.email_verified === true || info.email_verified === 'true';
    if (!emailVerified) {
      return { error: 'Google account email must be verified.' };
    }
    if (googleClientId && info.aud !== googleClientId) {
      return { error: 'Google token audience mismatch for this app.' };
    }
    idProfile = {
      gmail: normalizeEmail(info.email),
      name: String(info.name || info.given_name || '').trim(),
      givenName: String(info.given_name || '').trim(),
      familyName: String(info.family_name || '').trim(),
      picture: String(info.picture || '').trim(),
      locale: String(info.locale || '').trim(),
      emailVerified: true,
      sub: String(info.sub || '').trim()
    };
  }

  if (accessToken) {
    const [tokenRes, userRes] = await Promise.all([
      fetchFn(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`),
      fetchFn('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      })
    ]);
    const tokenInfo = await tokenRes.json().catch(() => ({}));
    const userInfo = await userRes.json().catch(() => ({}));
    if (!tokenRes.ok || !userRes.ok || !userInfo?.email) {
      if (idProfile) return idProfile;
      return { error: 'Google access token could not be verified.' };
    }
    if (googleClientId && tokenInfo.aud && tokenInfo.aud !== googleClientId) {
      return { error: 'Google OAuth client mismatch.' };
    }
    if (userInfo.email_verified === false) {
      return { error: 'Google account email must be verified.' };
    }
    return {
      gmail: idProfile?.gmail || normalizeEmail(userInfo.email),
      name: String(userInfo.name || idProfile?.name || userInfo.given_name || '').trim(),
      givenName: String(userInfo.given_name || idProfile?.givenName || '').trim(),
      familyName: String(userInfo.family_name || idProfile?.familyName || '').trim(),
      picture: String(userInfo.picture || idProfile?.picture || '').trim(),
      locale: String(userInfo.locale || idProfile?.locale || '').trim(),
      emailVerified: true,
      sub: String(userInfo.sub || idProfile?.sub || '').trim()
    };
  }

  if (idProfile) return idProfile;
  return { error: 'Missing Google sign-in credential.' };
}

export async function findOrCreateGoogleAccount({
  gmail,
  name = '',
  givenName = '',
  familyName = '',
  picture = '',
  locale = '',
  emailVerified = true,
  sub = '',
  googleTokens = null,
  goal = 'maintain',
  avatarColor = '#ccff00',
  loadScope,
  saveScope
}) {
  const cleanGmail = normalizeEmail(gmail);
  if (!cleanGmail) {
    return { status: 400, body: { error: 'Google did not provide a valid Gmail address.' } };
  }

  const nextGoogleProfile = {
    sub: String(sub || '').trim(),
    emailVerified: Boolean(emailVerified),
    givenName: String(givenName || '').trim(),
    familyName: String(familyName || '').trim(),
    locale: String(locale || '').trim(),
    picture: String(picture || '').trim()
  };

  const idx = await loadAccountsIndex(loadScope);
  const existingId = idx.emailToId[cleanGmail];
  const today = getTodayIsoDate();

  if (existingId && idx.accountsById[existingId]) {
    const rec = idx.accountsById[existingId];
    let dirty = false;
    if (!rec.sessionToken) {
      rec.sessionToken = randomBytes(24).toString('hex');
      dirty = true;
    }
    if (picture && rec.avatarUrl !== picture) {
      rec.avatarUrl = picture;
      dirty = true;
    }
    if (sub && !rec.googleSub) {
      rec.googleSub = sub;
      dirty = true;
    }
    if (name && (!rec.name || rec.name === cleanGmail.split('@')[0])) {
      rec.name = name;
      dirty = true;
    }
    if (!rec.authProvider) {
      rec.authProvider = 'google';
      dirty = true;
    }
    if (JSON.stringify(rec.googleProfile || {}) !== JSON.stringify(nextGoogleProfile)) {
      rec.googleProfile = nextGoogleProfile;
      dirty = true;
    }
    if (dirty) {
      rec.updatedAt = new Date().toISOString();
      await saveScope(idx, ACCOUNTS_INDEX_SCOPE);
    }

    if (googleTokens?.access_token) {
      await saveScope(
        encryptSecretJson({
          accessToken: googleTokens.access_token,
          refreshToken: googleTokens.refresh_token || '',
          expiresAt: Date.now() + Number(googleTokens.expires_in || 3600) * 1000,
          scope: googleTokens.scope || 'openid email profile',
          updatedAt: new Date().toISOString()
        }),
        `google_secret_${rec.id}`
      );
    }

    const scopeKey = `acct_${rec.id}`;
    let vaultDb = await loadScope(scopeKey);
    if (!vaultDb) {
      const freshSnap = createFreshProfileSnapshot({ name: rec.name || name || 'Athlete' });
      const profileId = `profile_${rec.id}`;
      vaultDb = {
        ...freshSnap,
        ownerAccountId: rec.id,
        ownerGmail: rec.gmail,
        activeProfileId: profileId,
        profiles: [
          {
            id: profileId,
            name: freshSnap.userProfile.name,
            gmail: rec.gmail,
            avatarUrl: rec.avatarUrl || picture || '',
            avatarColor,
            goal: freshSnap.userProfile.goal || goal,
            createdAt: rec.createdAt || new Date().toISOString(),
            data: freshSnap
          }
        ],
        dailyArchives: {}
      };
    }

    vaultDb.userProfile = {
      ...(vaultDb.userProfile || {}),
      name: vaultDb.userProfile?.name || rec.name || name || 'Athlete',
      givenName: givenName || vaultDb.userProfile?.givenName || '',
      familyName: familyName || vaultDb.userProfile?.familyName || '',
      avatarUrl: picture || vaultDb.userProfile?.avatarUrl || rec.avatarUrl || '',
      locale: locale || vaultDb.userProfile?.locale || ''
    };
    if (Array.isArray(vaultDb.profiles) && vaultDb.profiles.length > 0 && picture) {
      vaultDb.profiles = vaultDb.profiles.map((p, i) =>
        i === 0 ? { ...p, avatarUrl: p.avatarUrl || picture } : p
      );
    }

    upsertDailyArchiveOnDb(vaultDb, today, rec);
    await saveScope(vaultDb, scopeKey);

    return {
      status: 200,
      body: {
        success: true,
        isNewAccount: false,
        token: rec.sessionToken,
        account: publicAccountView(rec),
        database: vaultDb,
        capabilities: getServerCapabilities()
      }
    };
  }

  // Create fresh isolated profile directly from Google identity
  const newId = `u_${randomBytes(8).toString('hex')}`;
  const randomSecret = randomBytes(24).toString('hex');
  const { salt, hash } = hashPasscode(randomSecret);
  const sessionToken = randomBytes(24).toString('hex');
  const displayName = String(name || '').trim() || cleanGmail.split('@')[0] || 'Athlete';

  const newRec = {
    id: newId,
    name: displayName,
    gmail: cleanGmail,
    phone: '',
    avatarUrl: picture || '',
    authProvider: 'google',
    googleSub: sub || '',
    googleProfile: nextGoogleProfile,
    autoDailySave: true,
    autoDailyEmail: true,
    deliveryChannel: 'gmail',
    customWebhookUrl: '',
    passcodeSalt: salt,
    passcodeHash: hash,
    sessionToken,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  idx.accountsById[newId] = newRec;
  idx.emailToId[cleanGmail] = newId;
  await saveScope(idx, ACCOUNTS_INDEX_SCOPE);

  if (googleTokens?.access_token) {
    await saveScope(
      encryptSecretJson({
        accessToken: googleTokens.access_token,
        refreshToken: googleTokens.refresh_token || '',
        expiresAt: Date.now() + Number(googleTokens.expires_in || 3600) * 1000,
        scope: googleTokens.scope || 'openid email profile',
        updatedAt: new Date().toISOString()
      }),
      `google_secret_${newId}`
    );
  }

  const freshSnap = createFreshProfileSnapshot({
    name: displayName,
    goal,
    heightCm: 175,
    weightKg: 70,
    targetWeightKg: 70,
    bodyFatPercent: 16,
    unitSystem: 'metric',
    dailyStepGoal: 10000
  });
  freshSnap.userProfile = {
    ...freshSnap.userProfile,
    givenName: nextGoogleProfile.givenName,
    familyName: nextGoogleProfile.familyName,
    avatarUrl: picture || '',
    locale: nextGoogleProfile.locale
  };
  const profileId = `profile_${newId}`;
  const seedVault = {
    ...freshSnap,
    ownerAccountId: newId,
    ownerGmail: cleanGmail,
    activeProfileId: profileId,
    profiles: [
      {
        id: profileId,
        name: freshSnap.userProfile.name,
        gmail: cleanGmail,
        avatarUrl: picture || '',
        avatarColor,
        goal,
        createdAt: new Date().toISOString(),
        data: freshSnap
      }
    ],
    dailyArchives: {}
  };

  upsertDailyArchiveOnDb(seedVault, today, newRec);
  await saveScope(seedVault, `acct_${newId}`);

  return {
    status: 201,
    body: {
      success: true,
      isNewAccount: true,
      token: sessionToken,
      account: publicAccountView(newRec),
      database: seedVault,
      capabilities: getServerCapabilities()
    }
  };
}

export async function handleAccountAndReportRoutes({
  pathname,
  method,
  headers,
  searchParams,
  getBody,
  loadScope,
  saveScope,
  appendActivity,
  verifyGoogleCredential = verifyGoogleCredentialPayload,
  fetchFn = fetch
}) {
  // 0. Public Auth Config (lets Web & APK discover Google + Spotify 1-Tap readiness without rebuild)
  if (pathname === '/api/auth/config' && method === 'GET') {
    const cfg = getGoogleOAuthSettings(headers);
    const spCfg = getSpotifyOAuthSettings(headers);
    return {
      status: 200,
      body: {
        googleEnabled: cfg.googleEnabled,
        googleClientId: cfg.googleClientId,
        googleOAuthRedirectReady: cfg.googleOAuthRedirectReady,
        googleRedirectUri: cfg.redirectUri,
        redirectUri: cfg.redirectUri,
        spotifyEnabled: spCfg.spotifyEnabled,
        spotifyRedirectUri: spCfg.spotifyRedirectUri,
        jsOrigin: 'https://tarang18.github.io',
        capabilities: getServerCapabilities()
      }
    };
  }

  // 0b. Direct Google Identity Services / Access Token Login & Auto Profile Creation
  if (pathname === '/api/auth/google' && method === 'POST') {
    const cfg = getGoogleOAuthSettings(headers);
    if (!cfg.googleEnabled) {
      return {
        status: 503,
        body: {
          error: 'Google OAuth Client ID is not configured on the backend yet. Add GOOGLE_CLIENT_ID on Vercel.',
          needsGoogleConfig: true
        }
      };
    }

    const body = await getBody();
    const verified = await verifyGoogleCredential({
      credential: body.credential || body.idToken || '',
      accessToken: body.accessToken || '',
      googleClientId: cfg.googleClientId,
      fetchFn
    });
    if (verified.error) {
      return { status: 401, body: { error: verified.error } };
    }

    return findOrCreateGoogleAccount({
      gmail: verified.gmail,
      name: verified.name,
      givenName: verified.givenName || '',
      familyName: verified.familyName || '',
      picture: verified.picture,
      locale: verified.locale || '',
      emailVerified: verified.emailVerified !== false,
      sub: verified.sub,
      goal: body.goal || 'maintain',
      avatarColor: body.avatarColor || '#ccff00',
      loadScope,
      saveScope
    });
  }

  // 0c. OAuth 2.0 Redirect Start (supports Web + Android Custom Tab -> tribe://auth)
  if (pathname === '/api/auth/google/start' && method === 'GET') {
    const cfg = getGoogleOAuthSettings(headers);
    if (!cfg.googleOAuthRedirectReady) {
      return {
        status: 503,
        body: {
          error: 'Google OAuth redirect requires both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on Vercel.'
        }
      };
    }
    const platform = searchParams?.get('platform') || 'web';
    const rawReturnTo = searchParams?.get('returnTo') || (
      platform === 'android' ? 'tribe://auth' : 'https://tarang18.github.io/gymtrack/'
    );
    const returnTo = isAllowedReturnTarget(rawReturnTo)
      ? rawReturnTo
      : 'https://tarang18.github.io/gymtrack/';

    const state = signHmacState({
      returnTo,
      platform,
      exp: Date.now() + 10 * 60 * 1000
    });
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', cfg.googleClientId);
    authUrl.searchParams.set('redirect_uri', cfg.redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('prompt', 'select_account');
    authUrl.searchParams.set('state', state);

    return {
      status: 302,
      redirectUrl: authUrl.toString(),
      body: { redirectUrl: authUrl.toString() }
    };
  }

  // 0d. OAuth 2.0 Callback -> verifies Google code, issues 5-min one-time ticket, redirects back
  if (pathname === '/api/auth/google/callback' && method === 'GET') {
    const cfg = getGoogleOAuthSettings(headers);
    const code = searchParams?.get('code') || '';
    const state = searchParams?.get('state') || '';
    const oauthErr = searchParams?.get('error') || '';
    const parsedState = verifyHmacState(state);
    const returnTo =
      parsedState?.returnTo && isAllowedReturnTarget(parsedState.returnTo)
        ? parsedState.returnTo
        : 'https://tarang18.github.io/gymtrack/';

    const buildReturn = (paramsObj) => {
      if (returnTo.startsWith('tribe://auth')) {
        const qs = new URLSearchParams(paramsObj).toString();
        return `tribe://auth?${qs}`;
      }
      const target = new URL(returnTo);
      for (const [k, v] of Object.entries(paramsObj)) {
        target.searchParams.set(k, v);
      }
      return target.toString();
    };

    const respondAndroidOrRedirect = (paramsObj, fallbackJson) => {
      const targetUrl = buildReturn(paramsObj);
      if (!returnTo.startsWith('tribe://auth')) {
        return {
          status: 302,
          redirectUrl: targetUrl,
          body: fallbackJson || { redirectUrl: targetUrl }
        };
      }
      const webFallbackUrl = new URL('https://gymtrack-tribe.vercel.app/');
      for (const [k, v] of Object.entries(paramsObj)) {
        webFallbackUrl.searchParams.set(k, v);
      }
      const qs = new URLSearchParams(paramsObj).toString();
      const intentUrl = `intent://auth?${qs}#Intent;scheme=tribe;package=com.tribe.gymtrack;S.browser_fallback_url=${encodeURIComponent(webFallbackUrl.toString())};end`;
      const safeIntent = JSON.stringify(intentUrl);
      const safeCustom = JSON.stringify(targetUrl);
      const safeWeb = JSON.stringify(webFallbackUrl.toString());
      const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const isErr = Boolean(paramsObj.googleError);
      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Returning to TRIBE...</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #faf5ee; color: #16151a; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; }
    .card { width: 100%; max-width: 360px; background: #fff; border: 1px solid #efe8dc; border-radius: 24px; padding: 28px 22px; text-align: center; box-shadow: 0 12px 32px rgba(22,21,26,0.08); }
    .badge { display: inline-block; font-size: 11px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #ff5a1f; background: #fff3ec; padding: 5px 10px; border-radius: 999px; margin-bottom: 12px; }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p { font-size: 13px; color: #6e695e; margin: 0 0 18px; line-height: 1.45; }
    .btn { display: block; width: 100%; box-sizing: border-box; padding: 13px 16px; border-radius: 999px; background: #ff5a1f; color: #fff; font-weight: 800; font-size: 14px; text-decoration: none; margin-bottom: 10px; }
    .btn2 { display: block; width: 100%; box-sizing: border-box; padding: 11px 16px; border-radius: 999px; background: #faf5ee; color: #16151a; border: 1px solid #e8e0d2; font-weight: 700; font-size: 13px; text-decoration: none; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">TRIBE Auth</div>
    <h1>${isErr ? 'Google Sign-In Cancelled' : 'Signed In Successfully'}</h1>
    <p>${isErr ? 'Tap below to return to the TRIBE app.' : 'Opening TRIBE app now. If it does not switch back automatically, tap the button below.'}</p>
    <a class="btn" id="openApp" href="${escAttr(intentUrl)}">Return to TRIBE App</a>
    <a class="btn2" href="${escAttr(webFallbackUrl.toString())}">Continue in Browser Instead</a>
  </div>
  <script>
    (function () {
      var intentUrl = ${safeIntent};
      var customUrl = ${safeCustom};
      try { window.location.replace(intentUrl); } catch (e) {}
      setTimeout(function () {
        try { window.location.href = customUrl; } catch (e) {}
      }, 280);
    })();
  </script>
</body>
</html>`;
      return {
        status: 200,
        html,
        redirectUrl: targetUrl,
        body: fallbackJson || { redirectUrl: targetUrl }
      };
    };

    if (oauthErr || !code || !parsedState || !cfg.googleOAuthRedirectReady) {
      return respondAndroidOrRedirect(
        { googleError: oauthErr || 'Google sign-in cancelled or expired.' },
        { error: oauthErr || 'Invalid OAuth callback state' }
      );
    }

    try {
      const tokenRes = await fetchFn('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cfg.googleClientId,
          client_secret: cfg.clientSecret,
          redirect_uri: cfg.redirectUri,
          grant_type: 'authorization_code'
        }).toString()
      });
      const tokens = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokens?.id_token) {
        return respondAndroidOrRedirect(
          { googleError: tokens?.error_description || 'Google code exchange failed.' },
          { error: 'Google token exchange failed' }
        );
      }

      const verified = await verifyGoogleCredential({
        credential: tokens.id_token,
        accessToken: tokens.access_token || '',
        googleClientId: cfg.googleClientId,
        fetchFn
      });
      if (verified.error) {
        return respondAndroidOrRedirect(
          { googleError: verified.error },
          { error: verified.error }
        );
      }

      const loginResult = await findOrCreateGoogleAccount({
        gmail: verified.gmail,
        name: verified.name,
        givenName: verified.givenName || '',
        familyName: verified.familyName || '',
        picture: verified.picture,
        locale: verified.locale || '',
        emailVerified: verified.emailVerified !== false,
        sub: verified.sub,
        googleTokens: tokens,
        loadScope,
        saveScope
      });
      if (!loginResult?.body?.account?.id) {
        return respondAndroidOrRedirect(
          { googleError: 'Profile creation failed.' },
          { error: 'Profile creation failed' }
        );
      }

      const now = Date.now();
      const sealed = encryptSecretJson({
        v: 2,
        exp: now + 5 * 60 * 1000,
        accountId: loginResult.body.account.id,
        isNewAccount: Boolean(loginResult.body.isNewAccount),
        verified: {
          gmail: verified.gmail,
          name: verified.name,
          givenName: verified.givenName || '',
          familyName: verified.familyName || '',
          picture: verified.picture || '',
          locale: verified.locale || '',
          emailVerified: verified.emailVerified !== false,
          sub: verified.sub || ''
        }
      });
      const ticket = `gt2.${Buffer.from(JSON.stringify(sealed), 'utf8').toString('base64url')}`;

      return respondAndroidOrRedirect({ googleTicket: ticket }, { redirectUrl: buildReturn({ googleTicket: ticket }) });
    } catch (err) {
      return respondAndroidOrRedirect(
        { googleError: err?.message || 'Google login failed.' },
        { error: err?.message || 'Google login failed' }
      );
    }
  }

  // 0e. One-Time Ticket Exchange after Redirect OAuth
  if (pathname === '/api/auth/google/exchange' && method === 'POST') {
    const body = await getBody();
    const ticket = String(body.ticket || '').trim();
    if (!ticket) {
      return { status: 400, body: { error: 'Missing Google sign-in ticket.' } };
    }
    if (ticket.startsWith('gt2.')) {
      let envelope = null;
      try {
        envelope = JSON.parse(Buffer.from(ticket.slice(4), 'base64url').toString('utf8'));
      } catch {
        envelope = null;
      }
      const payload = decryptSecretJson(envelope);
      if (!payload || !payload.exp || Date.now() > payload.exp || !payload.verified?.gmail) {
        return { status: 401, body: { error: 'Google sign-in ticket expired. Please sign in again.' } };
      }
      const idx = await loadAccountsIndex(loadScope);
      const rec = payload.accountId ? idx.accountsById[payload.accountId] : null;
      if (rec) {
        const vaultDb = (await loadScope(`acct_${rec.id}`)) || createFreshProfileSnapshot({ name: rec.name });
        return {
          status: 200,
          body: {
            success: true,
            isNewAccount: Boolean(payload.isNewAccount),
            token: rec.sessionToken,
            account: publicAccountView(rec),
            database: vaultDb,
            capabilities: getServerCapabilities()
          }
        };
      }
      return findOrCreateGoogleAccount({
        ...payload.verified,
        loadScope,
        saveScope
      });
    }
    const store = (await loadScope(GOOGLE_TICKETS_SCOPE)) || { tickets: {} };
    const entry = store.tickets?.[ticket];
    if (!entry || Date.now() > (entry.exp || 0)) {
      if (store.tickets?.[ticket]) {
        delete store.tickets[ticket];
        await saveScope(store, GOOGLE_TICKETS_SCOPE);
      }
      return { status: 401, body: { error: 'Google sign-in ticket expired. Please sign in again.' } };
    }
    delete store.tickets[ticket];
    await saveScope(store, GOOGLE_TICKETS_SCOPE);

    const idx = await loadAccountsIndex(loadScope);
    const rec = idx.accountsById[entry.accountId];
    if (!rec) {
      return { status: 404, body: { error: 'Account not found.' } };
    }
    const vaultDb = (await loadScope(`acct_${rec.id}`)) || createFreshProfileSnapshot({ name: rec.name });
    return {
      status: 200,
      body: {
        success: true,
        isNewAccount: Boolean(entry.isNewAccount),
        token: rec.sessionToken,
        account: publicAccountView(rec),
        database: vaultDb,
        capabilities: getServerCapabilities()
      }
    };
  }

  // A. Check active session & server email/SMS capabilities
  if (pathname === '/api/auth/session' && method === 'GET') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) {
      return { status: resolved.errorStatus, body: resolved.errorBody };
    }
    return {
      status: 200,
      body: {
        authenticated: resolved.authenticated,
        account: publicAccountView(resolved.account),
        capabilities: getServerCapabilities()
      }
    };
  }

  // B. Login or create persistent Gmail / Mobile Number vault
  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await getBody();
    const gmail = normalizeEmail(body.gmail || body.email);
    const phone = normalizePhone(body.phone || body.mobile);
    const phoneDigits = phoneDigitsOnly(phone);
    const passcode = String(body.passcode || '').trim();
    const mode = body.mode || 'auto'; // 'auto' | 'login' | 'register'

    if (!gmail && !phone) {
      return {
        status: 400,
        body: { error: 'Enter a valid Gmail/email address or mobile number (8-15 digits).' }
      };
    }
    if (passcode.length < 4 || passcode.length > 32) {
      return {
        status: 400,
        body: { error: 'Passcode must be 4-32 characters to protect your fitness logs.' }
      };
    }

    const idx = await loadAccountsIndex(loadScope);
    const byEmail = gmail ? idx.emailToId[gmail] : null;
    const byPhone = phoneDigits ? resolvePhoneId(idx, phone) : null;

    if (byEmail && byPhone && byEmail !== byPhone) {
      return {
        status: 409,
        body: {
          error: 'This Gmail and mobile number belong to two separate TRIBE accounts. Sign in with one first.'
        }
      };
    }

    const existingId = byEmail || byPhone;
    const today = getTodayIsoDate();

    if (existingId && idx.accountsById[existingId]) {
      if (mode === 'register') {
        return {
          status: 409,
          body: { error: 'An account already exists for this Gmail or mobile number. Use Sign In.' }
        };
      }
      const rec = idx.accountsById[existingId];
      if (!verifyPasscode(passcode, rec.passcodeSalt, rec.passcodeHash)) {
        return { status: 401, body: { error: 'Incorrect passcode for this account.' } };
      }

      let indexChanged = false;
      if (gmail && !rec.gmail && !idx.emailToId[gmail]) {
        rec.gmail = gmail;
        idx.emailToId[gmail] = rec.id;
        indexChanged = true;
      }
      if (phoneDigits && !rec.phone && !resolvePhoneId(idx, phone)) {
        rec.phone = phone;
        indexPhoneKeys(idx, phone, rec.id);
        indexChanged = true;
      }
      if (!rec.sessionToken) {
        rec.sessionToken = randomBytes(24).toString('hex');
        indexChanged = true;
      }
      if (indexChanged) {
        rec.updatedAt = new Date().toISOString();
        await saveScope(idx, ACCOUNTS_INDEX_SCOPE);
      }

      const scopeKey = `acct_${rec.id}`;
      let vaultDb = await loadScope(scopeKey);
      if (!vaultDb) {
        const freshSnap = createFreshProfileSnapshot({ name: rec.name || 'Athlete' });
        const profileId = `profile_${rec.id}`;
        vaultDb = {
          ...freshSnap,
          ownerAccountId: rec.id,
          ownerGmail: rec.gmail,
          activeProfileId: profileId,
          profiles: [
            {
              id: profileId,
              name: freshSnap.userProfile.name,
              gmail: rec.gmail,
              avatarColor: '#ccff00',
              goal: 'maintain',
              createdAt: rec.createdAt || new Date().toISOString(),
              data: freshSnap
            }
          ],
          dailyArchives: {}
        };
      }
      upsertDailyArchiveOnDb(vaultDb, today, rec);
      await saveScope(vaultDb, scopeKey);

      return {
        status: 200,
        body: {
          success: true,
          isNewAccount: false,
          token: rec.sessionToken,
          account: publicAccountView(rec),
          database: vaultDb,
          capabilities: getServerCapabilities()
        }
      };
    }

    if (mode === 'login') {
      return {
        status: 404,
        body: {
          error: 'No saved account matches that Gmail or mobile number yet. Create an account to save your data.'
        }
      };
    }

    const hasIncomingProfile = false;
    if (!gmail) {
      return {
        status: 400,
        body: { error: 'A valid Gmail address (e.g. you@gmail.com) is required for every profile.' }
      };
    }

function formatDisplayNameFromEmail(gmail) {
  const local = String(gmail || '').split('@')[0] || 'Athlete';
  const cleaned = local.replace(/[._-]+/g, ' ').replace(/\d+/g, ' ').trim();
  const base = cleaned || local;
  return base
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ') || 'Athlete';
}

    // Create new isolated persistent account vault tied strictly to this Gmail
    const newId = `u_${randomBytes(8).toString('hex')}`;
    const { salt, hash } = hashPasscode(passcode);
    const sessionToken = randomBytes(24).toString('hex');
    const displayName =
      String(body.name || '').trim() ||
      formatDisplayNameFromEmail(gmail);

    const newRec = {
      id: newId,
      name: displayName,
      gmail,
      phone,
      autoDailySave: true,
      autoDailyEmail: true,
      deliveryChannel: gmail && phone ? 'both' : 'gmail',
      customWebhookUrl: '',
      passcodeSalt: salt,
      passcodeHash: hash,
      sessionToken,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    idx.accountsById[newId] = newRec;
    idx.emailToId[gmail] = newId;
    if (phoneDigits) indexPhoneKeys(idx, phone, newId);
    await saveScope(idx, ACCOUNTS_INDEX_SCOPE);

    const freshSnap = createFreshProfileSnapshot({
      name: displayName,
      goal: body.goal || 'maintain',
      heightCm: body.heightCm || 175,
      weightKg: body.weightKg || 70,
      targetWeightKg: body.targetWeightKg || body.weightKg || 70,
      bodyFatPercent: body.bodyFatPercent || 16,
      unitSystem: body.unitSystem || 'metric',
      dailyStepGoal: body.dailyStepGoal || 10000
    });
    const profileId = `profile_${newId}`;
    const isolatedProfiles = [
      {
        id: profileId,
        name: freshSnap.userProfile.name,
        gmail,
        avatarColor: body.avatarColor || '#ccff00',
        goal: body.goal || 'maintain',
        createdAt: new Date().toISOString(),
        data: freshSnap
      }
    ];
    const seedVault = {
      ...freshSnap,
      ownerAccountId: newId,
      ownerGmail: gmail,
      activeProfileId: profileId,
      profiles: isolatedProfiles,
      dailyArchives: {}
    };

    upsertDailyArchiveOnDb(seedVault, today, newRec);
    await saveScope(seedVault, `acct_${newId}`);

    return {
      status: 201,
      body: {
        success: true,
        isNewAccount: true,
        token: sessionToken,
        account: publicAccountView(newRec),
        database: seedVault,
        capabilities: getServerCapabilities()
      }
    };
  }

  // C. Update linked Gmail / Mobile Number / delivery settings (requires session)
  if (pathname === '/api/auth/contact' && method === 'POST') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) {
      return { status: resolved.errorStatus, body: resolved.errorBody };
    }
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Sign in with Gmail or mobile number first.' } };
    }

    const body = await getBody();
    const idx = resolved.index;
    const rec = resolved.account;

    const nextGmail = body.gmail !== undefined ? normalizeEmail(body.gmail) : rec.gmail;
    const nextPhone = body.phone !== undefined ? normalizePhone(body.phone) : rec.phone;
    if (body.gmail && !nextGmail) {
      return { status: 400, body: { error: 'Invalid Gmail/email address format.' } };
    }
    if (body.phone && !nextPhone) {
      return { status: 400, body: { error: 'Invalid mobile number format (use 8-15 digits, e.g. +919876543210).' } };
    }
    if (!nextGmail) {
      return { status: 400, body: { error: 'A linked Gmail address is required on every profile.' } };
    }

    const nextDigits = phoneDigitsOnly(nextPhone);
    const existingPhoneOwner = nextDigits ? resolvePhoneId(idx, nextPhone) : null;
    if (nextGmail && idx.emailToId[nextGmail] && idx.emailToId[nextGmail] !== rec.id) {
      return { status: 409, body: { error: 'That Gmail is already linked to another TRIBE account.' } };
    }
    if (existingPhoneOwner && existingPhoneOwner !== rec.id) {
      return { status: 409, body: { error: 'That mobile number is already linked to another TRIBE account.' } };
    }

    if (body.customWebhookUrl && !isSafeHttpsUrl(body.customWebhookUrl)) {
      return {
        status: 400,
        body: { error: 'Custom webhook must be a public https:// URL.' }
      };
    }

    if (rec.gmail && rec.gmail !== nextGmail) delete idx.emailToId[rec.gmail];
    if (rec.phone && phoneDigitsOnly(rec.phone) !== nextDigits) {
      unindexPhoneKeys(idx, rec.phone);
    }

    rec.gmail = nextGmail;
    rec.phone = nextPhone;
    if (body.name !== undefined && String(body.name).trim()) {
      rec.name = String(body.name).trim();
    }
    if (body.autoDailySave !== undefined) {
      rec.autoDailySave = Boolean(body.autoDailySave);
    }
    if (body.autoDailyEmail !== undefined) {
      rec.autoDailyEmail = Boolean(body.autoDailyEmail);
    }
    if (body.deliveryChannel) {
      rec.deliveryChannel = body.deliveryChannel;
    }
    if (body.customWebhookUrl !== undefined) {
      rec.customWebhookUrl = String(body.customWebhookUrl || '').trim();
    }
    rec.updatedAt = new Date().toISOString();

    if (nextGmail) idx.emailToId[nextGmail] = rec.id;
    if (nextDigits) indexPhoneKeys(idx, nextPhone, rec.id);
    await saveScope(idx, ACCOUNTS_INDEX_SCOPE);

    return {
      status: 200,
      body: {
        success: true,
        account: publicAccountView(rec),
        capabilities: getServerCapabilities()
      }
    };
  }

  // D. Save/Update a precise daily summary snapshot into persistent vault
  if (pathname === '/api/reports/daily-save' && method === 'POST') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) {
      return { status: resolved.errorStatus, body: resolved.errorBody };
    }
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Sign in with Gmail first.' } };
    }
    const body = await getBody();
    const scopeKey = resolved.scopeKey;
    const rawDb = (await loadScope(scopeKey)) || createFreshProfileSnapshot({ name: resolved.account.name });
    const dateKey = body.date || getTodayIsoDate();
    const mergedForReport =
      body.snapshot && typeof body.snapshot === 'object'
        ? { ...rawDb, ...body.snapshot }
        : rawDb;

    const report = buildDailyReport(mergedForReport, dateKey, resolved.account || {});
    if (!rawDb.dailyArchives || typeof rawDb.dailyArchives !== 'object') {
      rawDb.dailyArchives = {};
    }
    rawDb.dailyArchives[dateKey] = report;

    await saveScope(rawDb, scopeKey);
    return {
      status: 200,
      body: {
        success: true,
        date: dateKey,
        report,
        totalDaysArchived: Object.keys(rawDb.dailyArchives).length
      }
    };
  }

  // E. List all saved daily archives for anytime access
  if (pathname === '/api/reports/daily-list' && method === 'GET') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) {
      return { status: resolved.errorStatus, body: resolved.errorBody };
    }
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Sign in with Gmail first.' } };
    }
    const rawDb = (await loadScope(resolved.scopeKey)) || {};
    const archives = rawDb.dailyArchives && typeof rawDb.dailyArchives === 'object' ? rawDb.dailyArchives : {};
    const days = Object.values(archives).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return {
      status: 200,
      body: {
        days,
        totalDays: days.length,
        account: publicAccountView(resolved.account)
      }
    };
  }

async function dispatchDailyReport({
  account,
  rawDb,
  scopeKey,
  dateKey,
  channel = 'both',
  gmailOverride = '',
  phoneOverride = '',
  customWebhookOverride = '',
  snapshotOverride = null,
  auto = false,
  saveScope,
  appendActivity,
  fetchFn = fetch
}) {
  const targetGmail = normalizeEmail(gmailOverride || account?.gmail || '');
  const targetPhone = normalizePhone(phoneOverride || account?.phone || '');
  const customWebhook = String(customWebhookOverride || account?.customWebhookUrl || '').trim();

  let baseSnapshot = rawDb;
  if (!snapshotOverride && Array.isArray(rawDb?.profiles) && rawDb.activeProfileId) {
    const activeProf = rawDb.profiles.find((p) => p.id === rawDb.activeProfileId);
    if (activeProf?.data && typeof activeProf.data === 'object') {
      baseSnapshot = { ...rawDb, ...activeProf.data };
    }
  }
  const mergedForReport =
    snapshotOverride && typeof snapshotOverride === 'object'
      ? { ...baseSnapshot, ...snapshotOverride }
      : baseSnapshot;

  const existingArchive = rawDb?.dailyArchives?.[dateKey];
  const report = buildDailyReport(mergedForReport, dateKey, {
    gmail: targetGmail,
    phone: targetPhone
  });
  const html = buildDailyReportHtml(report);

  let serverEmailSent = false;
  let serverEmailProvider = null;
  let serverEmailError = '';
  if ((channel === 'gmail' || channel === 'both') && targetGmail) {
    const emailRes = await sendServerEmail({
      to: targetGmail,
      subject: report.subject,
      text: report.preciseText,
      html,
      fetchFn
    });
    serverEmailSent = Boolean(emailRes.sent);
    serverEmailProvider = emailRes.provider || null;
    serverEmailError = emailRes.error || '';
  }

  let serverSmsSent = false;
  let serverSmsError = '';
  if (
    !auto &&
    (channel === 'mobile' || channel === 'both') &&
    targetPhone &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    try {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
      const form = new URLSearchParams({
        To: targetPhone,
        From: process.env.TWILIO_FROM_NUMBER,
        Body: report.preciseText.slice(0, 1500)
      });
      const smsRes = await fetchFn(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form.toString()
      });
      serverSmsSent = smsRes.ok;
      if (!smsRes.ok) serverSmsError = `Twilio HTTP ${smsRes.status}`;
    } catch (err) {
      serverSmsError = err?.message || 'SMS request failed';
    }
  }

  let webhookSent = false;
  let webhookError = '';
  const webhookTarget = customWebhook || process.env.TRIBE_DELIVERY_WEBHOOK_URL || '';
  if (webhookTarget) {
    if (!isSafeHttpsUrl(webhookTarget)) {
      webhookError = 'Webhook URL must be a public https:// endpoint.';
    } else {
      try {
        const whRes = await fetchFn(webhookTarget, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: auto ? 'tribe.daily_report_auto' : 'tribe.daily_report',
            date: dateKey,
            account: {
              name: account?.name || report.structured.profileName,
              gmail: targetGmail,
              phone: targetPhone
            },
            report,
            html
          })
        });
        webhookSent = whRes.ok;
        if (!whRes.ok) webhookError = `Webhook HTTP ${whRes.status}`;
      } catch (err) {
        webhookError = err?.message || 'Webhook delivery failed';
      }
    }
  }

  if (!rawDb.dailyArchives || typeof rawDb.dailyArchives !== 'object') {
    rawDb.dailyArchives = {};
  }
  const deliveredAt = serverEmailSent || webhookSent ? new Date().toISOString() : existingArchive?.autoEmailedAt || null;
  rawDb.dailyArchives[dateKey] = {
    ...report,
    ...(deliveredAt ? { autoEmailedAt: deliveredAt } : {}),
    ...(serverEmailProvider ? { autoEmailProvider: serverEmailProvider } : existingArchive?.autoEmailProvider ? { autoEmailProvider: existingArchive.autoEmailProvider } : {})
  };

  if (typeof appendActivity === 'function') {
    appendActivity(rawDb, {
      type: 'report',
      title: auto && (serverEmailSent || webhookSent)
        ? `Auto-Sent Daily Report to Mail (${dateKey})`
        : `Saved Daily Vault Report (${dateKey})`,
      description: `${report.structured.nutrition.calories} kcal • ${report.structured.workouts.count} workouts • ${report.structured.activity.steps.toLocaleString()} steps`,
      icon: 'Sparkles',
      badgeColor: 'lime',
      date: dateKey
    });
  }

  await saveScope(rawDb, scopeKey);

  return {
    report: rawDb.dailyArchives[dateKey],
    totalDaysArchived: Object.keys(rawDb.dailyArchives).length,
    delivery: {
      savedToCloudVault: true,
      auto,
      serverEmailSent,
      serverEmailProvider,
      serverEmailError,
      serverSmsSent,
      serverSmsError,
      webhookSent,
      webhookError,
      capabilities: getServerCapabilities()
    },
    links: buildDeliveryLinks(report, targetGmail, targetPhone)
  };
}

  // F. Archive daily report AND dispatch via configured server providers + return exact Gmail/WhatsApp/SMS links
  if (pathname === '/api/reports/send' && method === 'POST') {
    const resolved = await resolveAccountSession({ headers, searchParams, loadScope });
    if (resolved.errorStatus) {
      return { status: resolved.errorStatus, body: resolved.errorBody };
    }
    if (!resolved.authenticated || !resolved.account) {
      return { status: 401, body: { error: 'Sign in with Gmail first.' } };
    }
    const body = await getBody();
    const scopeKey = resolved.scopeKey;
    const rawDb = (await loadScope(scopeKey)) || createFreshProfileSnapshot({ name: resolved.account.name });
    const dateKey = body.date || getTodayIsoDate();

    // Prevent duplicate autonomous background emails for the same date
    if (body.auto && rawDb?.dailyArchives?.[dateKey]?.autoEmailedAt) {
      return {
        status: 200,
        body: {
          success: true,
          alreadySent: true,
          report: rawDb.dailyArchives[dateKey],
          totalDaysArchived: Object.keys(rawDb.dailyArchives).length,
          delivery: {
            savedToCloudVault: true,
            auto: true,
            serverEmailSent: true,
            alreadySent: true,
            capabilities: getServerCapabilities()
          }
        }
      };
    }

    const result = await dispatchDailyReport({
      account: resolved.account,
      rawDb,
      scopeKey,
      dateKey,
      channel: body.channel || 'both',
      gmailOverride: body.gmail || '',
      phoneOverride: body.phone || '',
      customWebhookOverride: body.customWebhookUrl || '',
      snapshotOverride: body.snapshot || null,
      auto: Boolean(body.auto),
      saveScope,
      appendActivity,
      fetchFn
    });

    return {
      status: 200,
      body: {
        success: true,
        ...result
      }
    };
  }

  // G. Autonomous Nightly Schedule Runner (Vercel Schedule / CRON_SECRET authenticated)
  if (pathname === '/api/reports/cron-daily' && (method === 'POST' || method === 'GET')) {
    const cronSecret = String(process.env.CRON_SECRET || '').trim();
    const authHeader = String(headers['authorization'] || headers['Authorization'] || '').trim();
    if (!cronSecret || !safeTokenMatch(authHeader, `Bearer ${cronSecret}`)) {
      return { status: 401, body: { error: 'Unauthorized cron schedule trigger.' } };
    }

    const dateKey = searchParams?.get('date') || getIstDateKey(new Date());
    const idx = await loadAccountsIndex(loadScope);
    const accounts = Object.values(idx.accountsById || {});
    let processed = 0;
    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const acc of accounts) {
      if (!acc?.id || !acc.gmail || acc.autoDailySave === false || acc.autoDailyEmail === false) {
        skipped += 1;
        continue;
      }
      processed += 1;
      const scopeKey = `acct_${acc.id}`;
      const rawDb = (await loadScope(scopeKey)) || createFreshProfileSnapshot({ name: acc.name });
      if (rawDb?.dailyArchives?.[dateKey]?.autoEmailedAt) {
        skipped += 1;
        continue;
      }
      const res = await dispatchDailyReport({
        account: acc,
        rawDb,
        scopeKey,
        dateKey,
        channel: 'gmail',
        auto: true,
        saveScope,
        appendActivity,
        fetchFn
      });
      if (res.delivery.serverEmailSent || res.delivery.webhookSent) {
        sent += 1;
      } else {
        failed += 1;
      }
    }

    return {
      status: 200,
      body: {
        success: true,
        dateKey,
        processed,
        sent,
        skipped,
        failed,
        capabilities: getServerCapabilities()
      }
    };
  }

  return null;
}
