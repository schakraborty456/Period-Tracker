import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import CycleCalendar from './CycleCalendar';

describe('CycleCalendar (Task 6.2)', () => {
  const periods = [
    { id: 'p1', startDate: '2026-03-01' },
  ];
  const dailyLogs = [
    {
      date: '2026-03-02',
      flow: 'heavy',
      mood: 'crampy',
      painScore: 6,
      waterGlasses: 7,
      symptoms: ['cramps'],
      notes: 'Used heating pad',
    },
  ];

  it('renders month header, weekday columns, and phase legend', () => {
    render(
      <MemoryRouter>
        <CycleCalendar
          periods={periods}
          dailyLogs={dailyLogs}
          initialDate="2026-03-15"
        />
      </MemoryRouter>
    );

    expect(screen.getByText('March 2026')).toBeTruthy();
    expect(screen.getByText('Sun')).toBeTruthy();
    expect(screen.getByText('Sat')).toBeTruthy();
    expect(screen.getByText('Menstrual')).toBeTruthy();
    expect(screen.getByText('Follicular')).toBeTruthy();
    expect(screen.getByText('Ovulation')).toBeTruthy();
    expect(screen.getByText('Luteal')).toBeTruthy();
    expect(screen.getByText('Predicted period')).toBeTruthy();
  });

  it('navigates between previous and next months', () => {
    render(
      <MemoryRouter>
        <CycleCalendar periods={periods} initialDate="2026-03-15" />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Previous month/i }));
    expect(screen.getByText('February 2026')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Next month/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next month/i }));
    expect(screen.getByText('April 2026')).toBeTruthy();
  });

  it('displays logged details when tapping a logged date and empty prompt when unlogged', () => {
    render(
      <MemoryRouter>
        <CycleCalendar
          periods={periods}
          dailyLogs={dailyLogs}
          initialDate="2026-03-10"
        />
      </MemoryRouter>
    );

    // Unlogged day initially
    expect(screen.getByText(/No daily log recorded for this date yet/i)).toBeTruthy();

    // Tap March 2 (logged day)
    fireEvent.click(screen.getByRole('button', { name: /2026-03-02/i }));
    expect(screen.getByText(/Heavy Flow/i)).toBeTruthy();
    expect(screen.getByText(/Pain: 6\/10/i)).toBeTruthy();
    expect(screen.getByText(/7 glasses/i)).toBeTruthy();
    expect(screen.getByText(/Used heating pad/i)).toBeTruthy();
  });
});
