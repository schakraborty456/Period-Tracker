import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import CycleLengthChart from './CycleLengthChart';

describe('CycleLengthChart (Task 6.2)', () => {
  it('renders inviting empty state when fewer than 2 periods exist', () => {
    render(
      <MemoryRouter>
        <CycleLengthChart periods={[{ startDate: '2026-03-01' }]} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Record at least/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Log Period Dates/i })).toBeTruthy();
  });

  it('renders SVG cycle length chart and summary statistics for multiple periods', () => {
    const periods = [
      { startDate: '2026-01-01' },
      { startDate: '2026-01-29' }, // 28 days
      { startDate: '2026-03-10' }, // 40 days (Long)
      { startDate: '2026-04-06' }, // 27 days
    ];

    render(
      <MemoryRouter>
        <CycleLengthChart periods={periods} />
      </MemoryRouter>
    );

    const chart = screen.getByRole('img', {
      name: /Cycle length graph showing 3 completed cycles/i,
    });
    expect(chart).toBeTruthy();
    expect(screen.getByText('28d')).toBeTruthy();
    expect(screen.getByText('40d')).toBeTruthy();
    expect(screen.getByText('27d')).toBeTruthy();
    expect(screen.getByText('Avg: 32d')).toBeTruthy();
    expect(screen.getByText('27 days')).toBeTruthy();
    expect(screen.getByText('40 days')).toBeTruthy();
  });
});
