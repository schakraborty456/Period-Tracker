import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AiPatternInsightsCard from './AiPatternInsightsCard';

const mockGeneratePatternInsights = vi.fn();
const mockReserveAiQuestion = vi.fn();
const mockUpdateAiConsent = vi.fn();

vi.mock('../services/ai', () => ({
  generatePatternInsights: (...args) => mockGeneratePatternInsights(...args),
}));

vi.mock('../services/firestore', () => ({
  reserveAiQuestion: (...args) => mockReserveAiQuestion(...args),
  updateAiConsent: (...args) => mockUpdateAiConsent(...args),
}));

const SAMPLE_PERIODS = [
  { startDate: '2026-09-01', cycleLength: 28, periodLength: 5 },
  { startDate: '2026-09-29', cycleLength: 28, periodLength: 5 },
  { startDate: '2026-10-27', cycleLength: null, periodLength: 5 },
];

const SAMPLE_LOGS = [
  { date: '2026-09-26', symptoms: ['bloating'], mood: 'irritable', painScore: 3, waterGlasses: 7 },
  { date: '2026-09-27', symptoms: ['bloating'], mood: 'tired', painScore: 4, waterGlasses: 6 },
  { date: '2026-10-24', symptoms: ['bloating'], mood: 'tired', painScore: 2, waterGlasses: 8 },
  { date: '2026-09-29', flow: 'heavy', symptoms: ['cramps'], painScore: 7, waterGlasses: 5 },
  { date: '2026-10-27', flow: 'medium', symptoms: ['cramps'], painScore: 6, waterGlasses: 6 },
];

function createMemoryStorage() {
  let store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    clear: () => {
      store = {};
    },
  };
}

describe('AiPatternInsightsCard (Task 7.1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('shows insufficient data progress gate when fewer than 5 logs exist', () => {
    render(
      <MemoryRouter>
        <AiPatternInsightsCard
          userId="user-1"
          profile={{ aiConsent: true }}
          periods={SAMPLE_PERIODS}
          dailyLogs={SAMPLE_LOGS.slice(0, 2)}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Log a few more days for AI Pattern Insights/i)).toBeDefined();
    expect(screen.getByText('2 / 5 days logged')).toBeDefined();
  });

  it('requires AI consent before calling generatePatternInsights and flows smoothly once granted', async () => {
    mockUpdateAiConsent.mockResolvedValueOnce(true);
    mockReserveAiQuestion.mockResolvedValueOnce({ allowed: true, remaining: 49 });
    mockGeneratePatternInsights.mockResolvedValueOnce(
      '- Bloating often appears 3 days before your period.\nThis is general information, not medical advice.'
    );
    const onConsentGranted = vi.fn();

    render(
      <MemoryRouter>
        <AiPatternInsightsCard
          userId="user-1"
          profile={{ aiConsent: false, avgCycleLength: 28, avgPeriodLength: 5 }}
          periods={SAMPLE_PERIODS}
          dailyLogs={SAMPLE_LOGS}
          onConsentGranted={onConsentGranted}
        />
      </MemoryRouter>
    );

    // Deterministic timing insight shows without AI call
    expect(screen.getByText(/Bloating & Gas often appears ~3 days before your period/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Review & Enable AI Summary/i })).toBeDefined();

    // Open consent modal & approve
    fireEvent.click(screen.getByRole('button', { name: /Review & Enable AI Summary/i }));
    const agreeButton = await screen.findByRole('button', { name: /I Agree/i });
    fireEvent.click(agreeButton);

    await waitFor(() => {
      expect(mockUpdateAiConsent).toHaveBeenCalledWith('user-1', true);
      expect(onConsentGranted).toHaveBeenCalled();
      expect(mockReserveAiQuestion).toHaveBeenCalled();
      expect(mockGeneratePatternInsights).toHaveBeenCalled();
      expect(
        screen.getByText(/Bloating often appears 3 days before your period\./i)
      ).toBeDefined();
    });
  });

  it('handles daily AI usage limit gracefully without losing deterministic trends', async () => {
    mockReserveAiQuestion.mockResolvedValueOnce({ allowed: false, remaining: 0 });

    render(
      <MemoryRouter>
        <AiPatternInsightsCard
          userId="user-1"
          profile={{ aiConsent: true }}
          periods={SAMPLE_PERIODS}
          dailyLogs={SAMPLE_LOGS}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Summarize Patterns with AI/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain("today's AI question limit");
      expect(mockGeneratePatternInsights).not.toHaveBeenCalled();
    });
    // Deterministic metrics still visible
    expect(screen.getByText(/Bloating & Gas often appears ~3 days before your period/i)).toBeDefined();
  });
});
