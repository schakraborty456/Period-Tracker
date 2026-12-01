// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_WATER_GOAL_GLASSES,
  MAX_DAILY_WATER_GLASSES,
  WATER_GOAL_STORAGE_KEY,
  HYDRATION_TIPS_BY_PHASE,
  clampWaterGlasses,
  clampWaterGoal,
  loadSavedWaterGoal,
  saveWaterGoal,
  formatWaterVolume,
  calculateHydrationProgress,
  calculateWeeklyHydrationStats,
  getHydrationTip,
} from './hydrationHelpers.js';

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

describe('hydrationHelpers (Task 6.7)', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
  });

  it('clamps water glasses between 0 and MAX_DAILY_WATER_GLASSES', () => {
    expect(clampWaterGlasses(-3)).toBe(0);
    expect(clampWaterGlasses(5)).toBe(5);
    expect(clampWaterGlasses(25)).toBe(MAX_DAILY_WATER_GLASSES);
    expect(clampWaterGlasses('invalid')).toBe(0);
  });

  it('clamps water goal between 6 and 12 glasses', () => {
    expect(clampWaterGoal(2)).toBe(6);
    expect(clampWaterGoal(8)).toBe(8);
    expect(clampWaterGoal(15)).toBe(12);
    expect(clampWaterGoal(null)).toBe(DEFAULT_WATER_GOAL_GLASSES);
  });

  it('loads and saves water goal in localStorage safely', () => {
    expect(loadSavedWaterGoal()).toBe(DEFAULT_WATER_GOAL_GLASSES);
    const saved = saveWaterGoal(10);
    expect(saved).toBe(10);
    expect(window.localStorage.getItem(WATER_GOAL_STORAGE_KEY)).toBe('10');
    expect(loadSavedWaterGoal()).toBe(10);
  });

  it('formats glasses into ml and Litres accurately', () => {
    expect(formatWaterVolume(0)).toBe('0 ml');
    expect(formatWaterVolume(3)).toBe('750 ml');
    expect(formatWaterVolume(4)).toBe('1.0 L (1000 ml)');
    expect(formatWaterVolume(6)).toBe('1.50 L (1500 ml)');
    expect(formatWaterVolume(8)).toBe('2.0 L (2000 ml)');
  });

  it('calculates daily hydration progress and goal milestone states', () => {
    const empty = calculateHydrationProgress(0, 8);
    expect(empty.percentage).toBe(0);
    expect(empty.isGoalReached).toBe(false);
    expect(empty.remainingGlasses).toBe(8);

    const mid = calculateHydrationProgress(4, 8);
    expect(mid.percentage).toBe(50);
    expect(mid.mlConsumed).toBe(1000);
    expect(mid.litersGoal).toBe(2);
    expect(mid.statusLabel).toMatch(/halfway/i);

    const done = calculateHydrationProgress(10, 8);
    expect(done.percentage).toBe(100);
    expect(done.isGoalReached).toBe(true);
    expect(done.remainingGlasses).toBe(0);
    expect(done.statusLabel).toMatch(/goal reached/i);
  });

  it('computes 7-day hydration stats and goal streak from local dates', () => {
    const logs = [
      { date: '2026-12-01', waterGlasses: 6 }, // today in progress
      { date: '2026-11-30', waterGlasses: 8 }, // met
      { date: '2026-11-29', waterGlasses: 9 }, // met
      { date: '2026-11-28', waterGlasses: 5 }, // missed (breaks streak)
      { date: '2026-11-27', waterGlasses: 8 }, // met
      { date: '2026-11-20', waterGlasses: 8 }, // outside 7-day window
    ];

    const stats = calculateWeeklyHydrationStats(logs, 8, '2026-12-01');
    expect(stats.daysLogged).toBe(5);
    expect(stats.totalGlasses).toBe(36);
    expect(stats.avgGlassesPerDay).toBe(7.2);
    expect(stats.goalMetDays).toBe(3);
    expect(stats.streakDays).toBe(2);
  });

  it('returns empty weekly stats cleanly when logs are empty', () => {
    expect(calculateWeeklyHydrationStats([], 8, '2026-12-01')).toEqual({
      daysLogged: 0,
      totalGlasses: 0,
      avgGlassesPerDay: 0,
      goalMetDays: 0,
      streakDays: 0,
    });
  });

  it('provides phase hydration tips for all 4 phases with zero banned medical words', () => {
    ['menstrual', 'follicular', 'ovulation', 'luteal'].forEach((phase) => {
      const tip = getHydrationTip(phase);
      expect(tip.phase).toBe(phase);
      expect(tip.reviewStatus).toBe('Needs expert review');
      expect(tip.tip).toBeTruthy();
    });

    const forbidden = ['cure', 'curative', 'prescription', 'medication', 'dosage', 'antibiotic'];
    const allText = JSON.stringify(HYDRATION_TIPS_BY_PHASE).toLowerCase();
    forbidden.forEach((word) => {
      expect(allText).not.toContain(word);
    });
  });
});
