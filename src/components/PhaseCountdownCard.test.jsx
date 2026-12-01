import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import PhaseCountdownCard from './PhaseCountdownCard';

describe('PhaseCountdownCard (Task 6.6)', () => {
  const defaultProps = {
    lastPeriodStartDate: '2026-03-01',
    cycleLength: 28,
    periodLength: 5,
    targetDate: '2026-03-03', // Day 3: Menstrual phase
  };

  it('renders nothing when lastPeriodStartDate and cycleSummary are missing', () => {
    const { container } = render(
      <MemoryRouter>
        <PhaseCountdownCard lastPeriodStartDate={null} cycleSummary={null} />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders countdown to Follicular phase during Menstrual phase', () => {
    render(
      <MemoryRouter>
        <PhaseCountdownCard {...defaultProps} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Cycle Phase Reminder/i)).toBeTruthy();
    expect(screen.getByText(/Current:/i)).toBeTruthy();
    expect(screen.getAllByText(/Menstrual Phase/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Follicular Phase begins in \d+ days/i)).toBeTruthy();
    expect(screen.getByText(/Care tip:/i)).toBeTruthy();
    expect(screen.getByText(/Cycle Phases Timeline/i)).toBeTruthy();
    expect(screen.getByText(/Ask Assistant About This Phase →/i)).toBeTruthy();
  });

  it('renders countdown to Ovulation during Follicular phase', () => {
    render(
      <MemoryRouter>
        <PhaseCountdownCard
          {...defaultProps}
          targetDate="2026-03-08" // Day 8: Follicular phase
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Ovulation Window begins in \d+ days/i)).toBeTruthy();
  });

  it('renders countdown to Next Period during Luteal phase', () => {
    render(
      <MemoryRouter>
        <PhaseCountdownCard
          {...defaultProps}
          targetDate="2026-03-25" // Day 25: Luteal phase (4 days before March 29)
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Next Period begins in 4 days/i)).toBeTruthy();
  });

  it('renders overdue notice when the period is late', () => {
    render(
      <MemoryRouter>
        <PhaseCountdownCard
          {...defaultProps}
          targetDate="2026-04-03" // Day 34: 5 days late
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Period is 5 days late/i)).toBeTruthy();
    expect(screen.getByText(/Overdue/i)).toBeTruthy();
    expect(screen.getByText(/Expected period date was around 2026-03-29/i)).toBeTruthy();
  });

  it('links to the appropriate nutrition phase and assistant', () => {
    render(
      <MemoryRouter>
        <PhaseCountdownCard {...defaultProps} />
      </MemoryRouter>
    );

    const tipsLink = screen.getByRole('link', {
      name: /Prepare with Follicular Phase Nutrition →/i,
    });
    expect(tipsLink.getAttribute('href')).toBe('/tips?phase=follicular');

    const assistantLink = screen.getByRole('link', {
      name: /Ask Assistant About This Phase →/i,
    });
    expect(assistantLink.getAttribute('href')).toBe('/assistant');
  });

  it('displays estimated prediction window when cycleSummary is irregular during luteal phase', () => {
    render(
      <MemoryRouter>
        <PhaseCountdownCard
          lastPeriodStartDate="2026-03-01"
          cycleLength={30}
          periodLength={5}
          targetDate="2026-03-25"
          cycleSummary={{
            cycleDay: 25,
            currentPhase: 'luteal',
            effectiveCycleLength: 30,
            daysUntilNextPeriod: 6,
            isLate: false,
            daysLate: 0,
            nextPeriodDate: '2026-03-31',
            fertileWindow: { startDate: '2026-03-12', endDate: '2026-03-18' },
            isIrregular: true,
            predictedPeriodRange: {
              earliestDate: '2026-03-26',
              latestDate: '2026-04-05',
              marginDays: 5,
            },
          }}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Estimated window: 2026-03-26 to 2026-04-05/i)
    ).toBeTruthy();
  });
});
