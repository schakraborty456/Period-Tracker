import { formatLocalDate, subLocalDays } from './dateHelpers.js';
import { WATER_GOAL_GLASSES } from '../data/symptoms.js';

/**
 * hydrationHelpers.js - Pure hydration calculations & phase tips (Task 6.7).
 *
 * Keeps water tracking deterministic, local-date aware, and free of medical claims.
 */

export const GLASS_SIZE_ML = 250;
export const DEFAULT_WATER_GOAL_GLASSES = WATER_GOAL_GLASSES;
export const MIN_WATER_GOAL_GLASSES = 6;
export const MAX_WATER_GOAL_GLASSES = 12;
export const MAX_DAILY_WATER_GLASSES = 16;
export const WATER_GOAL_PRESETS = [6, 8, 10, 12];
export const WATER_GOAL_STORAGE_KEY = 'period_tracker_water_goal';

export const HYDRATION_REVIEW_STATUS = 'Needs expert review';

export const HYDRATION_TIPS_BY_PHASE = {
  menstrual: {
    phase: 'menstrual',
    title: 'Warm Hydration During Bleeding',
    tip: 'Sipping warm water, plain water, or soothing dal/vegetable broths may help ease cramp discomfort and replace fluids steadily.',
    reviewStatus: HYDRATION_REVIEW_STATUS,
  },
  follicular: {
    phase: 'follicular',
    title: 'Fresh & Consistent Hydration',
    tip: 'Keep a water bottle nearby as your daily energy and activity levels gradually rise. Try adding lemon or cucumber slices for taste.',
    reviewStatus: HYDRATION_REVIEW_STATUS,
  },
  ovulation: {
    phase: 'ovulation',
    title: 'Hydrate Around Peak Energy',
    tip: 'Drink small sips regularly throughout the day—especially after brisk walks or moderate workouts—or enjoy natural coconut water or nimbu pani.',
    reviewStatus: HYDRATION_REVIEW_STATUS,
  },
  luteal: {
    phase: 'luteal',
    title: 'Ease Bloating With Steady Water',
    tip: 'Consistent plain water intake during the luteal phase supports fluid balance and may help ease pre-period bloating and tiredness.',
    reviewStatus: HYDRATION_REVIEW_STATUS,
  },
};

/**
 * Clamps daily water glasses between 0 and MAX_DAILY_WATER_GLASSES.
 *
 * @param {number|string} value
 * @returns {number}
 */
export function clampWaterGlasses(value) {
  const num = Number(value);
  if (Number.isNaN(num) || num < 0) return 0;
  return Math.min(MAX_DAILY_WATER_GLASSES, Math.round(num));
}

/**
 * Clamps daily water goal between MIN_WATER_GOAL_GLASSES and MAX_WATER_GOAL_GLASSES.
 *
 * @param {number|string} goal
 * @returns {number}
 */
export function clampWaterGoal(goal) {
  const num = Number(goal);
  if (Number.isNaN(num) || num <= 0) return DEFAULT_WATER_GOAL_GLASSES;
  return Math.min(MAX_WATER_GOAL_GLASSES, Math.max(MIN_WATER_GOAL_GLASSES, Math.round(num)));
}

/**
 * Reads user's preferred daily water goal from localStorage safely.
 *
 * @returns {number}
 */
export function loadSavedWaterGoal() {
  try {
    if (
      typeof window === 'undefined' ||
      !window.localStorage ||
      typeof window.localStorage.getItem !== 'function'
    ) {
      return DEFAULT_WATER_GOAL_GLASSES;
    }
    const raw = window.localStorage.getItem(WATER_GOAL_STORAGE_KEY);
    if (!raw) return DEFAULT_WATER_GOAL_GLASSES;
    return clampWaterGoal(raw);
  } catch {
    return DEFAULT_WATER_GOAL_GLASSES;
  }
}

/**
 * Saves user's preferred daily water goal to localStorage safely.
 *
 * @param {number} goal
 * @returns {number} Clamped goal saved
 */
