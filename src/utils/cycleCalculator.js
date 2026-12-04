import {
  parseLocalDate,
  formatLocalDate,
  getDaysDifference,
  addLocalDays,
  subLocalDays,
} from './dateHelpers.js';

export const MIN_TYPICAL_CYCLE_DAYS = 21;
export const MAX_TYPICAL_CYCLE_DAYS = 38;

/**
 * Calculates the predicted start date of the next period.
 * Formula: nextPeriodDate = lastPeriodStart + cycleLength days.
 *
 * @param {string|Date} lastPeriodStartDate - Start date of the last period (YYYY-MM-DD or Date)
 * @param {number} [cycleLength=28] - Total cycle length in days
 * @returns {string} Predicted next period date (YYYY-MM-DD)
 */
export function calculateNextPeriod(lastPeriodStartDate, cycleLength = 28) {
  const cleanCycle = Number(cycleLength) || 28;
  const nextDate = addLocalDays(lastPeriodStartDate, cleanCycle);
  return formatLocalDate(nextDate);
}

/**
 * Calculates the estimated ovulation date.
 * Formula: ovulationDate = nextPeriodDate - 14 days (luteal phase is standard 14 days).
 *
 * @param {string|Date} nextPeriodDate - Next expected period start date
 * @returns {string} Estimated ovulation date (YYYY-MM-DD)
 */
export function calculateOvulationDate(nextPeriodDate) {
  const ovDate = subLocalDays(nextPeriodDate, 14);
  return formatLocalDate(ovDate);
}

/**
 * Calculates the fertile window.
 * Formula: from (ovulationDate - 5 days) to (ovulationDate + 1 day).
 *
 * @param {string|Date} ovulationDate - Estimated ovulation date
 * @returns {{ startDate: string, endDate: string }} Fertile window range
 */
export function calculateFertileWindow(ovulationDate) {
  const startDate = subLocalDays(ovulationDate, 5);
  const endDate = addLocalDays(ovulationDate, 1);

  return {
    startDate: formatLocalDate(startDate),
    endDate: formatLocalDate(endDate),
  };
}

/**
 * Calculates the current day of the cycle.
 * Day 1 is the first day of the period.
 * Formula: cycleDay = days since last period start + 1.
 *
 * @param {string|Date} lastPeriodStartDate
 * @param {string|Date} [targetDate=new Date()]
 * @returns {number} Cycle day (1-indexed)
 */
export function getCycleDay(lastPeriodStartDate, targetDate = new Date()) {
  const daysDiff = getDaysDifference(targetDate, lastPeriodStartDate);
  return daysDiff + 1;
}

/**
 * Determines the cycle phase for a given day.
 *
 * Rules:
 * - Menstrual: Day 1 through periodLength
 * - Follicular: Day (periodLength + 1) through (ovulationDay - 2)
 * - Ovulation: (ovulationDay - 1) through (ovulationDay + 1)
 * - Luteal: (ovulationDay + 2) through cycleLength (and remaining days if late)
 *
 * @param {string|Date} lastPeriodStartDate
 * @param {number} [cycleLength=28]
 * @param {number} [periodLength=5]
 * @param {string|Date} [targetDate=new Date()]
 * @returns {'menstrual'|'follicular'|'ovulation'|'luteal'}
 */
export function getCurrentPhase(
  lastPeriodStartDate,
  cycleLength = 28,
  periodLength = 5,
  targetDate = new Date()
) {
  const cycle = Number(cycleLength) || 28;
  const period = Number(periodLength) || 5;

  const cycleDay = getCycleDay(lastPeriodStartDate, targetDate);

  // 1. Menstrual phase: Day 1 through periodLength
  if (cycleDay >= 1 && cycleDay <= period) {
    return 'menstrual';
  }

  // Calculate ovulation day in this cycle:
  // nextPeriod starts on cycleDay (cycle + 1)
  // ovulation is (cycle + 1) - 14 days
  const ovulationDay = cycle + 1 - 14;

  // 2. Ovulation window: [ovulationDay - 1, ovulationDay + 1]
  const ovStart = Math.max(period + 1, ovulationDay - 1);
  const ovEnd = ovulationDay + 1;

  if (cycleDay >= ovStart && cycleDay <= ovEnd) {
    return 'ovulation';
  }

  // 3. Follicular phase: between end of period and start of ovulation window
  if (cycleDay > period && cycleDay < ovStart) {
    return 'follicular';
  }

  // 4. Luteal phase: after ovulation window (including late period days)
  return 'luteal';
}

