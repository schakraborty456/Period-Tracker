import { describe, it, expect } from 'vitest';
import {
  getGoogleCalendarUrl,
  generateIcsContent,
  getIcsDataUri,
} from './calendarHelpers';

describe('calendarHelpers (Task 6.6)', () => {
  const sampleVisit = {
    id: 'visit-123',
    date: '2026-12-15',
    time: '10:00 AM',
    doctorName: 'Dr. Sen',
    clinic: 'Care Women Clinic, Kolkata',
    reason: 'Follow-up on cycle irregularity and cramps',
    notes: 'Bring printed Doctor Report',
  };

  it('generates a valid Google Calendar URL containing event parameters', () => {
    const url = getGoogleCalendarUrl(sampleVisit);
    expect(url).toContain('https://calendar.google.com/calendar/render?action=TEMPLATE');
    expect(url).toContain(encodeURIComponent('Doctor Appointment: Dr. Sen'));
    expect(url).toContain('20261215T100000Z');
    expect(url).toContain(encodeURIComponent('Care Women Clinic, Kolkata'));
    expect(url).toContain(encodeURIComponent('Follow-up on cycle irregularity and cramps'));
  });

  it('returns "#" for missing or invalid visit dates in getGoogleCalendarUrl', () => {
    expect(getGoogleCalendarUrl(null)).toBe('#');
    expect(getGoogleCalendarUrl({})).toBe('#');
    expect(getGoogleCalendarUrl({ doctorName: 'Dr. Roy' })).toBe('#');
  });

  it('generates standard RFC 5545 iCalendar (.ics) string', () => {
    const ics = generateIcsContent(sampleVisit);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('VERSION:2.0');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:Doctor Appointment: Dr. Sen');
    expect(ics).toContain('LOCATION:Care Women Clinic, Kolkata');
    expect(ics).toContain('DTSTART:20261215T100000Z');
    expect(ics).toContain('END:VEVENT');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('generates an encoded .ics data URI for download', () => {
    const dataUri = getIcsDataUri(sampleVisit);
    expect(dataUri.startsWith('data:text/calendar;charset=utf-8,')).toBe(true);
    expect(dataUri).toContain(encodeURIComponent('BEGIN:VCALENDAR'));
    expect(dataUri).toContain(encodeURIComponent('Dr. Sen'));
  });

  it('returns empty string and "#" for missing visit data in .ics helpers', () => {
    expect(generateIcsContent(null)).toBe('');
    expect(getIcsDataUri(null)).toBe('#');
  });
});
