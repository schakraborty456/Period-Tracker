import React from 'react';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Accessible 44px quick language toggle button (EN <-> বাং) (Task 6.1).
 */
export default function LanguageToggle({ className = '' }) {
  const { language, toggleLanguage } = useLanguage();
  const isBangla = language === 'bn';

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={isBangla ? 'Switch language to English' : 'Switch language to Bangla'}
      aria-pressed={isBangla}
      title={isBangla ? 'Switch to English' : 'বাংলায় দেখুন'}
      className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-pink-100 bg-surface text-textMain hover:bg-pink-50 transition-colors flex items-center justify-center text-xs font-bold shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary ${className}`}
    >
      {isBangla ? 'EN' : 'বাং'}
    </button>
  );
}