/**
 * Detects whether a set of cycle lengths is considered irregular.
 *
 * Per Architecture.md:
 * - Cycle length shorter than 21 days or longer than 38 days.
 * - Cycle lengths vary by more than 7 days between the longest and shortest.
 *
 * @param {number|number[]} cycleInput - A single cycle length or an array of cycle lengths
 * @returns {{ isIrregular: boolean, reason: string|null, variation: number, message: string|null }}
 */
export function detectIrregularCycle(cycleInput) {
  if (cycleInput === undefined || cycleInput === null) {
    return {
      isIrregular: false,
      reason: null,
      variation: 0,
      message: null,
      minLength: null,
      maxLength: null,
      cyclesCount: 0,
    };
  }

  const rawArray = Array.isArray(cycleInput) ? cycleInput : [cycleInput];
  const validLengths = rawArray.map(Number).filter((n) => !isNaN(n) && n > 0);

  if (validLengths.length === 0) {
    return {
      isIrregular: false,
      reason: null,
      variation: 0,
      message: null,
      minLength: null,
      maxLength: null,
      cyclesCount: 0,
    };
  }

  const minLen = Math.min(...validLengths);
  const maxLen = Math.max(...validLengths);
  const spread = validLengths.length >= 2 ? maxLen - minLen : 0;

  // 1. Check boundary rule (< 21 or > 38 days)
  const tooShort = validLengths.some((l) => l < MIN_TYPICAL_CYCLE_DAYS);
  const tooLong = validLengths.some((l) => l > MAX_TYPICAL_CYCLE_DAYS);

  if (tooShort || tooLong) {
    return {
      isIrregular: true,
      reason: tooShort ? 'too_short' : 'too_long',
      variation: spread,
      message: tooShort
        ? 'A cycle shorter than 21 days is considered irregular.'
        : 'A cycle longer than 38 days is considered irregular.',
      minLength: minLen,
      maxLength: maxLen,
      cyclesCount: validLengths.length,
    };
  }

  // 2. Check variation rule (variation > 7 days)
  if (validLengths.length >= 2 && spread > 7) {
    return {
      isIrregular: true,
      reason: 'high_variation',
      variation: spread,
      message: `Cycle lengths vary by ${spread} days (a variation over 7 days is considered irregular).`,
      minLength: minLen,
      maxLength: maxLen,
      cyclesCount: validLengths.length,
    };
  }

  return {
    isIrregular: false,
    reason: null,
    variation: 0,
    message: null,
    minLength: minLen,
    maxLength: maxLen,
    cyclesCount: validLengths.length,
  };
}

/**
 * Calculates an estimated date window around a predicted period date
 * when cycle lengths are irregular (Task 6.8).
 *
 * @param {string|Date} predictedDate - 'YYYY-MM-DD'
 * @param {number} [variation=0] - Recorded min-max variation in days
 * @returns {{ earliestDate: string, latestDate: string, marginDays: number } | null}
 */
export function getIrregularPredictionRange(predictedDate, variation = 0) {
  if (!predictedDate) return null;
  const numericVariation = Number(variation) || 0;
  const marginDays = Math.min(7, Math.max(3, Math.ceil((numericVariation || 6) / 2)));

  return {
    earliestDate: formatLocalDate(subLocalDays(predictedDate, marginDays)),
    latestDate: formatLocalDate(addLocalDays(predictedDate, marginDays)),
    marginDays,
  };
}

/**
 * Extracts consecutive cycle lengths (in days) from an array of recorded periods.
 *
 * @param {Array<{ startDate: string }>} periods - Array of periods with startDate
 * @returns {number[]} Array of completed cycle lengths in chronological order
 */
export function getCycleLengthsFromPeriods(periods) {
  if (!periods || periods.length < 2) return [];

  // Sort chronologically ascending (oldest first)
  const sorted = [...periods].sort((a, b) =>
    getDaysDifference(a.startDate, b.startDate)
  );

  const lengths = [];
  for (let i = 1; i < sorted.length; i++) {
    const len = getDaysDifference(sorted[i].startDate, sorted[i - 1].startDate);
    if (len > 0) {
      lengths.push(len);
    }
  }

  return lengths;
}

