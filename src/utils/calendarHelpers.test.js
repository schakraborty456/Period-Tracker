import { describe, it, expect } from 'vitest';
import {
  getGoogleCalendarUrl,
  generateIcsContent,
  getIcsDataUri,
} from './calendarHelpers';

describe('calendarHelpers (Task 6.6 / Privacy Phase A)', () => {
  const sensitiveVisit = {
    id: 'visit-123',
    date: '2026-12-15',
    time: '02:30 PM',
    doctorName: 'Dr. Sen (Gynecologist)',
    clinic: 'Care Clinic, Kolkata',
    reason: 'Follow-up on cycle irregularity, PCOS risk flag, and cramps',
    notes: 'Bring printed Doctor Report and severe pain symptom log',
    checklist: ['Bring symptom dates', 'Ask about anemia test'],
    symptoms: ['heavy bleeding', 'cramps'],
    riskFlags: ['pcos_possible'],
  };

  it('generates Google Calendar URL with ONLY neutral title ("Doctor visit"), date/time, and place', () => {
    const url = getGoogleCalendarUrl(sensitiveVisit);
    expect(url).toContain('https://calendar.google.com/calendar/render?action=TEMPLATE');
    expect(url).toContain(`text=${encodeURIComponent('Doctor visit')}`);
    expect(url).toContain('dates=20261215T143000/20261215T153000');
    expect(url).toContain(`location=${encodeURIComponent('Care Clinic, Kolkata')}`);

    // Strictly excludes details/notes/checklist/symptoms/risk flags/health text/specialty
    const decoded = decodeURIComponent(url);
    expect(decoded).not.toContain('details=');
    expect(decoded).not.toContain('Gynecologist');
    expect(decoded).not.toContain('Dr. Sen');
    expect(decoded).not.toContain('irregularity');
    expect(decoded).not.toContain('cramps');
    expect(decoded).not.toContain('PCOS');
    expect(decoded).not.toContain('pcos_possible');
    expect(decoded).not.toContain('Doctor Report');
    expect(decoded).not.toContain('anemia');
    expect(decoded).not.toContain('Period Tracker');
  });

  it('omits location in Google Calendar URL and .ics when place is not entered', () => {
    const minimalVisit = { date: '2026-12-15', time: '09:00 AM' };
    const url = getGoogleCalendarUrl(minimalVisit);
    expect(url).not.toContain('location=');

    const ics = generateIcsContent(minimalVisit);
    expect(ics).not.toContain('LOCATION:');
    expect(ics).toContain('DTSTART:20261215T090000');
    expect(ics).toContain('DTEND:20261215T100000');
  });

  it('returns "#" for missing or invalid visit dates in getGoogleCalendarUrl', () => {
    expect(getGoogleCalendarUrl(null)).toBe('#');
    expect(getGoogleCalendarUrl({})).toBe('#');
    expect(getGoogleCalendarUrl({ doctorName: 'Dr. Roy' })).toBe('#');
  });

  it('generates standard RFC 5545 iCalendar (.ics) string without notes, checklist, symptoms, or health text', () => {
    const ics = generateIcsContent(sensitiveVisit);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('VERSION:2.0');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:Doctor visit');
    expect(ics).toContain('LOCATION:Care Clinic, Kolkata');
    expect(ics).toContain('DTSTART:20261215T143000');
    expect(ics).toContain('DTEND:20261215T153000');
    expect(ics).toContain('END:VEVENT');
    expect(ics).toContain('END:VCALENDAR');

    expect(ics).not.toContain('DESCRIPTION:');
    expect(ics).not.toContain('Gynecologist');
    expect(ics).not.toContain('Dr. Sen');
    expect(ics).not.toContain('irregularity');
    expect(ics).not.toContain('cramps');
    expect(ics).not.toContain('PCOS');
    expect(ics).not.toContain('pcos_possible');
    expect(ics).not.toContain('Doctor Report');
    expect(ics).not.toContain('anemia');
    expect(ics).not.toContain('Period Tracker');
    expect(ics).not.toContain('periodtracker');
  });

  it('generates an encoded .ics data URI for download without health data', () => {
    const dataUri = getIcsDataUri(sensitiveVisit);
    expect(dataUri.startsWith('data:text/calendar;charset=utf-8,')).toBe(true);
    const decoded = decodeURIComponent(dataUri);
    expect(decoded).toContain('SUMMARY:Doctor visit');
    expect(decoded).not.toContain('cramps');
    expect(decoded).not.toContain('Doctor Report');
  });

  it('returns empty string and "#" for missing visit data in .ics helpers', () => {
    expect(generateIcsContent(null)).toBe('');
    expect(getIcsDataUri(null)).toBe('#');
  });
});
