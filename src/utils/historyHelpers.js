import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import {
  formatLocalDate,
  getDaysDifference,
  parseLocalDate,
  addLocalDays,
  subLocalDays,
} from './dateHelpers.js';
import {
  calculateNextPeriod,
  calculateOvulationDate,
  calculateFertileWindow,
  getCurrentPhase,
  getEffectiveCycleLength,
  getCycleLengthsFromPeriods,
  MIN_TYPICAL_CYCLE_DAYS,
  MAX_TYPICAL_CYCLE_DAYS,
} from './cycleCalculator.js';

/**
 * Normal clinical reference bounds for adult menstrual cycle length (days).
 */
export const MIN_NORMAL_CYCLE_DAYS = MIN_TYPICAL_CYCLE_DAYS;
export const MAX_NORMAL_CYCLE_DAYS = MAX_TYPICAL_CYCLE_DAYS;

/**
 * Phase dot metadata used in the calendar grid and legend (never relying on color alone).
 */
export const CALENDAR_PHASE_META = {
  menstrual: {
    label: 'Menstrual',
    color: '#E85D75',
    dotClass: 'bg-[#E85D75]',
    pillClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  follicular: {
    label: 'Follicular',
    color: '#6CC299',
    dotClass: 'bg-[#6CC299]',
    pillClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  ovulation: {
    label: 'Ovulation',
    color: '#F7C948',
    dotClass: 'bg-[#F7C948]',
    pillClass: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  luteal: {
    label: 'Luteal',
    color: '#9B8AE0',
    dotClass: 'bg-[#9B8AE0]',
    pillClass: 'bg-purple-100 text-purple-800 border-purple-200',
  },
};

/**
 * Builds a complete Sun–Sat monthly calendar matrix annotated with cycle phases,
 * logged/predicted period days, fertile window flags, and matching daily log entries.
 *
 * @param {object} params
 * @param {number} params.year - Full year (e.g. 2026)
 * @param {number} params.monthIndex - Zero-based month index (0 = Jan, 11 = Dec)
 * @param {Array<object>} [params.periods=[]]
 * @param {Array<object>} [params.dailyLogs=[]]
 * @param {number} [params.avgCycleLength=28]
 * @param {number} [params.avgPeriodLength=5]
 * @param {string} [params.today] - YYYY-MM-DD local date
 * @returns {Array<object>} Array of 35 or 42 calendar day cells
 */
export function buildMonthlyCalendarGrid({
  year,
  monthIndex,
  periods = [],
  dailyLogs = [],
  avgCycleLength = 28,
  avgPeriodLength = 5,
  today = formatLocalDate(new Date()),
}) {
  const monthStart = startOfMonth(new Date(year, monthIndex, 1));
  const monthEnd = endOfMonth(monthStart);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  const sortedPeriodsAsc = [...(periods || [])]
    .filter((p) => p && p.startDate)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));

  const cycleLengths = getCycleLengthsFromPeriods(sortedPeriodsAsc);
  const { effectiveCycleLength } = getEffectiveCycleLength(
    cycleLengths,
    Number(avgCycleLength) || 28
  );
  const safePeriodLength = Math.max(2, Number(avgPeriodLength) || 5);

  const logsByDate = new Map();
  if (Array.isArray(dailyLogs)) {
    dailyLogs.forEach((log) => {
      if (log && log.date) {
        logsByDate.set(log.date, log);
      }
    });
  }

  // Precompute upcoming predicted period & fertile window for the latest recorded cycle
  const latestPeriod =
    sortedPeriodsAsc.length > 0 ? sortedPeriodsAsc[sortedPeriodsAsc.length - 1] : null;
  const predictedNextStart = latestPeriod
    ? calculateNextPeriod(latestPeriod.startDate, effectiveCycleLength)
    : null;
  const predictedNextEnd = predictedNextStart
    ? formatLocalDate(addLocalDays(predictedNextStart, safePeriodLength - 1))
    : null;

  const days = [];
  let cursor = gridStart;

  while (cursor <= gridEnd) {
    const dateStr = format(cursor, 'yyyy-MM-dd');
    const dayOfMonth = cursor.getDate();
    const isCurrentMonth = cursor.getMonth() === monthIndex;
    const isToday = dateStr === today;
    const isFuture = dateStr > today;
    const log = logsByDate.get(dateStr) || null;

    // Find the active period cycle span covering dateStr (latest startDate <= dateStr)
    let cycleStartIndex = -1;
    for (let i = sortedPeriodsAsc.length - 1; i >= 0; i -= 1) {
      if (sortedPeriodsAsc[i].startDate <= dateStr) {
        cycleStartIndex = i;
        break;
      }
    }

    let phase = null;
    let isPeriodDay = false;
    let isPredictedPeriodDay = false;
    let isFertileDay = false;

    if (cycleStartIndex >= 0) {
      const spanPeriod = sortedPeriodsAsc[cycleStartIndex];
      const nextRecordedPeriod = sortedPeriodsAsc[cycleStartIndex + 1] || null;
      const spanCycleLength = nextRecordedPeriod
        ? Math.max(14, getDaysDifference(nextRecordedPeriod.startDate, spanPeriod.startDate))
        : effectiveCycleLength;

      // Check if within recorded period duration or explicit endDate
      const periodDiff = getDaysDifference(dateStr, spanPeriod.startDate);
      const explicitEndDays = spanPeriod.endDate
        ? getDaysDifference(spanPeriod.endDate, spanPeriod.startDate) + 1
        : safePeriodLength;
      const effectiveSpanPeriodDays = Math.max(1, explicitEndDays);

      if (periodDiff >= 0 && periodDiff < effectiveSpanPeriodDays && !isFuture) {
        isPeriodDay = true;
      }

      // Check predicted period days for the latest open cycle
      if (
        !nextRecordedPeriod &&
        predictedNextStart &&
        predictedNextEnd &&
        dateStr >= predictedNextStart &&
        dateStr <= predictedNextEnd
      ) {
        isPredictedPeriodDay = true;
      }

      // Determine phase: for predicted future period days, display 'menstrual' indicator
      if (isPredictedPeriodDay) {
        phase = 'menstrual';
      } else {
        phase = getCurrentPhase(
          spanPeriod.startDate,
          spanCycleLength,
          effectiveSpanPeriodDays,
          dateStr
        );
      }

      // Check fertile window for this cycle span
      const spanNextStart = nextRecordedPeriod
        ? nextRecordedPeriod.startDate
        : calculateNextPeriod(spanPeriod.startDate, spanCycleLength);
      const ovDate = calculateOvulationDate(spanNextStart);
      const fertile = calculateFertileWindow(ovDate);
      if (dateStr >= fertile.startDate && dateStr <= fertile.endDate) {
        isFertileDay = true;
      }
    }

    // Also treat logged bleeding as an active period day indicator
    if (log && (log.flow === 'light' || log.flow === 'medium' || log.flow === 'heavy')) {
      isPeriodDay = true;
      if (!phase) {
        phase = 'menstrual';
      }
    }

    days.push({
      dateStr,
      dayOfMonth,
      isCurrentMonth,
      isToday,
      isFuture,
      phase,
      isPeriodDay,
      isPredictedPeriodDay,
      isFertileDay,
      log,
    });

    cursor = addDays(cursor, 1);
  }

  return days;
}

/**
 * Builds structured series data for the Cycle Length Graph (Task 6.2).
 *
 * @param {Array<object>} [periods=[]]
 * @param {number} [maxCycles=8] - Maximum number of recent completed cycles to display
 * @returns {{ cycles: Array<object>, averageLength: number|null, minLength: number|null, maxLength: number|null }}
 */
export function buildCycleLengthSeries(periods = [], maxCycles = 12) {
  const sortedAsc = [...(periods || [])]
    .filter((p) => p && p.startDate)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));

  if (sortedAsc.length < 2) {
    return {
      cycles: [],
      averageLength: null,
      minLength: null,
      maxLength: null,
    };
  }

  const allCompleted = [];
  for (let i = 1; i < sortedAsc.length; i += 1) {
    const startDate = sortedAsc[i - 1].startDate;
    const endDate = sortedAsc[i].startDate;
    const length = getDaysDifference(endDate, startDate);

    if (length > 0) {
      const isShort = length < MIN_NORMAL_CYCLE_DAYS;
      const isLong = length > MAX_NORMAL_CYCLE_DAYS;
      const isIrregular = isShort || isLong;

      allCompleted.push({
        cycleNumber: allCompleted.length + 1,
        startDate,
        endDate,
        shortLabel: format(parseLocalDate(startDate), 'MMM d'),
        length,
        isIrregular,
        statusLabel: isShort
          ? 'Short (<21d)'
          : isLong
          ? 'Long (>38d)'
          : 'Typical (21–38d)',
      });
    }
  }

  if (allCompleted.length === 0) {
    return {
      cycles: [],
      averageLength: null,
      minLength: null,
      maxLength: null,
    };
  }

  const recentCycles = allCompleted.slice(-maxCycles);
  const total = recentCycles.reduce((acc, c) => acc + c.length, 0);
  const averageLength = Math.round(total / recentCycles.length);
  const minLength = Math.min(...recentCycles.map((c) => c.length));
  const maxLength = Math.max(...recentCycles.map((c) => c.length));

  return {
    cycles: recentCycles,
    averageLength,
    minLength,
    maxLength,
  };
}

