import { describe, it, expect } from 'vitest';
import {
  PHASE_SUGGESTED_QUESTIONS,
  getSuggestedQuestions,
} from './suggestedQuestions';

describe('suggestedQuestions dataset & helpers (Task 6.5b)', () => {
  it('defines 4 valid questions for each of the 4 phases and general', () => {
    const phases = ['menstrual', 'follicular', 'ovulation', 'luteal', 'general'];
    phases.forEach((phase) => {
      const questions = PHASE_SUGGESTED_QUESTIONS[phase];
      expect(Array.isArray(questions)).toBe(true);
      expect(questions.length).toBeGreaterThanOrEqual(4);
      questions.forEach((q) => {
        expect(typeof q.id).toBe('string');
        expect(typeof q.icon).toBe('string');
        expect(typeof q.text).toBe('string');
        expect(q.text.length).toBeGreaterThan(10);
      });
    });
  });

  it('getSuggestedQuestions returns phase-specific questions for valid phases', () => {
    expect(getSuggestedQuestions('menstrual')).toEqual(
      PHASE_SUGGESTED_QUESTIONS.menstrual
    );
    expect(getSuggestedQuestions('Follicular')).toEqual(
      PHASE_SUGGESTED_QUESTIONS.follicular
    );
    expect(getSuggestedQuestions('OVULATION')).toEqual(
      PHASE_SUGGESTED_QUESTIONS.ovulation
    );
    expect(getSuggestedQuestions('luteal')).toEqual(
      PHASE_SUGGESTED_QUESTIONS.luteal
    );
  });

  it('getSuggestedQuestions falls back to general questions for invalid or null inputs', () => {
    expect(getSuggestedQuestions(null)).toEqual(
      PHASE_SUGGESTED_QUESTIONS.general
    );
    expect(getSuggestedQuestions(undefined)).toEqual(
      PHASE_SUGGESTED_QUESTIONS.general
    );
    expect(getSuggestedQuestions('')).toEqual(
      PHASE_SUGGESTED_QUESTIONS.general
    );
    expect(getSuggestedQuestions('unknown_phase')).toEqual(
      PHASE_SUGGESTED_QUESTIONS.general
    );
  });
});
