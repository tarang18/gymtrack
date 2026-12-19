const OTA_CACHE_NAME = 'tribe-ota-cache-v1';
const AUTO_OTA_PREF_KEY = 'tribe_auto_ota_enabled';

export function getAutoOtaEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AUTO_OTA_PREF_KEY);
    return raw === null ? true : raw !== 'false';
  } catch {
    return true;
  }
}

export function setAutoOtaEnabled(enabled) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTO_OTA_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function getInstalledNativeShellInfo() {
  if (typeof window === 'undefined' || !window.TribeAndroidBridge) return null;
  let info = {
    versionCode: window.TribeAndroidBridge.getHealthSummaryJson ? 6 : 5,
    versionName: '1.5.0',
    signingScheme: 'legacy-debug'
  };
  try {
    if (window.TribeAndroidBridge.getAppVersionJson) {
      const parsed = JSON.parse(window.TribeAndroidBridge.getAppVersionJson());
      info = {
        versionCode: Number(parsed?.versionCode || info.versionCode),
        versionName: parsed?.versionName || info.versionName,
        signingScheme: parsed?.signingScheme || (Number(parsed?.versionCode) >= 100 ? 'release-persistent' : 'legacy-debug')
      };
    }
  } catch {
    // Keep fallback
  }
  return info;
}

export function getBaseAppPath() {
  if (typeof window === 'undefined') return '/';
  const p = window.location.pathname || '/';
  return p.endsWith('/') ? p : p.replace(/[^/]*$/, '');
}

export function stripOtaQueryParam() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('_ota')) {
      url.searchParams.delete('_ota');
      const clean = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(null, '', clean);
    }
  } catch {
    // Ignore history replace errors
  }
}

export function getRunningBundleInfo() {
  if (typeof document === 'undefined') {
    return { entryScript: '', entryCss: '', scriptHash: '', buildId: '' };
  }
  const scriptSrc =
    document.querySelector('script[src*="assets/index-"]')?.getAttribute('src') || '';
  const cssHref =
    document.querySelector('link[href*="assets/index-"]')?.getAttribute('href') || '';
  const metaBuildId =
    document.querySelector('meta[name="tribe-build-id"]')?.getAttribute('content') || '';
  const scriptMatch = scriptSrc.match(/(assets\/index-([A-Za-z0-9_-]+)\.js)/);
  const cssMatch = cssHref.match(/(assets\/index-([A-Za-z0-9_-]+)\.css)/);
  return {
    entryScript: scriptMatch?.[1] || '',
    scriptHash: scriptMatch?.[2] || '',
    entryCss: cssMatch?.[1] || '',
    buildId: metaBuildId || scriptMatch?.[2] || ''
  };
}

export function isOnlineOtaHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return (
    host.endsWith('github.io') ||
    host.endsWith('workers.dev') ||
    host.endsWith('vercel.app')
  );
}

export async function registerOnlineServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (window.location.protocol !== 'https:' || !isOnlineOtaHost()) return null;
  try {
    const swUrl = `${getBaseAppPath()}sw.js`;
    const reg = await navigator.serviceWorker.register(swUrl, {
      scope: getBaseAppPath(),
      updateViaCache: 'none'
    });
    reg.update?.().catch(() => {});
    return reg;
  } catch {
    return null;
  }
}

async function prefetchDeltaAssets(basePath, assets = [], indexHtmlText = '') {
  const uniqueAssets = Array.from(new Set(assets.filter(Boolean)));
  const totalAssetsCount = uniqueAssets.length;
  let newAssetsCount = 0;

  if (typeof window === 'undefined' || !('caches' in window)) {
    return { newAssetsCount: uniqueAssets.length, totalAssetsCount };
  }

  try {
    const cache = await window.caches.open(OTA_CACHE_NAME);
    const toFetch = [];

    for (const rel of uniqueAssets) {
      const fullUrl = new URL(`${basePath}${rel.replace(/^\/+/, '')}`, window.location.origin).href;
      const hit = await cache.match(fullUrl);
      if (!hit) {
        toFetch.push({ rel, fullUrl });
      }
    }

    newAssetsCount = toFetch.length;

    await Promise.all(
      toFetch.map(async ({ fullUrl }) => {
        try {
          const res = await fetch(fullUrl, { cache: 'no-store' });
          if (res && res.ok) {
            await cache.put(fullUrl, res.clone());
          }
        } catch {
          // Ignore individual prefetch failure; browser will fetch normally
        }
      })
    );

    if (indexHtmlText) {
      const shellUrl = new URL(`${basePath}index.html`, window.location.origin).href;
      const shellRes = new Response(indexHtmlText, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
      await cache.put(shellUrl, shellRes.clone());
    }

    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'PRUNE_ASSETS',
        validAssets: uniqueAssets
      });
    }

    return { newAssetsCount, totalAssetsCount };
  } catch {
    return { newAssetsCount: uniqueAssets.length, totalAssetsCount };
  }
}

export function applySyncedOnlineUpdate(buildId = '') {
  if (typeof window === 'undefined') return;
  const basePath = getBaseAppPath();
  const nextUrl = `${window.location.origin}${basePath}?_ota=${encodeURIComponent(
    buildId || String(Date.now())
  )}${window.location.hash || ''}`;

  try {
    if (window.TribeAndroidBridge?.applyOnlineUpdate) {
      window.TribeAndroidBridge.applyOnlineUpdate(nextUrl);
      return;
    }
  } catch {
    // Fall back to browser reload below
  }

  window.location.replace(nextUrl);
}

