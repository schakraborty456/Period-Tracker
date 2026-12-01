import { describe, it, expect } from 'vitest';
import {
  MIN_PATTERN_LOGS,
  analyzeLogPatterns,
  buildPatternPayloadForAi,
} from './patternInsights';

describe('patternInsights.js (Task 7.1)', () => {
  it('gates below MIN_PATTERN_LOGS (5 logged days)', () => {
    const result = analyzeLogPatterns({
      periods: [{ startDate: '2026-10-01', cycleLength: 28, periodLength: 5 }],
      dailyLogs: [
        { date: '2026-10-01', symptoms: ['cramps'], painScore: 6 },
        { date: '2026-10-02', symptoms: ['cramps'], painScore: 5 },
      ],
    });

    expect(result.hasEnoughData).toBe(false);
    expect(result.totalLogs).toBe(2);
    expect(result.minRequiredLogs).toBe(MIN_PATTERN_LOGS);
    expect(buildPatternPayloadForAi(result)).toBeNull();
  });

  it('detects pre-period symptom timing offsets across completed cycles', () => {
    const periods = [
      { startDate: '2026-09-01', cycleLength: 28, periodLength: 5 },
      { startDate: '2026-09-29', cycleLength: 28, periodLength: 5 },
      { startDate: '2026-10-27', cycleLength: null, periodLength: 5 },
    ];
    const dailyLogs = [
      // 3 days before 2026-09-29 period
      { date: '2026-09-26', symptoms: ['bloating', 'cravings'], mood: 'irritable', painScore: 3, waterGlasses: 7 },
      // 2 days before 2026-09-29 period
      { date: '2026-09-27', symptoms: ['bloating'], mood: 'irritable', painScore: 4, waterGlasses: 6 },
      // 3 days before 2026-10-27 period
      { date: '2026-10-24', symptoms: ['bloating', 'fatigue'], mood: 'tired', painScore: 2, waterGlasses: 8 },
      // Menstrual days with cramps
      { date: '2026-09-29', flow: 'heavy', symptoms: ['cramps'], painScore: 7, waterGlasses: 5, sleepHours: 7 },
      { date: '2026-10-27', flow: 'medium', symptoms: ['cramps'], painScore: 6, waterGlasses: 6, sleepHours: 8 },
      // Ignored personal notes and PII must never pass into payload
      { date: '2026-10-28', flow: 'light', symptoms: ['cramps'], notes: 'My name is Aditi', waterGlasses: 7 },
    ];

    const analysis = analyzeLogPatterns({
      periods,
      dailyLogs,
      dietPreference: 'veg',
    });

    expect(analysis.hasEnoughData).toBe(true);
    expect(analysis.totalLogs).toBe(6);
    expect(analysis.cyclesCovered).toBe(3);

    const bloatingPre = analysis.prePeriodPatterns.find((p) => p.id === 'bloating');
    expect(bloatingPre).toBeDefined();
    expect(bloatingPre.count).toBe(3);
    // Days before: 3, 2, 3 -> average rounds to 3 days before period
    expect(bloatingPre.avgDaysBeforePeriod).toBe(3);

    const crampsTop = analysis.topSymptoms.find((s) => s.id === 'cramps');
    expect(crampsTop).toBeDefined();
    expect(crampsTop.topPhase).toBe('menstrual');

    expect(analysis.phasePainSummary.peakPainPhase).toBe('menstrual');
    expect(analysis.habitAverages.avgWaterGlasses).toBe(6.5);
    expect(analysis.habitAverages.avgSleepHours).toBe(7.5);

    const payload = buildPatternPayloadForAi(analysis);
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('Aditi');
    expect(serialized).not.toContain('2026-09-26');
    expect(serialized).not.toContain('2026-10-27');
  });

  it('deduplicates duplicate daily logs for the same date and works even without period dates', () => {
    const dailyLogs = [
      { date: '2026-11-01', symptoms: ['headache'], waterGlasses: 5 },
      { date: '2026-11-01', symptoms: ['headache', 'fatigue'], waterGlasses: 6 },
      { date: '2026-11-02', symptoms: ['fatigue'], waterGlasses: 7 },
      { date: '2026-11-03', mood: 'calm', waterGlasses: 8 },
      { date: '2026-11-04', mood: 'calm', waterGlasses: 8 },
      { date: '2026-11-05', symptoms: ['bloating'], waterGlasses: 6 },
    ];

    const analysis = analyzeLogPatterns({ periods: [], dailyLogs });
    expect(analysis.hasEnoughData).toBe(true);
    expect(analysis.totalLogs).toBe(5);
    expect(analysis.cyclesCovered).toBe(0);
    expect(analysis.moodPatterns[0]).toEqual({ id: 'calm', count: 2, topPhase: null });
  });
});
