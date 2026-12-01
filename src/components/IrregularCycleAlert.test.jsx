import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import IrregularCycleAlert from './IrregularCycleAlert';

describe('IrregularCycleAlert (Task 6.8)', () => {
  it('renders nothing when cycle is regular or false', () => {
    const { container: c1 } = render(
      <MemoryRouter>
        <IrregularCycleAlert isIrregular={false} />
      </MemoryRouter>
    );
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(
      <MemoryRouter>
        <IrregularCycleAlert cycleSummary={{ isIrregular: false }} />
      </MemoryRouter>
    );
    expect(c2.firstChild).toBeNull();
  });

  it('renders alert with variation details and estimated date range when irregular', () => {
    const summary = {
      isIrregular: true,
      irregularReason: 'high_variation',
      irregularMessage:
        'Cycle lengths vary by 10 days (a variation over 7 days is considered irregular).',
      cycleVariation: 10,
      cycleMinLength: 26,
      cycleMaxLength: 36,
      predictedPeriodRange: {
        earliestDate: '2026-03-26',
        latestDate: '2026-04-05',
        marginDays: 5,
      },
    };

    render(
      <MemoryRouter>
        <IrregularCycleAlert cycleSummary={summary} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Irregular Cycle Alert/i)).toBeTruthy();
    expect(screen.getByText(/Cycle Variation \(> 7d\)/i)).toBeTruthy();
    expect(screen.getByText('26–36d')).toBeTruthy();
    expect(screen.getByText(/Cycle lengths vary by 10 days/i)).toBeTruthy();
    expect(
      screen.getByText(/Expected around 2026-03-26 to 2026-04-05/i)
    ).toBeTruthy();
    expect(screen.getByText(/±5 day buffer/i)).toBeTruthy();
  });

  it('renders correct reason badges for too_short and too_long', () => {
    const { rerender } = render(
      <MemoryRouter>
        <IrregularCycleAlert
          isIrregular={true}
          reason="too_short"
          message="A cycle shorter than 21 days is considered irregular."
        />
      </MemoryRouter>
    );
    expect(screen.getByText(/Short Cycle \(< 21d\)/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <IrregularCycleAlert
          isIrregular={true}
          reason="too_long"
          message="A cycle longer than 38 days is considered irregular."
        />
      </MemoryRouter>
    );
    expect(screen.getByText(/Long Cycle \(> 38d\)/i)).toBeTruthy();
  });

  it('toggles expandable educational guidance and links to Conditions Library & Insights/Report', () => {
    render(
      <MemoryRouter>
        <IrregularCycleAlert
          isIrregular={true}
          reason="high_variation"
          message="Cycle lengths vary by 9 days."
          variant="dashboard"
        />
      </MemoryRouter>
    );

    const toggleBtn = screen.getByRole('button', {
      name: /Why cycles fluctuate & helpful next steps/i,
    });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(/Occasional irregular cycles are common/i)).toBeNull();

    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/Occasional irregular cycles are common/i)).toBeTruthy();

    const guideLink = screen.getByRole('link', { name: /Irregular Periods Guide/i });
    expect(guideLink.getAttribute('href')).toBe('/conditions/irregular-periods');

    const insightsLink = screen.getByRole('link', { name: /Review Pattern Insights/i });
    expect(insightsLink.getAttribute('href')).toBe('/insights');
  });

  it('links to Doctor Report when variant is insights', () => {
    render(
      <MemoryRouter>
        <IrregularCycleAlert
          isIrregular={true}
          reason="too_long"
          message="A cycle longer than 38 days is considered irregular."
          variant="insights"
        />
      </MemoryRouter>
    );

    const reportLink = screen.getByRole('link', { name: /Open Doctor Report/i });
    expect(reportLink.getAttribute('href')).toBe('/report');
  });
});