/**
 * Builds a newest-first list of recorded cycles with startDate, cycleLength,
 * and periodLength for display on the History page.
 *
 * @param {Array<object>} [periods=[]]
 * @param {number} [avgPeriodLength=5]
 * @returns {Array<{ id: string, startDate: string, cycleLength: number|null, periodLength: number, isPeriodEstimated: boolean, isCurrent: boolean }>}
 */
export function buildPastCyclesList(periods = [], avgPeriodLength = 5) {
  const sortedAsc = [...(periods || [])]
    .filter((p) => p && p.startDate)
    .map((p) => ({ ...p, startDate: formatLocalDate(p.startDate) }))
    .sort((a, b) => getDaysDifference(a.startDate, b.startDate));

  if (sortedAsc.length === 0) return [];

  const fallbackPeriodLen = Math.max(1, Number(avgPeriodLength) || 5);

  const enriched = sortedAsc.map((period, idx) => {
    const nextPeriod = sortedAsc[idx + 1] || null;
    const derivedCycleLength =
      typeof period.cycleLength === 'number' && period.cycleLength > 0
        ? period.cycleLength
        : nextPeriod
        ? getDaysDifference(nextPeriod.startDate, period.startDate)
        : null;

    let periodLength = fallbackPeriodLen;
    let isPeriodEstimated = true;
    if (period.endDate) {
      const span = getDaysDifference(period.endDate, period.startDate) + 1;
      if (span > 0) {
        periodLength = span;
        isPeriodEstimated = false;
      }
    } else if (typeof period.periodLength === 'number' && period.periodLength > 0) {
      periodLength = period.periodLength;
      isPeriodEstimated = false;
    }

    return {
      id: period.id || `cycle-${period.startDate}`,
      startDate: period.startDate,
      cycleLength: derivedCycleLength,
      periodLength,
      isPeriodEstimated,
      isCurrent: !nextPeriod,
    };
  });

  return enriched.reverse();
}

