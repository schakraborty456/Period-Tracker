import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import UpcomingDoctorVisitCard from './UpcomingDoctorVisitCard';

describe('UpcomingDoctorVisitCard (Task 6.6)', () => {
  const mockVisit = {
    id: 'visit-123',
    status: 'scheduled',
    date: '2026-04-15',
    time: '10:30 AM',
    doctorName: 'Dr. Sen',
    clinic: 'Care Hospital',
    reason: 'Annual cycle review',
    notes: 'Bring symptom report',
  };

  it('renders nothing when visit is null or not scheduled', () => {
    const { container: c1 } = render(
      <MemoryRouter>
        <UpcomingDoctorVisitCard visit={null} />
      </MemoryRouter>
    );
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(
      <MemoryRouter>
        <UpcomingDoctorVisitCard visit={{ ...mockVisit, status: 'completed' }} />
      </MemoryRouter>
    );
    expect(c2.firstChild).toBeNull();
  });

  it('renders doctor visit details, countdown, and checklist', () => {
    render(
      <MemoryRouter>
        <UpcomingDoctorVisitCard visit={mockVisit} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Upcoming Appointment/i)).toBeTruthy();
    expect(screen.getByText('Dr. Sen')).toBeTruthy();
    expect(screen.getByText(/2026-04-15/)).toBeTruthy();
    expect(screen.getByText(/10:30 AM/)).toBeTruthy();
    expect(screen.getByText('Care Hospital')).toBeTruthy();
    expect(screen.getByText('Annual cycle review')).toBeTruthy();
    expect(screen.getByText(/Doctor Report prepared with cycle metrics/i)).toBeTruthy();
  });

  it('provides calendar integration links for Google Calendar and .ics download', () => {
    render(
      <MemoryRouter>
        <UpcomingDoctorVisitCard visit={mockVisit} />
      </MemoryRouter>
    );

    const googleCalLink = screen.getByRole('link', {
      name: /Add appointment to Google Calendar/i,
    });
    expect(googleCalLink.getAttribute('href')).toContain('calendar.google.com/calendar/render');
    expect(googleCalLink.getAttribute('target')).toBe('_blank');
    expect(googleCalLink.getAttribute('rel')).toContain('noopener');

    const icsLink = screen.getByRole('link', {
      name: /Download iCalendar .ics file/i,
    });
    expect(icsLink.getAttribute('href')).toContain('data:text/calendar;charset=utf-8');
    expect(icsLink.getAttribute('download')).toBe('doctor-visit-2026-04-15.ics');
  });

  it('links to doctor report and triggers callbacks on edit and completion', () => {
    const handleEdit = vi.fn();
    const handleComplete = vi.fn();

    render(
      <MemoryRouter>
        <UpcomingDoctorVisitCard
          visit={mockVisit}
          onEdit={handleEdit}
          onComplete={handleComplete}
        />
      </MemoryRouter>
    );

    const reportLink = screen.getByRole('link', { name: /Print Report/i });
    expect(reportLink.getAttribute('href')).toBe('/report');

    const editButton = screen.getByRole('button', { name: /Edit/i });
    fireEvent.click(editButton);
    expect(handleEdit).toHaveBeenCalledWith(mockVisit);

    const completeButton = screen.getByRole('button', { name: /Mark Completed/i });
    fireEvent.click(completeButton);
    expect(handleComplete).toHaveBeenCalledWith(mockVisit);
  });
});
