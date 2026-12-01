/**
 * patternInsights.js - Pure deterministic log pattern aggregation (Task 7.1).
 *
 * Computes cycle-aligned symptom timing, pre-period offsets, mood clusters,
 * pain phase summaries, and hydration/sleep averages purely from local dates.
 * Strict Zero-PII & Non-Diagnostic Rules:
 * - Never reads or forwards `notes`, user names, emails, or UIDs.
 * - Never includes raw calendar dates in AI-bound payloads.
 * - Never uses AI for date math or risk flag diagnosis.
 */

import { formatLocalDate, getDaysDifference } from './dateHelpers';
import { getCurrentPhase } from './cycleCalculator';

export const MIN_PATTERN_LOGS = 5;
export const PRE_PERIOD_WINDOW_DAYS = 7;

/**
 * Finds the cycle context (containing period start, effective cycle length,
 * phase, and days before the subsequent period) for a single log date.
 *
 * @param {string} dateStr - Local 'YYYY-MM-DD'
 * @param {Array<object>} sortedPeriods - Periods sorted chronologically ascending
 * @param {number} defaultCycleLength
 * @param {number} defaultPeriodLength
 * @returns {{ cycleIndex: number, phase: string, daysBeforeNextPeriod: number|null }}
 */
function resolveLogCycleContext(
  dateStr,
  sortedPeriods,
  defaultCycleLength = 28,
  defaultPeriodLength = 5
) {
  if (!sortedPeriods || sortedPeriods.length === 0) {
    return { cycleIndex: -1, phase: 'unknown', daysBeforeNextPeriod: null };
  }

  let matchedIndex = -1;
  for (let i = sortedPeriods.length - 1; i >= 0; i -= 1) {
    if (getDaysDifference(dateStr, sortedPeriods[i].startDate) >= 0) {
      matchedIndex = i;
      break;
    }
  }

  if (matchedIndex === -1) {
    return { cycleIndex: -1, phase: 'unknown', daysBeforeNextPeriod: null };
  }

  const period = sortedPeriods[matchedIndex];
  const nextPeriod = sortedPeriods[matchedIndex + 1] || null;
  const effectiveLength =
    Number(period.cycleLength) ||
    (nextPeriod ? getDaysDifference(nextPeriod.startDate, period.startDate) : Number(defaultCycleLength) || 28);
  const periodLen = Number(period.periodLength) || Number(defaultPeriodLength) || 5;

  const phase = getCurrentPhase(period.startDate, effectiveLength, periodLen, dateStr);
  const daysBeforeNextPeriod = nextPeriod
    ? getDaysDifference(nextPeriod.startDate, dateStr)
    : null;

  return {
    cycleIndex: matchedIndex,
    phase,
    daysBeforeNextPeriod,
  };
}

/**
 * Returns the key with the highest count in a frequency map.
 * @param {Record<string, number>} countsMap
 * @returns {string|null}
 */
function getTopKey(countsMap) {
  let bestKey = null;
  let bestCount = 0;
  for (const [key, count] of Object.entries(countsMap)) {
    if (count > bestCount) {
      bestCount = count;
      bestKey = key;
    }
  }
  return bestKey;
}

/**
 * Computes round(mean, 1) for a non-empty array of numbers, or null.
 * @param {number[]} values
 * @returns {number|null}
 */
