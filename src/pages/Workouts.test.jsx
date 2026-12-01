import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Workouts from './Workouts';
import Tips from './Tips';

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    currentUser: { uid: 'user-1', email: 'test@example.com' },
  }),
}));

vi.mock('../services/firestore', () => ({
  getUserProfile: vi.fn().mockResolvedValue({
    avgCycleLength: 28,
    avgPeriodLength: 5,
    dietPreference: 'veg',
  }),
  getUserPeriods: vi.fn().mockResolvedValue([]),
}));

describe('Workouts & Tips Phase Yoga Integration (Task 6.7)', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders Phase Yoga & Breathwork Tips card on Workouts page and allows toggling', async () => {
    render(
      <MemoryRouter initialEntries={['/workouts']}>
        <Workouts />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Yoga & Breathwork Tips/i)).toBeTruthy();
    });

    expect(screen.getByText(/Child’s Pose \(Balasana\)/i)).toBeTruthy();
    expect(screen.getByText(/Slow 4–6 Belly Breathing/i)).toBeTruthy();

    const toggleBtn = screen.getByRole('button', { name: /Hide Tips/i });
    fireEvent.click(toggleBtn);
    expect(screen.queryByText(/Suggested Gentle Poses/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Show Tips/i }));
    expect(screen.getByText(/Suggested Gentle Poses/i)).toBeTruthy();
  });

  it('supports interactive Pose Timer inside Routine Player modal', async () => {
    render(
      <MemoryRouter initialEntries={['/workouts']}>
        <Workouts />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Yoga & Breathwork Tips/i)).toBeTruthy();
    });

    vi.useFakeTimers();

    const viewButtons = screen.getAllByRole('button', { name: /View Routine/i });
    fireEvent.click(viewButtons[0]);

    expect(screen.getByText('Pose Timer')).toBeTruthy();
    expect(screen.getByText('03:00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Start Timer/i }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('02:57')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset pose timer/i }));
    expect(screen.getByText('03:00')).toBeTruthy();
  });

  it('preselects phase from URL query param and shows yoga tips on Tips page', async () => {
    render(
      <MemoryRouter initialEntries={['/tips?phase=follicular']}>
        <Tips />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Movement & Yoga Tips for Follicular/i)).toBeTruthy();
    });

    expect(screen.getByText(/Recommended Intensity:/i)).toBeTruthy();
    expect(screen.getByText(/Surya Namaskar \(Gentle Sun Salutations\)/i)).toBeTruthy();
    expect(screen.getByText(/Energizing Even Breath/i)).toBeTruthy();
  });
});
