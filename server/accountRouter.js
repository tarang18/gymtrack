import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DEFAULT_DATABASE, createFreshProfileSnapshot } from '../src/data/defaultData.js';
import {
  normalizeEmail,
  normalizePhone,
  phoneDigitsOnly,
  phoneLookupKeys,
  getTodayIsoDate,
  buildDailyReport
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
  return {
    serverEmailConfigured: Boolean(process.env.RESEND_API_KEY),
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
    autoDailySave: rec.autoDailySave !== false,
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

export async function handleAccountAndReportRoutes({
  pathname,
  method,
  headers,
  searchParams,
  getBody,
  loadScope,
  saveScope,
  appendActivity
}) {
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

    // Create new isolated persistent account vault tied strictly to this Gmail
    const newId = `u_${randomBytes(8).toString('hex')}`;
    const { salt, hash } = hashPasscode(passcode);
    const sessionToken = randomBytes(24).toString('hex');
    const displayName =
      String(body.name || '').trim() ||
      gmail.split('@')[0] ||
      'Athlete';

    const newRec = {
      id: newId,
      name: displayName,
      gmail,
      phone,
      autoDailySave: true,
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
    const channel = body.channel || 'both'; // 'gmail' | 'mobile' | 'both' | 'webhook'

    const targetGmail = normalizeEmail(body.gmail || resolved.account?.gmail || '');
    const targetPhone = normalizePhone(body.phone || resolved.account?.phone || '');
    const customWebhook = String(body.customWebhookUrl || resolved.account?.customWebhookUrl || '').trim();

    const mergedForReport =
      body.snapshot && typeof body.snapshot === 'object'
        ? { ...rawDb, ...body.snapshot }
        : rawDb;

    const report = buildDailyReport(mergedForReport, dateKey, {
      gmail: targetGmail,
      phone: targetPhone
    });

    if (!rawDb.dailyArchives || typeof rawDb.dailyArchives !== 'object') {
      rawDb.dailyArchives = {};
    }
    rawDb.dailyArchives[dateKey] = report;

    let serverEmailSent = false;
    let serverEmailError = '';
    if ((channel === 'gmail' || channel === 'both') && targetGmail && process.env.RESEND_API_KEY) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || 'TRIBE Fitness <onboarding@resend.dev>',
            to: [targetGmail],
            subject: report.subject,
            text: report.preciseText
          })
        });
        serverEmailSent = res.ok;
        if (!res.ok) serverEmailError = `Resend HTTP ${res.status}`;
      } catch (err) {
        serverEmailError = err?.message || 'Email request failed';
      }
    }

    let serverSmsSent = false;
    let serverSmsError = '';
    if (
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
        const smsRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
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
          const whRes = await fetch(webhookTarget, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'tribe.daily_report',
              date: dateKey,
              account: {
                name: resolved.account?.name || report.structured.profileName,
                gmail: targetGmail,
                phone: targetPhone
              },
              report
            })
          });
          webhookSent = whRes.ok;
          if (!whRes.ok) webhookError = `Webhook HTTP ${whRes.status}`;
        } catch (err) {
          webhookError = err?.message || 'Webhook delivery failed';
        }
      }
    }

    appendActivity(rawDb, {
      type: 'report',
      title: `Saved Daily Vault Report (${dateKey})`,
      description: `${report.structured.nutrition.calories} kcal • ${report.structured.workouts.count} workouts • ${report.structured.activity.steps.toLocaleString()} steps`,
      icon: 'Sparkles',
      badgeColor: 'lime',
      date: dateKey
    });

    await saveScope(rawDb, scopeKey);

    return {
      status: 200,
      body: {
        success: true,
        report,
        totalDaysArchived: Object.keys(rawDb.dailyArchives).length,
        delivery: {
          savedToCloudVault: true,
          serverEmailSent,
          serverEmailError,
          serverSmsSent,
          serverSmsError,
          webhookSent,
          webhookError,
          capabilities: getServerCapabilities()
        },
        links: buildDeliveryLinks(report, targetGmail, targetPhone)
      }
    };
  }

  return null;
}
