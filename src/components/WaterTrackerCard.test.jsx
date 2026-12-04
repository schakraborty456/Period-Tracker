import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { formatLocalDate } from '../utils/dateHelpers';
import { WATER_GOAL_GLASSES } from '../data/symptoms';
import WaterTrackerCard from './WaterTrackerCard';

function createMemoryStorage() {
  let store = {};
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, val) => {
      store[key] = String(val);
    },
    clear: () => {
      store = {};
    },
  };
}

describe('WaterTrackerCard (Task 6.7)', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('renders current glasses, volume, progress bar, and phase tip', () => {
    render(
      <WaterTrackerCard
        glasses={4}
        phase="menstrual"
        onChange={vi.fn()}
      />
    );

    expect(WATER_GOAL_GLASSES).toBe(8);
    expect(screen.getByText('4 / 8 glasses')).toBeTruthy();
    expect(screen.getByText('Today 4 of 8 glasses')).toBeTruthy();
    expect(screen.getByText('1.0 L (1000 ml)')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('4');
    expect(screen.getByText('Warm Hydration During Bleeding')).toBeTruthy();
    expect(screen.getByText('Needs expert review')).toBeTruthy();
  });

  it('calls onChange and onQuickSave when incrementing, decrementing, or adding 500ml bottle', () => {
    const handleChange = vi.fn();
    const handleQuickSave = vi.fn();

    render(
      <WaterTrackerCard
        glasses={3}
        onChange={handleChange}
        onQuickSave={handleQuickSave}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Increase water/i }));
    expect(handleChange).toHaveBeenLastCalledWith(4);
    expect(handleQuickSave).toHaveBeenLastCalledWith(4);

    fireEvent.click(screen.getByRole('button', { name: /\+500ml Bottle/i }));
    expect(handleChange).toHaveBeenLastCalledWith(5);
    expect(handleQuickSave).toHaveBeenLastCalledWith(5);

    fireEvent.click(screen.getByRole('button', { name: /Decrease water/i }));
    expect(handleChange).toHaveBeenLastCalledWith(2);

    fireEvent.click(screen.getByRole('button', { name: /Reset water intake/i }));
    expect(handleChange).toHaveBeenLastCalledWith(0);
  });

  it('allows switching daily water goal presets and updates progress display', () => {
    render(<WaterTrackerCard glasses={6} onChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Adjust daily water goal/i }));
    fireEvent.click(screen.getByRole('button', { name: /10/ }));

    expect(screen.getByText('6 / 10 glasses')).toBeTruthy();
    expect(screen.getByText('60%')).toBeTruthy();
  });

  it('celebrates goal reached and displays 7-day weekly stats when logs are provided', () => {
    const recentLogs = [
      { date: formatLocalDate(new Date()), waterGlasses: 8 },
    ];

    render(
      <WaterTrackerCard
        glasses={8}
        recentLogs={recentLogs}
        showWeeklyStats={true}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByText(/Daily hydration goal reached!/i)).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
  });

  it('displays error message alert when quick-save fails', () => {
    render(
      <WaterTrackerCard
        glasses={2}
        error="Unable to save water intake right now."
        onChange={vi.fn()}
      />
    );

    expect(screen.getByRole('alert').textContent).toContain(
      'Unable to save water intake right now.'
    );
  });
});
