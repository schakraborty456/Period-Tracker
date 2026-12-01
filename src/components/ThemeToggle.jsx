import React from 'react';
import { useTheme } from '../hooks/useTheme';

/**
 * Accessible 44px quick theme toggle button (Task 6.9).
 */
export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleDarkMode } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-pink-100 bg-surface text-textMain hover:bg-pink-50 transition-colors flex items-center justify-center text-lg shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary ${className}`}
    >
      <span aria-hidden="true">{isDark ? '☀️' : '🌙'}</span>
    </button>
  );
}
