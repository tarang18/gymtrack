import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

function deriveVaultKey() {
  const secret =
    process.env.TRIBE_TOKEN_ENCRYPTION_KEY ||
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.SPOTIFY_CLIENT_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    'tribe-local-dev-vault-key-change-in-prod';
  return createHash('sha256').update(String(secret)).digest();
}

export function encryptSecretJson(payload) {
  const key = deriveVaultKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
    data: encrypted.toString('base64url')
  };
}

export function decryptSecretJson(envelope) {
  if (!envelope || typeof envelope !== 'object' || !envelope.iv || !envelope.tag || !envelope.data) {
    return null;
  }
  try {
    const key = deriveVaultKey();
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(envelope.iv, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, 'base64url')),
      decipher.final()
    ]);
    return JSON.parse(decrypted.toString('utf8'));
  } catch {
    return null;
  }
}

export function safeEqualStrings(a, b) {
  if (!a || !b) return false;
  try {
    const bufA = Buffer.from(String(a), 'utf8');
    const bufB = Buffer.from(String(b), 'utf8');
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function signHmacState(payloadObj) {
  const secret = deriveVaultKey();
  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyHmacState(stateStr) {
  if (!stateStr || typeof stateStr !== 'string' || !stateStr.includes('.')) return null;
  const [encoded, sig] = stateStr.split('.');
  const secret = deriveVaultKey();
  const expectedSig = createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed?.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildAndroidOAuthReturnResponse({
  returnTo,
  paramsObj = {},
  badgeLabel = 'TRIBE Auth',
  successHeading = 'Signed In Successfully',
  errorHeading = 'Sign-In Cancelled',
  fallbackBody
}) {
  const safeReturnTo = String(returnTo || 'https://tarang18.github.io/gymtrack/').trim();
  const qs = new URLSearchParams(paramsObj || {}).toString();

  if (!safeReturnTo.startsWith('tribe://auth')) {
    const target = new URL(safeReturnTo);
    for (const [k, v] of Object.entries(paramsObj || {})) {
      target.searchParams.set(k, v);
    }
    const targetUrl = target.toString();
    return {
      status: 302,
      redirectUrl: targetUrl,
      body: fallbackBody || { redirectUrl: targetUrl }
    };
  }

  const customUrl = qs ? `tribe://auth?${qs}` : 'tribe://auth';
  const intentNoPkgUrl = qs
    ? `intent://auth?${qs}#Intent;scheme=tribe;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`
    : 'intent://auth#Intent;scheme=tribe;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end';
  const isErr = Boolean(paramsObj?.googleError || paramsObj?.spotifyError);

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
    p { font-size: 13px; color: #6e695e; margin: 0 0 18px; line-height: 1.5; }
    .btn { display: block; width: 100%; box-sizing: border-box; padding: 13px 16px; border-radius: 999px; background: #ff5a1f; color: #fff; font-weight: 800; font-size: 14px; text-decoration: none; margin-bottom: 10px; }
    .btn2 { display: block; width: 100%; box-sizing: border-box; padding: 11px 16px; border-radius: 999px; background: #faf5ee; color: #16151a; border: 1px solid #e8e0d2; font-weight: 700; font-size: 13px; text-decoration: none; margin-bottom: 10px; }
    .hint { font-size: 12px; color: #8a8578; margin: 10px 0 0; line-height: 1.45; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${escapeHtmlAttr(badgeLabel)}</div>
    <h1>${escapeHtmlAttr(isErr ? errorHeading : successHeading)}</h1>
    <p>${isErr ? 'Tap below or close this tab (`✕`) to return to TRIBE.' : 'Returning you to the TRIBE app now.'}</p>
    <a class="btn" id="openApp" href="${escapeHtmlAttr(intentNoPkgUrl)}">Return to TRIBE App</a>
    <a class="btn2" id="openDirect" href="${escapeHtmlAttr(customUrl)}">Open TRIBE Direct Link</a>
    <p class="hint">If the browser stays here, simply tap <strong>✕</strong> (top-left) or switch back to <strong>TRIBE</strong> — your sign-in finishes automatically.</p>
  </div>
  <script>
    (function () {
      var customUrl = ${JSON.stringify(customUrl)};
      setTimeout(function () {
        try { window.location.replace(customUrl); } catch (e) {}
      }, 120);
    })();
  </script>
</body>
</html>`;

  return {
    status: 200,
    html,
    redirectUrl: customUrl,
    body: fallbackBody || { redirectUrl: customUrl }
  };
}