/**
 * Calculates the effective cycle length to use for predictions:
 * - If 3 or more completed cycle lengths exist, uses the average of the last 3.
 * - Otherwise falls back to provided default (or 28 days).
 *
 * @param {number[]} cycleLengths - Completed cycle lengths
 * @param {number} [fallbackCycleLength=28]
 * @returns {{ effectiveCycleLength: number, isAveraged: boolean, cyclesCount: number }}
 */
export function getEffectiveCycleLength(cycleLengths, fallbackCycleLength = 28) {
  const fallback = Number(fallbackCycleLength) || 28;

  if (!cycleLengths || cycleLengths.length === 0) {
    return {
      effectiveCycleLength: fallback,
      isAveraged: false,
      cyclesCount: 0,
    };
  }

  const valid = cycleLengths.map(Number).filter((n) => !isNaN(n) && n > 0);

  if (valid.length >= 3) {
    const last3 = valid.slice(-3);
    const sum = last3.reduce((acc, curr) => acc + curr, 0);
    const avg = Math.round(sum / 3);
    return {
      effectiveCycleLength: avg,
      isAveraged: true,
      cyclesCount: last3.length,
    };
  }

  if (valid.length > 0) {
    const sum = valid.reduce((acc, curr) => acc + curr, 0);
    const avg = Math.round(sum / valid.length);
    return {
      effectiveCycleLength: avg,
      isAveraged: false,
      cyclesCount: valid.length,
    };
  }

  return {
    effectiveCycleLength: fallback,
    isAveraged: false,
    cyclesCount: 0,
  };
}

/**
 * Evaluates whether a logged bleeding event represents the start of a new menstrual cycle (Task 4.3).
 *
 * @param {string|Date} logDate - Date of the daily log
 * @param {'none'|'spotting'|'light'|'medium'|'heavy'} flow - Bleeding level
 * @param {string|Date|null} lastPeriodStartDate - Start date of the latest recorded period
 * @param {number} [avgPeriodLength=5] - Recorded typical bleeding duration
 * @returns {{ shouldSuggest: boolean, daysSinceLastPeriod: number, reason: string }}
 */
export function shouldSuggestNewPeriod(logDate, flow, lastPeriodStartDate, avgPeriodLength = 5) {
  const isBleeding = flow === 'light' || flow === 'medium' || flow === 'heavy';
  if (!isBleeding) {
    return { shouldSuggest: false, daysSinceLastPeriod: 0, reason: 'No active flow' };
  }

  if (!lastPeriodStartDate) {
    return { shouldSuggest: true, daysSinceLastPeriod: 0, reason: 'First recorded period' };
  }

  const daysDiff = getDaysDifference(logDate, lastPeriodStartDate);

  // Exact same day as already recorded period
  if (daysDiff === 0) {
    return { shouldSuggest: false, daysSinceLastPeriod: 0, reason: 'Matches current period start' };
  }

  // Past dates before current period
  if (daysDiff < 0) {
    return { shouldSuggest: false, daysSinceLastPeriod: daysDiff, reason: 'Precedes current period' };
  }

  // Ongoing bleeding days within typical period duration (e.g., Day 2, 3, 4, 5)
  const periodDuration = Math.max(3, Number(avgPeriodLength) || 5);
  if (daysDiff < Math.max(14, periodDuration + 3)) {
    return {
      shouldSuggest: false,
      daysSinceLastPeriod: daysDiff,
      reason: 'Part of ongoing period or early cycle',
    };
  }

  // Bleeding occurring >= 14 days after previous period indicates a new cycle start
  return {
    shouldSuggest: true,
    daysSinceLastPeriod: daysDiff,
    reason: 'New cycle start detected',
  };
}

/**
 * Returns user-facing phase information and styling tokens.
 *
 * @param {'menstrual'|'follicular'|'ovulation'|'luteal'} phase
 * @returns {{ name: string, color: string, badgeBg: string, icon: string, description: string }}
 */
