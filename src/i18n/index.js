import en from './en.json';
import bn from './bn.json';

export const DEFAULT_LANGUAGE = 'en';
export const SUPPORTED_LANGUAGES = ['en', 'bn'];
export const LANGUAGE_STORAGE_KEY = 'period_tracker_language';

export const TRANSLATIONS = {
  en,
  bn,
};

/**
 * Resolves a dot-delimited translation key from a locale object.
 *
 * @param {object} dict
 * @param {string} key
 * @returns {string|undefined}
 */
function lookupKey(dict, key) {
  if (!dict || !key) return undefined;
  const parts = String(key).split('.');
  let current = dict;
  for (let i = 0; i < parts.length; i += 1) {
    if (current && typeof current === 'object' && parts[i] in current) {
      current = current[parts[i]];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

/**
 * Replaces {{var}} placeholders cleanly.
 *
 * @param {string} template
 * @param {object} [vars]
 * @returns {string}
 */
function interpolate(template, vars = {}) {
  if (!vars || typeof vars !== 'object') return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) =>
    vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : ''
  );
}

/**
 * Translates a dotted key for the requested language with English fallback.
 *
 * @param {'en'|'bn'} lang
 * @param {string} key
 * @param {object} [vars]
 * @returns {string}
 */
export function translate(lang, key, vars = {}) {
  const safeLang = SUPPORTED_LANGUAGES.includes(lang) ? lang : DEFAULT_LANGUAGE;
  const raw =
    lookupKey(TRANSLATIONS[safeLang], key) ??
    lookupKey(TRANSLATIONS[DEFAULT_LANGUAGE], key) ??
    key;
  return interpolate(raw, vars);
}
