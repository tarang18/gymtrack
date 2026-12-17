import { useState, useEffect, useCallback } from 'react';

const THEME_STORAGE_KEY = 'gymtrack_theme';
const THEME_EVENT = 'tribe-theme-changed';
const SYSTEM_THEME_EVENT = 'tribe-system-theme';

function normalizeThemeMode(raw) {
  if (raw === 'dark' || raw === 'light') return raw;
  if (raw === 'system' || raw === 'auto') return 'system';
  return 'system';
}

export function isPhoneSystemDark() {
  if (typeof window === 'undefined') return false;
  if (typeof window.__tribeNativeSystemDark === 'boolean') {
    return window.__tribeNativeSystemDark;
  }
  try {
    const nativeMode = window.TribeAndroidBridge?.getSystemTheme?.();
    if (nativeMode === 'dark') return true;
    if (nativeMode === 'light') return false;
  } catch {
    // Fallback to CSS media query below
  }
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function getStoredThemeMode() {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return normalizeThemeMode(raw);
  } catch {
    return 'system';
  }
}

export function resolveEffectiveTheme(mode = getStoredThemeMode()) {
  const safeMode = normalizeThemeMode(mode);
  if (safeMode === 'dark') return 'dark';
  if (safeMode === 'light') return 'light';
  return isPhoneSystemDark() ? 'dark' : 'light';
}

export function applyThemeMode(mode = getStoredThemeMode(), { persist = true } = {}) {
  const safeMode = normalizeThemeMode(mode);
  const resolved = resolveEffectiveTheme(safeMode);
  const isDark = resolved === 'dark';

  if (typeof window !== 'undefined') {
    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, safeMode);
      } catch {
        // Ignore storage quota errors
      }
    }
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.dataset.theme = resolved;
    root.dataset.themeMode = safeMode;
    root.style.colorScheme = resolved;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0e1015' : '#faf5ee');
    }

    try {
      window.TribeAndroidBridge?.setThemeMode?.(resolved);
    } catch {
      // Optional Android native bar sync
    }

    window.dispatchEvent(new CustomEvent(THEME_EVENT, {
      detail: { mode: safeMode, resolved, systemIsDark: isPhoneSystemDark() }
    }));
  }

  return resolved;
}

export function useAppTheme() {
  const [themeMode, setModeState] = useState(() => getStoredThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState(() => resolveEffectiveTheme(getStoredThemeMode()));
  const [systemIsDark, setSystemIsDark] = useState(() => isPhoneSystemDark());

  useEffect(() => {
    const syncAll = () => {
      const m = getStoredThemeMode();
      const sysDark = isPhoneSystemDark();
      setModeState(m);
      setSystemIsDark(sysDark);
      const nextResolved = applyThemeMode(m, { persist: false });
      setResolvedTheme(nextResolved);
    };

    const onThemeEvent = (e) => {
      if (e?.detail?.mode) setModeState(e.detail.mode);
      if (typeof e?.detail?.systemIsDark === 'boolean') setSystemIsDark(e.detail.systemIsDark);
      if (e?.detail?.resolved) setResolvedTheme(e.detail.resolved);
      else syncAll();
    };

    const onNativeSystemTheme = (e) => {
      if (typeof e?.detail?.isDark === 'boolean') {
        window.__tribeNativeSystemDark = e.detail.isDark;
      }
      syncAll();
    };

    const onMediaChange = () => {
      syncAll();
    };

    const onForeground = () => {
      if (document.visibilityState === 'visible') {
        syncAll();
      }
    };

    window.addEventListener(THEME_EVENT, onThemeEvent);
    window.addEventListener(SYSTEM_THEME_EVENT, onNativeSystemTheme);
    window.addEventListener('focus', onForeground);
    document.addEventListener('visibilitychange', onForeground);

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    if (mq?.addEventListener) {
      mq.addEventListener('change', onMediaChange);
    } else if (mq?.addListener) {
      mq.addListener(onMediaChange);
    }

    // Ensure DOM and native Android bridge reflect initial mode on mount
    applyThemeMode(getStoredThemeMode(), { persist: false });

    return () => {
      window.removeEventListener(THEME_EVENT, onThemeEvent);
      window.removeEventListener(SYSTEM_THEME_EVENT, onNativeSystemTheme);
      window.removeEventListener('focus', onForeground);
      document.removeEventListener('visibilitychange', onForeground);
      if (mq?.removeEventListener) {
        mq.removeEventListener('change', onMediaChange);
      } else if (mq?.removeListener) {
        mq.removeListener(onMediaChange);
      }
    };
  }, []);

  const setThemeMode = useCallback((nextMode) => {
    const safeMode = normalizeThemeMode(nextMode);
    const resolved = applyThemeMode(safeMode, { persist: true });
    setModeState(safeMode);
    setSystemIsDark(isPhoneSystemDark());
    setResolvedTheme(resolved);
  }, []);

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  }, [resolvedTheme, setThemeMode]);

  const enableAutoTheme = useCallback(() => {
    setThemeMode('system');
  }, [setThemeMode]);

  return {
    themeMode,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
    isAuto: themeMode === 'system',
    systemIsDark,
    setThemeMode,
    toggleTheme,
    enableAutoTheme
  };
}