export function getPhaseDetails(phase) {
  const phases = {
    menstrual: {
      name: 'Menstrual Phase',
      color: '#E85D75',
      textColor: '#9F1239',
      badgeBg: '#FDE7F0',
      icon: '🩸',
      description: 'Your body is resetting. Prioritize rest, hydration, and iron-rich foods.',
    },
    follicular: {
      name: 'Follicular Phase',
      color: '#6CC299',
      textColor: '#065F46',
      badgeBg: '#E8F7F0',
      icon: '🌱',
      description: 'Estrogen and energy levels rise. Great time for fresh produce, light exercise, and new projects.',
    },
    ovulation: {
      name: 'Ovulation Phase',
      color: '#F7C948',
      textColor: '#854D0E',
      badgeBg: '#FEF8E7',
      icon: '✨',
      description: 'Peak energy and confidence. Support your body with antioxidant-rich foods and plenty of water.',
    },
    luteal: {
      name: 'Luteal Phase',
      color: '#9B8AE0',
      textColor: '#581C87',
      badgeBg: '#F2F0FB',
      icon: '🌙',
      description: 'Progesterone peaks. Focus on grounding foods, magnesium, and restorative self-care.',
    },
  };

  return phases[phase] || phases.menstrual;
}

/**
 * Calculates a complete cycle summary for dashboard and logging.
 * Supports cycle history to automatically apply 3-cycle average and irregular cycle detection.
 *
 * @param {string|Date} lastPeriodStartDate
 * @param {number|number[]|object} cycleInput - Single cycle length, array of lengths, or options object
 * @param {number} [periodLength=5]
 * @param {string|Date} [targetDate=new Date()]
 * @returns {object} Full cycle calculation state
 */
export function calculateCycleSummary(
  lastPeriodStartDate,
  cycleInput = 28,
  periodLength = 5,
  targetDate = new Date()
) {
  let fallbackCycle = 28;
  let cycleHistory = [];

  if (Array.isArray(cycleInput)) {
    cycleHistory = cycleInput;
    fallbackCycle = cycleInput[cycleInput.length - 1] || 28;
  } else if (typeof cycleInput === 'object' && cycleInput !== null) {
    fallbackCycle = Number(cycleInput.cycleLength) || 28;
    cycleHistory = cycleInput.cycleHistory || [];
  } else {
    fallbackCycle = Number(cycleInput) || 28;
    cycleHistory = [fallbackCycle];
  }

  const { effectiveCycleLength, isAveraged, cyclesCount } = getEffectiveCycleLength(
    cycleHistory,
    fallbackCycle
  );

  const cycle = effectiveCycleLength;
  const period = Number(periodLength) || 5;

  const cycleDay = getCycleDay(lastPeriodStartDate, targetDate);
  const nextPeriodDate = calculateNextPeriod(lastPeriodStartDate, cycle);
  const ovulationDate = calculateOvulationDate(nextPeriodDate);
  const fertileWindow = calculateFertileWindow(ovulationDate);
  const currentPhase = getCurrentPhase(lastPeriodStartDate, cycle, period, targetDate);
  const phaseDetails = getPhaseDetails(currentPhase);

  const daysUntilNextPeriod = getDaysDifference(nextPeriodDate, targetDate);
  const isLate = daysUntilNextPeriod < 0;
  const daysLate = isLate ? Math.abs(daysUntilNextPeriod) : 0;

  const targetDateStr = formatLocalDate(targetDate);
  const isFertile = targetDateStr >= fertileWindow.startDate && targetDateStr <= fertileWindow.endDate;

  const ovulationDay = cycle + 1 - 14;

  // Irregular cycle analysis
  const irregularStatus = detectIrregularCycle(
    cycleHistory.length > 0 ? cycleHistory : [cycle]
  );

  const predictedPeriodRange = irregularStatus.isIrregular
    ? getIrregularPredictionRange(nextPeriodDate, irregularStatus.variation)
    : null;

  return {
    cycleDay,
    currentPhase,
    phaseDetails,
    nextPeriodDate,
    daysUntilNextPeriod,
    isLate,
    daysLate,
    ovulationDate,
    ovulationDay,
    fertileWindow,
    isFertile,
    // Task 2.5 additions:
    effectiveCycleLength,
    isAveraged,
    cyclesCount,
    isIrregular: irregularStatus.isIrregular,
    irregularReason: irregularStatus.reason,
    irregularMessage: irregularStatus.message,
    cycleVariation: irregularStatus.variation,
    cycleMinLength: irregularStatus.minLength,
    cycleMaxLength: irregularStatus.maxLength,
    predictedPeriodRange,
  };
}

