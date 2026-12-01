import { describe, it, expect } from 'vitest';
import en from './en.json';
import bn from './bn.json';
import { translate, SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from './index.js';

function flattenKeys(obj, prefix = '') {
  const keys = [];
  Object.entries(obj).forEach(([k, v]) => {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  });
  return keys;
}

describe('i18n Translations & Key Parity (Task 6.1)', () => {
  it('supports English and Bangla with English as default', () => {
    expect(DEFAULT_LANGUAGE).toBe('en');
    expect(SUPPORTED_LANGUAGES).toEqual(['en', 'bn']);
  });

  it('has 100% key parity and non-empty strings between en.json and bn.json', () => {
    const enKeys = flattenKeys(en);
    const bnKeys = flattenKeys(bn);

    expect(enKeys.length).toBeGreaterThan(40);
    expect(bnKeys).toEqual(enKeys);

    enKeys.forEach((key) => {
      expect(translate('en', key).trim().length).toBeGreaterThan(0);
      expect(translate('bn', key).trim().length).toBeGreaterThan(0);
    });
  });

  it('interpolates template variables accurately in both languages', () => {
    expect(translate('en', 'dashboard.heroCountdown', { days: 5 })).toBe(
      'Next period expected in 5 days'
    );
    expect(translate('bn', 'dashboard.heroCountdown', { days: 5 })).toBe(
      'পরবর্তী পিরিয়ড সম্ভাব্য ৫ দিন পর'.replace('৫', '5')
    );
  });

  it('falls back to English for unsupported locales and returns key if missing', () => {
    expect(translate('fr', 'common.appName')).toBe('Period Tracker');
    expect(translate('bn', 'nonexistent.missingKey')).toBe('nonexistent.missingKey');
  });

  it('contains zero banned medical or prescription words in translations', () => {
    const forbidden = ['ibuprofen', 'metformin', 'prescribe', 'prescription', 'antibiotic'];
    const combined = (JSON.stringify(en) + JSON.stringify(bn)).toLowerCase();
    forbidden.forEach((word) => {
      expect(combined).not.toContain(word);
    });
  });
});