/**
 * Summarizes average pain score and average water glasses across daily logs
 * from the last 30 calendar days. Returns null if no pain or water entries exist.
 *
 * @param {Array<object>} [dailyLogs=[]]
 * @param {string|Date} [today=formatLocalDate(new Date())]
 * @returns {{ daysLogged: number, avgPainScore: number|null, painLogCount: number, avgWaterGlasses: number|null, waterLogCount: number } | null}
 */
export function buildThirtyDaySummary(dailyLogs = [], today = formatLocalDate(new Date())) {
  if (!Array.isArray(dailyLogs) || dailyLogs.length === 0) return null;

  const endDateStr = formatLocalDate(today);
  const startDateStr = formatLocalDate(subLocalDays(endDateStr, 29));

  const painValues = [];
  const waterValues = [];
  const loggedDates = new Set();

  for (const log of dailyLogs) {
    if (!log || !log.date) continue;
    const dateStr = formatLocalDate(log.date);
    if (dateStr < startDateStr || dateStr > endDateStr) continue;

    loggedDates.add(dateStr);

    if (
      typeof log.painScore === 'number' &&
      !Number.isNaN(log.painScore) &&
      log.painScore >= 0 &&
      log.painScore <= 10
    ) {
      painValues.push(log.painScore);
    }

    if (
      typeof log.waterGlasses === 'number' &&
      !Number.isNaN(log.waterGlasses) &&
      log.waterGlasses >= 0
    ) {
      waterValues.push(log.waterGlasses);
    }
  }

  if (painValues.length === 0 && waterValues.length === 0) {
    return null;
  }

  const avgPainScore =
    painValues.length > 0
      ? Math.round((painValues.reduce((a, b) => a + b, 0) / painValues.length) * 10) / 10
      : null;

  const avgWaterGlasses =
    waterValues.length > 0
      ? Math.round((waterValues.reduce((a, b) => a + b, 0) / waterValues.length) * 10) / 10
      : null;

  return {
    daysLogged: loggedDates.size,
    avgPainScore,
    painLogCount: painValues.length,
    avgWaterGlasses,
    waterLogCount: waterValues.length,
  };
}
