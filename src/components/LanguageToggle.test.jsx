import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { LanguageProvider } from '../context/LanguageContext';
import LanguageToggle from './LanguageToggle';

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

describe('LanguageToggle (Task 6.1)', () => {
  beforeEach(() => {
    document.documentElement.lang = 'en';
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('renders accessible 44px button and toggles between EN and Bangla', () => {
    render(
      <LanguageProvider>
        <LanguageToggle />
      </LanguageProvider>
    );

    const btn = screen.getByRole('button', { name: /Switch language to Bangla/i });
    expect(btn.textContent).toBe('বাং');
    expect(btn.className).toContain('min-h-[44px]');
    expect(btn.className).toContain('min-w-[44px]');

    fireEvent.click(btn);

    const enBtn = screen.getByRole('button', { name: /Switch language to English/i });
    expect(enBtn.textContent).toBe('EN');
    expect(document.documentElement.lang).toBe('bn');
  });
});
