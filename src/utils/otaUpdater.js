const OTA_CACHE_NAME = 'tribe-ota-cache-v1';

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
    return { entryScript: '', entryCss: '', scriptHash: '' };
  }
  const scriptSrc =
    document.querySelector('script[src*="assets/index-"]')?.getAttribute('src') || '';
  const cssHref =
    document.querySelector('link[href*="assets/index-"]')?.getAttribute('href') || '';
  const scriptMatch = scriptSrc.match(/(assets\/index-([A-Za-z0-9_-]+)\.js)/);
  const cssMatch = cssHref.match(/(assets\/index-([A-Za-z0-9_-]+)\.css)/);
  return {
    entryScript: scriptMatch?.[1] || '',
    scriptHash: scriptMatch?.[2] || '',
    entryCss: cssMatch?.[1] || ''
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
  isBusy = false
} = {}) {
  const checkedAt = new Date().toISOString();
  const running = getRunningBundleInfo();

  if (!isOnlineOtaHost() || !running.scriptHash) {
    return {
      status: 'up_to_date',
      buildId: running.scriptHash || 'local',
      webVersion: 'local',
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

    const remoteScript = remoteManifest?.entryScript || htmlScript;
    const remoteCss = remoteManifest?.entryCss || htmlCss;
    const remoteBuildId =
      remoteManifest?.buildId ||
      remoteScript.match(/assets\/index-([A-Za-z0-9_-]+)\.js/)?.[1] ||
      '';

    const scriptChanged = Boolean(remoteScript && running.entryScript && remoteScript !== running.entryScript);
    const cssChanged = Boolean(remoteCss && running.entryCss && remoteCss !== running.entryCss);

    if (!scriptChanged && !cssChanged) {
      return {
        status: 'up_to_date',
        buildId: remoteBuildId || running.scriptHash,
        webVersion: remoteManifest?.webVersion || '1.5.0',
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

    if (activeWorkout || isBusy) {
      return {
        status: 'ready_deferred',
        buildId: remoteBuildId,
        webVersion: remoteManifest?.webVersion || '1.5.0',
        newAssetsCount,
        totalAssetsCount,
        checkedAt,
        message: `Synced ${newAssetsCount || 1} changed file${newAssetsCount === 1 ? '' : 's'} in background. Will apply after workout.`
      };
    }

    return {
      status: 'applying',
      buildId: remoteBuildId,
      webVersion: remoteManifest?.webVersion || '1.5.0',
      newAssetsCount,
      totalAssetsCount,
      checkedAt,
      message: `Synced ${newAssetsCount || 1} updated file${newAssetsCount === 1 ? '' : 's'} online — applying now...`
    };
  } catch {
    return {
      status: 'error',
      buildId: running.scriptHash,
      webVersion: '',
      newAssetsCount: 0,
      totalAssetsCount: 0,
      checkedAt,
      message: 'Could not reach update server right now.'
    };
  }
}

export async function checkNativeShellRequirement() {
  if (typeof window === 'undefined' || !window.TribeAndroidBridge) return null;
  const basePath = getBaseAppPath();
  let installedCode = window.TribeAndroidBridge.getHealthSummaryJson ? 6 : 5;
  try {
    if (window.TribeAndroidBridge.getAppVersionJson) {
      const parsed = JSON.parse(window.TribeAndroidBridge.getAppVersionJson());
      if (parsed?.versionCode) installedCode = Number(parsed.versionCode);
    }
  } catch {
    // Fallback to default versionCode estimate
  }

  const res = await fetch(`${basePath}app-version.json?_t=${Date.now()}`, {
    cache: 'no-store'
  });
  if (!res.ok) return null;
  const remote = await res.json().catch(() => null);
  if (!remote) return null;

  // Only prompt full APK reinstall when a breaking native Android change raises minNativeVersionCode
  const requiredMinNative = Number(remote.minNativeVersionCode || 0);
  if (requiredMinNative > installedCode && remote.apkUrl) {
    return {
      available: true,
      versionCode: Number(remote.versionCode || requiredMinNative),
      versionName: remote.versionName || 'latest',
      apkUrl: remote.apkUrl,
      notes: remote.notes || 'Required Android system bridge update ready.'
    };
  }
  return null;
}