export const PHASE_REMINDER_TIPS = {
  menstrual:
    'Rest, stay warm, and have iron-rich foods like lentils (dal), spinach (shak), or jaggery (gur) ready to replenish your body.',
  follicular:
    'Estrogen and energy rise. A great time for fresh produce, light movement, and new active projects.',
  ovulation:
    'Peak energy and fertility. Stay well-hydrated, enjoy antioxidant-rich foods, and listen to natural body cues.',
  luteal:
    'Progesterone peaks. Focus on warm comforting meals, magnesium-rich foods (nuts, bananas), and restorative sleep.',
  nextPeriod:
    'Your next period is approaching. Stock up on period supplies, drink warm water, and prioritize gentle rest.',
  late:
    'Cycles naturally fluctuate with stress, travel, or sleep changes. Take a gentle pause and log symptoms if you notice spotting.',
};

/**
 * Calculates in-app cycle phase countdowns and preparation reminders (Task 6.6).
 *
 * @param {object} params
 * @param {string|Date} params.lastPeriodStartDate
 * @param {number} [params.cycleLength=28]
 * @param {number} [params.periodLength=5]
 * @param {string|Date} [params.targetDate=new Date()]
 * @param {object} [params.cycleSummary] Optional pre-calculated cycle summary
 * @returns {object|null} Phase countdown and reminder data
 */