export function saveWaterGoal(goal) {
  const clamped = clampWaterGoal(goal);
  try {
    if (
      typeof window !== 'undefined' &&
      window.localStorage &&
      typeof window.localStorage.setItem === 'function'
    ) {
      window.localStorage.setItem(WATER_GOAL_STORAGE_KEY, String(clamped));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return clamped;
}

/**
 * Formats glasses into readable volume string (ml / L).
 *
 * @param {number} glasses
 * @returns {string}
 */
export function formatWaterVolume(glasses) {
  const count = clampWaterGlasses(glasses);
  const ml = count * GLASS_SIZE_ML;
  if (ml >= 1000) {
    const liters = (ml / 1000).toFixed(ml % 1000 === 0 ? 1 : 2);
    return `${liters} L (${ml} ml)`;
  }
  return `${ml} ml`;
}

/**
 * Calculates daily hydration progress and encouraging status messaging.
 *
 * @param {number} glasses
 * @param {number} [goalGlasses=DEFAULT_WATER_GOAL_GLASSES]
 * @returns {object}
 */
export function calculateHydrationProgress(
  glasses = 0,
  goalGlasses = DEFAULT_WATER_GOAL_GLASSES
) {
  const safeGlasses = clampWaterGlasses(glasses);
  const safeGoal = clampWaterGoal(goalGlasses);

  const mlConsumed = safeGlasses * GLASS_SIZE_ML;
  const goalMl = safeGoal * GLASS_SIZE_ML;
  const litersConsumed = Number((mlConsumed / 1000).toFixed(2));
  const litersGoal = Number((goalMl / 1000).toFixed(2));

  const rawPercentage = Math.round((safeGlasses / safeGoal) * 100);
  const percentage = Math.min(100, Math.max(0, rawPercentage));
  const isGoalReached = safeGlasses >= safeGoal;
  const remainingGlasses = Math.max(0, safeGoal - safeGlasses);

  let statusLabel = 'Stay hydrated throughout your day';
  if (safeGlasses === 0) {
    statusLabel = 'Start with your first glass of water';
  } else if (isGoalReached) {
    statusLabel = 'Daily hydration goal reached!';
  } else if (percentage >= 75) {
    statusLabel = `Almost there — ${remainingGlasses} more glass${
      remainingGlasses > 1 ? 'es' : ''
    } to go`;
  } else if (percentage >= 50) {
    statusLabel = 'Halfway to your daily goal — keep sipping!';
  } else {
    statusLabel = `${remainingGlasses} glass${remainingGlasses > 1 ? 'es' : ''} left to reach today’s goal`;
  }

  return {
    glasses: safeGlasses,
    goalGlasses: safeGoal,
    mlConsumed,
    goalMl,
    litersConsumed,
    litersGoal,
    percentage,
    isGoalReached,
    remainingGlasses,
    statusLabel,
  };
}

/**
 * Computes 7-day hydration summary from daily logs using local dates.
 *
 * @param {Array<object>} dailyLogs
 * @param {number} [goalGlasses=DEFAULT_WATER_GOAL_GLASSES]
 * @param {Date|string} [referenceDate=new Date()]
 * @returns {{ daysLogged: number, totalGlasses: number, avgGlassesPerDay: number, goalMetDays: number, streakDays: number }}
 */
export function calculateWeeklyHydrationStats(
  dailyLogs = [],
  goalGlasses = DEFAULT_WATER_GOAL_GLASSES,
  referenceDate = new Date()
) {
  const safeGoal = clampWaterGoal(goalGlasses);
  const logsByDate = new Map();

  if (Array.isArray(dailyLogs)) {
    dailyLogs.forEach((log) => {
      if (log && log.date && typeof log.waterGlasses === 'number') {
        logsByDate.set(log.date, clampWaterGlasses(log.waterGlasses));
      }
    });
  }

  let daysLogged = 0;
  let totalGlasses = 0;
  let goalMetDays = 0;
  let streakDays = 0;
  let streakBroken = false;

  for (let offset = 0; offset < 7; offset += 1) {
    const dayStr = formatLocalDate(subLocalDays(referenceDate, offset));
    if (logsByDate.has(dayStr)) {
      const glasses = logsByDate.get(dayStr);
      daysLogged += 1;
      totalGlasses += glasses;
      if (glasses >= safeGoal) {
        goalMetDays += 1;
        if (!streakBroken) {
          streakDays += 1;
        }
      } else {
        // Allow today (offset 0) to still be in progress without breaking yesterday's streak
        if (offset > 0) {
          streakBroken = true;
        }
      }
    } else if (offset > 0) {
      streakBroken = true;
    }
  }

  const avgGlassesPerDay =
    daysLogged > 0 ? Number((totalGlasses / daysLogged).toFixed(1)) : 0;

  return {
    daysLogged,
    totalGlasses,
    avgGlassesPerDay,
    goalMetDays,
    streakDays,
  };
}

/**
 * Returns phase-specific hydration tip with fallback.
 *
 * @param {string} phase
 * @returns {object}
 */
export function getHydrationTip(phase) {
  return HYDRATION_TIPS_BY_PHASE[phase] || HYDRATION_TIPS_BY_PHASE.menstrual;
}
