import { describe, it, expect } from 'vitest';
import {
  buildMonthlyCalendarGrid,
  buildCycleLengthSeries,
  buildPastCyclesList,
  buildThirtyDaySummary,
  MIN_NORMAL_CYCLE_DAYS,
  MAX_NORMAL_CYCLE_DAYS,
} from './historyHelpers.js';

describe('historyHelpers (Task 6.2)', () => {
  describe('buildMonthlyCalendarGrid', () => {
    const periods = [
      { id: 'p1', startDate: '2026-02-01' },
      { id: 'p2', startDate: '2026-03-01' },
    ];
    const dailyLogs = [
      {
        date: '2026-03-02',
        flow: 'heavy',
        mood: 'crampy',
        painScore: 6,
        waterGlasses: 7,
        symptoms: ['cramps'],
      },
      {
        date: '2026-03-14',
        flow: 'none',
        mood: 'energetic',
        waterGlasses: 8,
        symptoms: [],
      },
    ];

    it('builds complete Sun–Sat weeks with accurate phase annotations and attached logs', () => {
      const grid = buildMonthlyCalendarGrid({
        year: 2026,
        monthIndex: 2, // March 2026
        periods,
        dailyLogs,
        avgCycleLength: 28,
        avgPeriodLength: 5,
        today: '2026-03-15',
      });

      expect(grid.length % 7).toBe(0);
      expect(grid.length).toBeGreaterThanOrEqual(28);

      // March 1 is menstrual start
      const mar1 = grid.find((c) => c.dateStr === '2026-03-01');
      expect(mar1.isCurrentMonth).toBe(true);
      expect(mar1.phase).toBe('menstrual');
      expect(mar1.isPeriodDay).toBe(true);

      // March 2 has daily log attached
      const mar2 = grid.find((c) => c.dateStr === '2026-03-02');
      expect(mar2.log).toBeTruthy();
      expect(mar2.log.flow).toBe('heavy');
      expect(mar2.phase).toBe('menstrual');

      // March 8 (Day 8) is follicular
      const mar8 = grid.find((c) => c.dateStr === '2026-03-08');
      expect(mar8.phase).toBe('follicular');

      // March 15 is today & ovulation
      const mar15 = grid.find((c) => c.dateStr === '2026-03-15');
      expect(mar15.isToday).toBe(true);
      expect(mar15.phase).toBe('ovulation');
      expect(mar15.isFertileDay).toBe(true);

      // March 20 is luteal
      const mar20 = grid.find((c) => c.dateStr === '2026-03-20');
      expect(mar20.phase).toBe('luteal');

      // March 29 is predicted next period start (28 days after Mar 1)
      const mar29 = grid.find((c) => c.dateStr === '2026-03-29');
      expect(mar29.isPredictedPeriodDay).toBe(true);
      expect(mar29.phase).toBe('menstrual');
    });

    it('handles leap year February cleanly and handles empty periods', () => {
      const leapGrid = buildMonthlyCalendarGrid({
        year: 2024,
        monthIndex: 1, // Feb 2024
        periods: [],
        dailyLogs: [{ date: '2024-02-29', flow: 'medium' }],
        today: '2024-02-29',
      });

      const feb29 = leapGrid.find((c) => c.dateStr === '2024-02-29');
      expect(feb29).toBeDefined();
      expect(feb29.isToday).toBe(true);
      expect(feb29.isPeriodDay).toBe(true);
      expect(feb29.phase).toBe('menstrual');

      const feb10 = leapGrid.find((c) => c.dateStr === '2024-02-10');
      expect(feb10.phase).toBeNull();
    });
  });

  describe('buildCycleLengthSeries', () => {
    it('returns empty series when fewer than 2 periods are recorded', () => {
      expect(buildCycleLengthSeries([])).toEqual({
        cycles: [],
        averageLength: null,
        minLength: null,
        maxLength: null,
      });
      expect(buildCycleLengthSeries([{ startDate: '2026-03-01' }]).cycles).toEqual([]);
    });

    it('extracts completed cycle lengths, flags out-of-range cycles, and computes stats', () => {
      const periods = [
        { startDate: '2026-03-29' }, // newest unsorted input
        { startDate: '2026-01-01' },
        { startDate: '2026-01-20' }, // 19 days -> Short (<21d)
        { startDate: '2026-03-01' }, // 40 days -> Long (>38d)
      ];

      const series = buildCycleLengthSeries(periods);
      expect(MIN_NORMAL_CYCLE_DAYS).toBe(21);
      expect(MAX_NORMAL_CYCLE_DAYS).toBe(38);
      expect(series.cycles).toHaveLength(3);

      expect(series.cycles[0].length).toBe(19);
      expect(series.cycles[0].isIrregular).toBe(true);
      expect(series.cycles[0].statusLabel).toBe('Short (<21d)');

      expect(series.cycles[1].length).toBe(40);
      expect(series.cycles[1].isIrregular).toBe(true);
      expect(series.cycles[1].statusLabel).toBe('Long (>38d)');

      expect(series.cycles[2].length).toBe(28);
      expect(series.cycles[2].isIrregular).toBe(false);
      expect(series.cycles[2].statusLabel).toBe('Typical (21–38d)');

      expect(series.minLength).toBe(19);
      expect(series.maxLength).toBe(40);
      expect(series.averageLength).toBe(Math.round((19 + 40 + 28) / 3));
    });

    it('defaults to returning up to the last 12 completed cycles', () => {
      const fourteenStarts = [];
      for (let i = 0; i < 14; i += 1) {
        const month = String(i + 1).padStart(2, '0');
        const year = i < 12 ? 2025 : 2026;
        const m = i < 12 ? month : String(i - 11).padStart(2, '0');
        fourteenStarts.push({ startDate: `${year}-${m}-01` });
      }
      const series = buildCycleLengthSeries(fourteenStarts);
      expect(series.cycles).toHaveLength(12);
    });
  });

  describe('buildPastCyclesList', () => {
    it('returns newest-first cycles with cycle length and period length', () => {
      const periods = [
        { id: 'p1', startDate: '2026-01-01', endDate: '2026-01-05' },
        { id: 'p2', startDate: '2026-01-29', periodLength: 6 },
      ];
      const list = buildPastCyclesList(periods, 5);
      expect(list).toHaveLength(2);
      expect(list[0]).toMatchObject({
        id: 'p2',
        startDate: '2026-01-29',
        cycleLength: null,
        periodLength: 6,
        isCurrent: true,
      });
      expect(list[1]).toMatchObject({
        id: 'p1',
        startDate: '2026-01-01',
        cycleLength: 28,
        periodLength: 5,
        isCurrent: false,
      });
    });

    it('returns empty array when no periods exist', () => {
      expect(buildPastCyclesList([])).toEqual([]);
    });
  });

  describe('buildThirtyDaySummary', () => {
    it('returns null when no logs or no pain/water values exist in the last 30 days', () => {
      expect(buildThirtyDaySummary([], '2026-05-30')).toBeNull();
      expect(
        buildThirtyDaySummary([{ date: '2026-04-01', painScore: 5, waterGlasses: 6 }], '2026-05-30')
      ).toBeNull();
    });

    it('computes 30-day average pain score and average water glasses', () => {
      const logs = [
        { date: '2026-05-29', painScore: 4, waterGlasses: 8 },
        { date: '2026-05-20', painScore: 6, waterGlasses: 6 },
        { date: '2026-05-15', painScore: null, waterGlasses: 7 },
        { date: '2026-04-01', painScore: 10, waterGlasses: 2 }, // outside 30-day window
      ];
      const summary = buildThirtyDaySummary(logs, '2026-05-30');
      expect(summary).toEqual({
        daysLogged: 3,
        avgPainScore: 5,
        painLogCount: 2,
        avgWaterGlasses: 7,
        waterLogCount: 3,
      });
    });
  });
});