export function calculatePhaseCountdowns({
  lastPeriodStartDate,
  cycleLength = 28,
  periodLength = 5,
  targetDate = new Date(),
  cycleSummary = null,
} = {}) {
  if (!lastPeriodStartDate) return null;

  const summary =
    cycleSummary ||
    calculateCycleSummary(
      lastPeriodStartDate,
      cycleLength,
      periodLength,
      targetDate
    );

  const cycle = summary.effectiveCycleLength || Number(cycleLength) || 28;
  const pLength = Math.max(1, Number(periodLength) || 5);
  const targetDateStr = formatLocalDate(targetDate);
  const nextPeriodDate = summary.nextPeriodDate;

  // Phase boundaries matching getCurrentPhase & Dashboard calculations
  const ovulationDay = Math.max(pLength + 2, cycle + 1 - 14);
  const ovStart = Math.max(pLength + 1, ovulationDay - 1);
  const ovEnd = Math.min(cycle, ovulationDay + 1);

  // 1. Menstrual phase: Day 1 to pLength
  const menstrualStart = formatLocalDate(lastPeriodStartDate);
  const menstrualEnd = formatLocalDate(
    addLocalDays(lastPeriodStartDate, pLength - 1)
  );

  // 2. Follicular phase: Day pLength + 1 to ovStart - 1
  const follicularStart = formatLocalDate(
    addLocalDays(lastPeriodStartDate, pLength)
  );
  const follicularEndCalc = formatLocalDate(
    addLocalDays(lastPeriodStartDate, Math.max(pLength, ovStart - 2))
  );
  const follicularEnd =
    follicularEndCalc < follicularStart ? follicularStart : follicularEndCalc;

  // 3. Ovulation window: Day ovStart to ovEnd
  const ovulationStart = formatLocalDate(
    addLocalDays(lastPeriodStartDate, ovStart - 1)
  );
  const ovulationEnd = formatLocalDate(
    addLocalDays(lastPeriodStartDate, ovEnd - 1)
  );

  // 4. Luteal phase: Day ovEnd + 1 to day before next period
  const lutealStart = formatLocalDate(addLocalDays(lastPeriodStartDate, ovEnd));
  const lutealEnd = formatLocalDate(subLocalDays(nextPeriodDate, 1));

  function getPhaseStatus(startDate, endDate) {
    if (targetDateStr < startDate) {
      const days = getDaysDifference(startDate, targetDateStr);
      return { status: 'upcoming', daysUntil: days };
    }
    if (targetDateStr >= startDate && targetDateStr <= endDate) {
      const remaining = getDaysDifference(endDate, targetDateStr);
      return { status: 'active', daysUntil: 0, daysRemaining: remaining };
    }
    const daysAgo = getDaysDifference(targetDateStr, endDate);
    return { status: 'completed', daysUntil: -daysAgo };
  }

  const mStatus = getPhaseStatus(menstrualStart, menstrualEnd);
  const fStatus = getPhaseStatus(follicularStart, follicularEnd);
  const oStatus = getPhaseStatus(ovulationStart, ovulationEnd);
  const lStatus = getPhaseStatus(lutealStart, lutealEnd);

  const phases = [
    {
      phase: 'menstrual',
      name: 'Menstrual Phase',
      icon: '🩸',
      startDate: menstrualStart,
      endDate: menstrualEnd,
      status: mStatus.status,
      daysUntil: mStatus.daysUntil,
      daysRemaining: mStatus.daysRemaining,
      tip: PHASE_REMINDER_TIPS.menstrual,
    },
    {
      phase: 'follicular',
      name: 'Follicular Phase',
      icon: '🌱',
      startDate: follicularStart,
      endDate: follicularEnd,
      status: fStatus.status,
      daysUntil: fStatus.daysUntil,
      daysRemaining: fStatus.daysRemaining,
      tip: PHASE_REMINDER_TIPS.follicular,
    },
    {
      phase: 'ovulation',
      name: 'Ovulation Window',
      icon: '✨',
      startDate: ovulationStart,
      endDate: ovulationEnd,
      status: oStatus.status,
      daysUntil: oStatus.daysUntil,
      daysRemaining: oStatus.daysRemaining,
      tip: PHASE_REMINDER_TIPS.ovulation,
    },
    {
      phase: 'luteal',
      name: 'Luteal Phase',
      icon: '🌙',
      startDate: lutealStart,
      endDate: lutealEnd,
      status: lStatus.status,
      daysUntil: lStatus.daysUntil,
      daysRemaining: lStatus.daysRemaining,
      tip: PHASE_REMINDER_TIPS.luteal,
    },
  ];

  // Determine active phase
  const activePhase = summary.isLate
    ? {
        phase: 'late',
        name: 'Late Period',
        icon: '⏳',
        status: 'active',
        daysUntil: 0,
        tip: PHASE_REMINDER_TIPS.late,
      }
    : phases.find((p) => p.phase === summary.currentPhase) ||
      phases.find((p) => p.status === 'active') ||
      phases[phases.length - 1];

  // Determine next phase
  let nextPhase = null;
  if (summary.isLate) {
    nextPhase = {
      phase: 'late',
      name: 'Period Expected',
      icon: '⏳',
      startDate: nextPeriodDate,
      daysUntil: -summary.daysLate,
      countdownText: `${summary.daysLate} day${
        summary.daysLate > 1 ? 's' : ''
      } late`,
      tip: PHASE_REMINDER_TIPS.late,
    };
  } else if (activePhase.phase === 'menstrual') {
    const fDays = Math.max(1, fStatus.daysUntil);
    nextPhase = {
      phase: 'follicular',
      name: 'Follicular Phase',
      icon: '🌱',
      startDate: follicularStart,
      daysUntil: fDays,
      countdownText: fDays === 1 ? 'tomorrow' : `in ${fDays} days`,
      tip: PHASE_REMINDER_TIPS.follicular,
    };
  } else if (activePhase.phase === 'follicular') {
    const oDays = Math.max(1, oStatus.daysUntil);
    nextPhase = {
      phase: 'ovulation',
      name: 'Ovulation Window',
      icon: '✨',
      startDate: ovulationStart,
      daysUntil: oDays,
      countdownText: oDays === 1 ? 'tomorrow' : `in ${oDays} days`,
      tip: PHASE_REMINDER_TIPS.ovulation,
    };
  } else if (activePhase.phase === 'ovulation') {
    const lDays = Math.max(1, lStatus.daysUntil);
    nextPhase = {
      phase: 'luteal',
      name: 'Luteal Phase',
      icon: '🌙',
      startDate: lutealStart,
      daysUntil: lDays,
      countdownText: lDays === 1 ? 'tomorrow' : `in ${lDays} days`,
      tip: PHASE_REMINDER_TIPS.luteal,
    };
  } else {
    // In Luteal phase, next is the next cycle's Menstrual Phase (Next Period)
    const pDays = summary.daysUntilNextPeriod;
    nextPhase = {
      phase: 'menstrual',
      name: 'Next Period',
      icon: '🩸',
      startDate: nextPeriodDate,
      daysUntil: pDays,
      countdownText:
        pDays === 0
          ? 'today'
          : pDays === 1
          ? 'tomorrow'
          : `in ${pDays} days`,
      tip: PHASE_REMINDER_TIPS.nextPeriod,
    };
  }

  return {
    activePhase,
    nextPhase,
    phases,
    isLate: summary.isLate,
    daysLate: summary.daysLate,
    daysUntilNextPeriod: summary.daysUntilNextPeriod,
    nextPeriodDate,
  };
}