export async function checkAndSyncOnlineUpdate({
  activeWorkout = false,
  isBusy = false,
  manual = false
} = {}) {
  const checkedAt = new Date().toISOString();
  const running = getRunningBundleInfo();

  if (!isOnlineOtaHost() || !running.scriptHash) {
    return {
      status: 'up_to_date',
      buildId: running.buildId || 'local',
      webVersion: '1.6.0',
      newAssetsCount: 0,
      totalAssetsCount: 0,
      checkedAt,
      message: 'Running latest local bundle.'
    };
  }

  const basePath = getBaseAppPath();

  try {
    let remoteManifest = null;
    try {
      const manifestRes = await fetch(`${basePath}ota-manifest.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (manifestRes.ok) {
        remoteManifest = await manifestRes.json().catch(() => null);
      }
    } catch {
      remoteManifest = null;
    }

    const htmlRes = await fetch(`${basePath}index.html?_ota=${Date.now()}`, {
      cache: 'no-store'
    });
    const htmlText = htmlRes.ok ? await htmlRes.text() : '';
    const htmlScript = htmlText.match(/(assets\/index-([A-Za-z0-9_-]+)\.js)/)?.[1] || '';
    const htmlCss = htmlText.match(/(assets\/index-([A-Za-z0-9_-]+)\.css)/)?.[1] || '';
    const htmlBuildId =
      htmlText.match(/<meta\s+name=["']tribe-build-id["']\s+content=["']([^"']+)["']/i)?.[1] || '';

    const remoteScript = remoteManifest?.entryScript || htmlScript;
    const remoteCss = remoteManifest?.entryCss || htmlCss;
    const remoteBuildId =
      remoteManifest?.buildId ||
      htmlBuildId ||
      remoteScript.match(/assets\/index-([A-Za-z0-9_-]+)\.js/)?.[1] ||
      '';

    const scriptChanged = Boolean(remoteScript && running.entryScript && remoteScript !== running.entryScript);
    const cssChanged = Boolean(remoteCss && running.entryCss && remoteCss !== running.entryCss);
    const buildIdChanged = Boolean(remoteBuildId && running.buildId && remoteBuildId !== running.buildId);

    if (!scriptChanged && !cssChanged && !buildIdChanged) {
      return {
        status: 'up_to_date',
        buildId: remoteBuildId || running.buildId,
        webVersion: remoteManifest?.webVersion || '1.6.0',
        newAssetsCount: 0,
        totalAssetsCount: remoteManifest?.assetCount || 0,
        checkedAt,
        message: 'App is up to date online.'
      };
    }

    const deltaAssets =
      Array.isArray(remoteManifest?.assets) && remoteManifest.assets.length > 0
        ? remoteManifest.assets
        : [remoteScript, remoteCss].filter(Boolean);

    const { newAssetsCount, totalAssetsCount } = await prefetchDeltaAssets(
      basePath,
      deltaAssets,
      htmlText
    );

    const autoApply = getAutoOtaEnabled();
    if (!manual && (activeWorkout || isBusy || !autoApply)) {
      return {
        status: 'ready_deferred',
        buildId: remoteBuildId,
        webVersion: remoteManifest?.webVersion || '1.6.0',
        newAssetsCount,
        totalAssetsCount,
        checkedAt,
        message: `Synced ${newAssetsCount || 1} changed file${newAssetsCount === 1 ? '' : 's'} online — tap Apply when ready.`
      };
    }

    return {
      status: 'applying',
      buildId: remoteBuildId,
      webVersion: remoteManifest?.webVersion || '1.6.0',
      newAssetsCount,
      totalAssetsCount,
      checkedAt,
      message: `Synced ${newAssetsCount || 1} updated file${newAssetsCount === 1 ? '' : 's'} — applying seamlessly...`
    };
  } catch {
    return {
      status: 'error',
      buildId: running.buildId,
      webVersion: '',
      newAssetsCount: 0,
      totalAssetsCount: 0,
      checkedAt,
      message: 'Could not reach update server right now.'
    };
  }
}

export async function checkNativeShellRequirement() {
  const shell = getInstalledNativeShellInfo();
  if (!shell) return null;
  const basePath = getBaseAppPath();

  const res = await fetch(`${basePath}app-version.json?_t=${Date.now()}`, {
    cache: 'no-store'
  });
  if (!res.ok) return null;
  const remote = await res.json().catch(() => null);
  if (!remote) return null;

  // Only prompt full APK reinstall when a breaking native Android change raises minNativeVersionCode
  // above the installed versionCode (never for normal web/UI releases).
  const requiredMinNative = Number(remote.minNativeVersionCode || 0);
  if (requiredMinNative > shell.versionCode && remote.apkUrl) {
    const isLegacyDebugUpgrade = shell.versionCode < 100 || shell.signingScheme === 'legacy-debug';
    return {
      available: true,
      versionCode: Number(remote.versionCode || requiredMinNative),
      versionName: remote.versionName || 'latest',
      apkUrl: remote.apkUrl,
      isLegacyDebugUpgrade,
      notes: isLegacyDebugUpgrade
        ? 'One-time upgrade to persistent-key shell so all future updates install cleanly without uninstalling.'
        : remote.notes || 'Required Android system bridge update ready.'
    };
  }
  return null;
}
