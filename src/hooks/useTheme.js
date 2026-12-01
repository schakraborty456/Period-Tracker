import { useContext } from 'react';
import { ThemeContext } from '../context/ThemeContext';

/**
 * Custom hook to access current theme state and controls.
 * Safe to use even outside ThemeProvider (returns light default).
 */
export function useTheme() {
  return useContext(ThemeContext);
}
