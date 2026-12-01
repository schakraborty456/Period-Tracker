import React, { createContext, useState, useEffect, useCallback } from 'react';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  translate,
} from '../i18n';

const DEFAULT_CONTEXT_VALUE = {
  language: DEFAULT_LANGUAGE,
  isBangla: false,
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key, vars) => translate(DEFAULT_LANGUAGE, key, vars),
};

export const LanguageContext = createContext(DEFAULT_CONTEXT_VALUE);

/**
 * Safely reads saved UI language from localStorage.
 *
 * @returns {'en' | 'bn'}
 */
export function loadSavedLanguage() {
  try {
    if (
      typeof window === 'undefined' ||
      !window.localStorage ||
      typeof window.localStorage.getItem !== 'function'
    ) {
      return DEFAULT_LANGUAGE;
    }
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return SUPPORTED_LANGUAGES.includes(raw) ? raw : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => loadSavedLanguage());

  useEffect(() => {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((nextLang) => {
    const normalized = SUPPORTED_LANGUAGES.includes(nextLang)
      ? nextLang
      : DEFAULT_LANGUAGE;
    setLanguageState(normalized);
    try {
      if (
        typeof window !== 'undefined' &&
        window.localStorage &&
        typeof window.localStorage.setItem === 'function'
      ) {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
      }
    } catch {
      // Ignore storage failures in private browsing
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'bn' ? 'en' : 'bn');
  }, [language, setLanguage]);

  const t = useCallback(
    (key, vars) => translate(language, key, vars),
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        isBangla: language === 'bn',
        setLanguage,
        toggleLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
