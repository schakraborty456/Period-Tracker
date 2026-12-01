import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { LanguageProvider } from './LanguageContext';
import { useLanguage } from '../hooks/useLanguage';
import { LANGUAGE_STORAGE_KEY } from '../i18n';

function createMemoryStorage() {
  let store = {};
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, val) => {
      store[key] = String(val);
    },
    clear: () => {
      store = {};
    },
  };
}

function LanguageConsumer() {
  const { language, isBangla, setLanguage, toggleLanguage, t } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="is-bn">{String(isBangla)}</span>
      <span data-testid="app-name">{t('common.appName')}</span>
      <button type="button" onClick={() => setLanguage('bn')}>
        Set BN
      </button>
      <button type="button" onClick={toggleLanguage}>
        Toggle
      </button>
    </div>
  );
}

describe('LanguageContext (Task 6.1)', () => {
  beforeEach(() => {
    document.documentElement.lang = 'en';
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('defaults to English and translates strings cleanly', () => {
    render(
      <LanguageProvider>
        <LanguageConsumer />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang').textContent).toBe('en');
    expect(screen.getByTestId('is-bn').textContent).toBe('false');
    expect(screen.getByTestId('app-name').textContent).toBe('Period Tracker');
    expect(document.documentElement.lang).toBe('en');
  });

  it('switches to Bangla, updates html[lang], and persists to localStorage', () => {
    render(
      <LanguageProvider>
        <LanguageConsumer />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Set BN/i }));

    expect(screen.getByTestId('lang').textContent).toBe('bn');
    expect(screen.getByTestId('is-bn').textContent).toBe('true');
    expect(screen.getByTestId('app-name').textContent).toBe('পিরিয়ড ট্র্যাকার');
    expect(document.documentElement.lang).toBe('bn');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('bn');
  });

  it('hydrates saved Bangla preference from localStorage on initial render', () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bn');

    render(
      <LanguageProvider>
        <LanguageConsumer />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang').textContent).toBe('bn');
    expect(screen.getByTestId('app-name').textContent).toBe('পিরিয়ড ট্র্যাকার');
  });

  it('returns safe English fallback when useLanguage is called outside LanguageProvider', () => {
    render(<LanguageConsumer />);
    expect(screen.getByTestId('lang').textContent).toBe('en');
    expect(screen.getByTestId('app-name').textContent).toBe('Period Tracker');
  });
});