function averageRounded(values) {
  if (!values || values.length === 0) return null;
  const sum = values.reduce((acc, n) => acc + n, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

/**
 * Aggregates recurring symptom timing, moods, pain trends, and lifestyle averages
 * across a user's logged days and periods.
 *
 * @param {object} params
 * @param {Array<object>} [params.periods=[]]
 * @param {Array<object>} [params.dailyLogs=[]]
 * @param {number} [params.avgCycleLength=28]
 * @param {number} [params.avgPeriodLength=5]
 * @param {string|null} [params.dietPreference=null]
 * @returns {object} Structured deterministic pattern summary
 */
export function analyzeLogPatterns({
  periods = [],
  dailyLogs = [],
  avgCycleLength = 28,
  avgPeriodLength = 5,
  dietPreference = null,
} = {}) {
  const sortedPeriods = Array.isArray(periods)
    ? periods
        .filter((p) => p && p.startDate)
        .map((p) => ({ ...p, startDate: formatLocalDate(p.startDate) }))
        .sort((a, b) => getDaysDifference(a.startDate, b.startDate))
    : [];

  // Deduplicate daily logs by local calendar date
  const logsByDate = new Map();
  if (Array.isArray(dailyLogs)) {
    for (const log of dailyLogs) {
      if (!log || typeof log !== 'object' || !log.date) continue;
      const dateStr = formatLocalDate(log.date);
      logsByDate.set(dateStr, { ...log, date: dateStr });
    }
  }

  const totalLogs = logsByDate.size;
  if (totalLogs < MIN_PATTERN_LOGS) {
    return {
      hasEnoughData: false,
      totalLogs,
      minRequiredLogs: MIN_PATTERN_LOGS,
      cyclesCovered: 0,
      dietPreference: dietPreference || null,
      topSymptoms: [],
      prePeriodPatterns: [],
      moodPatterns: [],
      phasePainSummary: {
        overallAvgPain: null,
        peakPainPhase: null,
        menstrualAvgPain: null,
        lutealAvgPain: null,
      },
      habitAverages: {
        avgWaterGlasses: null,
        avgSleepHours: null,
      },
      phaseCounts: { menstrual: 0, follicular: 0, ovulation: 0, luteal: 0 },
    };
  }

  const coveredCycleIndices = new Set();
  const phaseCounts = { menstrual: 0, follicular: 0, ovulation: 0, luteal: 0 };

  const symptomStats = new Map();
  const moodStats = new Map();
  const prePeriodTracker = new Map();

  const allPainScores = [];
  const painByPhase = { menstrual: [], follicular: [], ovulation: [], luteal: [] };
  const waterValues = [];
  const sleepValues = [];

  for (const log of logsByDate.values()) {
    const ctx = resolveLogCycleContext(
      log.date,
      sortedPeriods,
      avgCycleLength,
      avgPeriodLength
    );

    if (ctx.cycleIndex >= 0) {
      coveredCycleIndices.add(ctx.cycleIndex);
    }
    if (phaseCounts[ctx.phase] !== undefined) {
      phaseCounts[ctx.phase] += 1;
    }

    const isPrePeriod =
      ctx.daysBeforeNextPeriod !== null &&
      ctx.daysBeforeNextPeriod >= 1 &&
      ctx.daysBeforeNextPeriod <= PRE_PERIOD_WINDOW_DAYS;

    // 1. Symptoms
    if (Array.isArray(log.symptoms)) {
      const uniqueSymptoms = new Set(
        log.symptoms.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
      );
      for (const sym of uniqueSymptoms) {
        if (!symptomStats.has(sym)) {
          symptomStats.set(sym, { id: sym, count: 0, phases: {}, daysBefore: [] });
        }
        const entry = symptomStats.get(sym);
        entry.count += 1;
        if (ctx.phase !== 'unknown') {
          entry.phases[ctx.phase] = (entry.phases[ctx.phase] || 0) + 1;
        }
        if (isPrePeriod) {
          entry.daysBefore.push(ctx.daysBeforeNextPeriod);
          const preKey = `symptom:${sym}`;
          if (!prePeriodTracker.has(preKey)) {
            prePeriodTracker.set(preKey, { id: sym, type: 'symptom', count: 0, daysBefore: [] });
          }
          const pre = prePeriodTracker.get(preKey);
          pre.count += 1;
          pre.daysBefore.push(ctx.daysBeforeNextPeriod);
        }
      }
    }

    // 2. Mood
    if (typeof log.mood === 'string' && log.mood.trim()) {
      const moodId = log.mood.trim();
      if (!moodStats.has(moodId)) {
        moodStats.set(moodId, { id: moodId, count: 0, phases: {} });
      }
      const mEntry = moodStats.get(moodId);
      mEntry.count += 1;
      if (ctx.phase !== 'unknown') {
        mEntry.phases[ctx.phase] = (mEntry.phases[ctx.phase] || 0) + 1;
      }
      if (isPrePeriod) {
        const preKey = `mood:${moodId}`;
        if (!prePeriodTracker.has(preKey)) {
          prePeriodTracker.set(preKey, { id: moodId, type: 'mood', count: 0, daysBefore: [] });
        }
        const pre = prePeriodTracker.get(preKey);
        pre.count += 1;
        pre.daysBefore.push(ctx.daysBeforeNextPeriod);
      }
    }

    // 3. Pain score
    if (
      typeof log.painScore === 'number' &&
      !Number.isNaN(log.painScore) &&
      log.painScore >= 0 &&
      log.painScore <= 10
    ) {
      allPainScores.push(log.painScore);
      if (painByPhase[ctx.phase]) {
        painByPhase[ctx.phase].push(log.painScore);
      }
    }

    // 4. Water & sleep
    if (
      typeof log.waterGlasses === 'number' &&
      !Number.isNaN(log.waterGlasses) &&
      log.waterGlasses >= 0
    ) {
      waterValues.push(log.waterGlasses);
    }
    if (
      typeof log.sleepHours === 'number' &&
      !Number.isNaN(log.sleepHours) &&
      log.sleepHours > 0 &&
      log.sleepHours <= 24
    ) {
      sleepValues.push(log.sleepHours);
    }
  }

  const topSymptoms = Array.from(symptomStats.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((item) => ({
      id: item.id,
      count: item.count,
      topPhase: getTopKey(item.phases),
      avgDaysBeforePeriod:
        item.daysBefore.length > 0 ? Math.round(averageRounded(item.daysBefore)) : null,
    }));

  const prePeriodPatterns = Array.from(prePeriodTracker.values())
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((item) => ({
      id: item.id,
      type: item.type,
      count: item.count,
      avgDaysBeforePeriod: Math.round(averageRounded(item.daysBefore)),
    }));

  const moodPatterns = Array.from(moodStats.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((item) => ({
      id: item.id,
      count: item.count,
      topPhase: getTopKey(item.phases),
    }));

  // Peak pain phase
  let peakPainPhase = null;
  let peakPainAvg = -1;
  for (const [phaseKey, scores] of Object.entries(painByPhase)) {
    const avg = averageRounded(scores);
    if (avg !== null && avg > peakPainAvg) {
      peakPainAvg = avg;
      peakPainPhase = phaseKey;
    }
  }

  return {
    hasEnoughData: true,
    totalLogs,
    minRequiredLogs: MIN_PATTERN_LOGS,
    cyclesCovered: coveredCycleIndices.size,
    dietPreference: dietPreference || null,
    topSymptoms,
    prePeriodPatterns,
    moodPatterns,
    phasePainSummary: {
      overallAvgPain: averageRounded(allPainScores),
      peakPainPhase: peakPainAvg > 0 ? peakPainPhase : null,
      menstrualAvgPain: averageRounded(painByPhase.menstrual),
      lutealAvgPain: averageRounded(painByPhase.luteal),
    },
    habitAverages: {
      avgWaterGlasses: averageRounded(waterValues),
      avgSleepHours: averageRounded(sleepValues),
    },
    phaseCounts,
  };
}

/**
 * Strips any UI metadata and produces a strict zero-PII, zero-dates aggregate
 * payload safe to transmit to Gemini for pattern narration.
 *
 * @param {object} analysis - Output of analyzeLogPatterns()
 * @returns {object|null}
 */
export function buildPatternPayloadForAi(analysis) {
  if (!analysis || !analysis.hasEnoughData) return null;

  return {
    totalLogs: analysis.totalLogs,
    cyclesCovered: analysis.cyclesCovered,
    ...(analysis.dietPreference ? { dietPreference: analysis.dietPreference } : {}),
    topSymptoms: analysis.topSymptoms || [],
    prePeriodPatterns: analysis.prePeriodPatterns || [],
    moodPatterns: analysis.moodPatterns || [],
    phasePainSummary: analysis.phasePainSummary || {},
    habitAverages: analysis.habitAverages || {},
  };
}
