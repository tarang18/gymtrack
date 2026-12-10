import { useState, useEffect, useCallback } from 'react';

const THEME_STORAGE_KEY = 'gymtrack_theme';
const THEME_EVENT = 'tribe-theme-changed';

export function getStoredThemeMode() {
  if (typeof window === 'undefined') return 'light';
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'dark' || raw === 'system' || raw === 'light' ? raw : 'light';
  } catch {
    return 'light';
  }
}

export function resolveEffectiveTheme(mode = getStoredThemeMode()) {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyThemeMode(mode = getStoredThemeMode(), { persist = true } = {}) {
  const safeMode = mode === 'dark' || mode === 'system' ? mode : 'light';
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

    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { mode: safeMode, resolved } }));
  }

  return resolved;
}

export function useAppTheme() {
  const [themeMode, setModeState] = useState(() => getStoredThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState(() => resolveEffectiveTheme(getStoredThemeMode()));

  useEffect(() => {
    const sync = () => {
      const m = getStoredThemeMode();
      setModeState(m);
      setResolvedTheme(resolveEffectiveTheme(m));
    };

    const onThemeEvent = (e) => {
      if (e?.detail?.mode) setModeState(e.detail.mode);
      if (e?.detail?.resolved) setResolvedTheme(e.detail.resolved);
      else sync();
    };

    window.addEventListener(THEME_EVENT, onThemeEvent);

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const onMediaChange = () => {
      if (getStoredThemeMode() === 'system') {
        const nextResolved = applyThemeMode('system', { persist: false });
        setResolvedTheme(nextResolved);
      }
    };
    mq?.addEventListener?.('change', onMediaChange);

    // Ensure DOM and native Android bridge reflect initial mode on mount
    applyThemeMode(getStoredThemeMode(), { persist: false });

    return () => {
      window.removeEventListener(THEME_EVENT, onThemeEvent);
      mq?.removeEventListener?.('change', onMediaChange);
    };
  }, []);

  const setThemeMode = useCallback((nextMode) => {
    const resolved = applyThemeMode(nextMode, { persist: true });
    setModeState(nextMode === 'dark' || nextMode === 'system' ? nextMode : 'light');
    setResolvedTheme(resolved);
  }, []);

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  }, [resolvedTheme, setThemeMode]);

  return {
    themeMode,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
    setThemeMode,
    toggleTheme
  };
}
