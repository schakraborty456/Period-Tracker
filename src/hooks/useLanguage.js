import { useContext } from 'react';
import { LanguageContext } from '../context/LanguageContext';

/**
 * Custom hook to access current UI language ('en' | 'bn'), translation helper `t`,
 * and language switcher actions. Safe outside LanguageProvider (defaults to 'en').
 */
export function useLanguage() {
  return useContext(LanguageContext);
}
