import React, { createContext, useState, useEffect, useCallback } from 'react';

export const THEME_STORAGE_KEY = 'period_tracker_theme';
export const VALID_THEMES = ['light', 'dark', 'system'];
export const LIGHT_THEME_COLOR = '#E11D74';
export const DARK_THEME_COLOR = '#190F1B';

const DEFAULT_CONTEXT_VALUE = {
  theme: 'light',
  resolvedTheme: 'light',
  isDark: false,
  setTheme: () => {},
  toggleDarkMode: () => {},
};

export const ThemeContext = createContext(DEFAULT_CONTEXT_VALUE);

/**
 * Safely reads saved theme preference from localStorage.
 *
 * @returns {'light' | 'dark' | 'system'}
 */
export function loadSavedTheme() {
  try {
    if (
      typeof window === 'undefined' ||
      !window.localStorage ||
      typeof window.localStorage.getItem !== 'function'
    ) {
      return 'light';
    }
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.includes(raw) ? raw : 'light';
  } catch {
    return 'light';
  }
}

/**
 * Safely resolves whether system prefers dark color scheme.
 *
 * @returns {boolean}
 */
export function getSystemPrefersDark() {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return Boolean(window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => loadSavedTheme());
  const [systemDark, setSystemDark] = useState(() => getSystemPrefersDark());

  // Listen for OS theme changes when using 'system' preference
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      setSystemDark(Boolean(e.matches));
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
    return undefined;
  }, []);

  const resolvedTheme =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  const isDark = resolvedTheme === 'dark';

  // Sync HTML class and browser theme-color meta tag
  useEffect(() => {
    if (typeof document === 'undefined') return;

    document.documentElement.classList.toggle('dark', isDark);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
      );
    }
  }, [isDark]);

  const setTheme = useCallback((nextTheme) => {
    const normalized = VALID_THEMES.includes(nextTheme) ? nextTheme : 'light';
    setThemeState(normalized);
    try {
      if (
        typeof window !== 'undefined' &&
        window.localStorage &&
        typeof window.localStorage.setItem === 'function'
      ) {
        window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
      }
    } catch {
      // Ignore storage failures in private browsing
    }
  }, []);

  const toggleDarkMode = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark');
  }, [isDark, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        isDark,
        setTheme,
        toggleDarkMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
