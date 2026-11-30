/**
 * calendarHelpers.js - Doctor visit calendar integration (Task 6.6).
 *
 * Generates direct Google Calendar web links and standard iCalendar (.ics) files
 * to allow users to sync upcoming medical consultations to their personal calendars.
 */

/**
 * Builds a direct Google Calendar event creation URL.
 *
 * @param {object} visit - Doctor visit record
 * @param {string} visit.date - Date in YYYY-MM-DD format
 * @param {string} [visit.time] - Appointment time (e.g. '10:00 AM')
 * @param {string} [visit.doctorName] - Doctor or specialist name
 * @param {string} [visit.clinic] - Clinic or hospital location
 * @param {string} [visit.reason] - Purpose of visit
 * @param {string} [visit.notes] - Personal preparation notes
 * @returns {string} URL string for Google Calendar template
 */
export function getGoogleCalendarUrl(visit) {
  if (!visit || !visit.date) return '#';

  const cleanDate = visit.date.replace(/-/g, '');
  const title = encodeURIComponent(
    `Doctor Appointment: ${visit.doctorName || 'Gynecologist'}`
  );

  const notesText = visit.notes ? `\nNotes: ${visit.notes}` : '';
  const reasonText = visit.reason ? `Reason: ${visit.reason}\n` : '';
  const details = encodeURIComponent(
    `${reasonText}${notesText}\n\nGenerated via Antigravity Period Tracker.`
  );

  const location = encodeURIComponent(visit.clinic || '');

  // Default to 10:00 AM - 11:00 AM UTC window if specific hour parsing is unavailable
  const dates = `${cleanDate}T100000Z/${cleanDate}T110000Z`;

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=${location}`;
}

/**
 * Generates an RFC 5545 compliant iCalendar (.ics) file string.
 *
 * @param {object} visit - Doctor visit record
 * @returns {string} iCalendar file contents
 */
export function generateIcsContent(visit) {
  if (!visit || !visit.date) return '';

  const cleanDate = visit.date.replace(/-/g, '');
  const summary = `Doctor Appointment: ${visit.doctorName || 'Gynecologist'}`;
  const description = [
    visit.reason ? `Reason: ${visit.reason}` : '',
    visit.notes ? `Notes: ${visit.notes}` : '',
    'Generated via Antigravity Period Tracker',
  ]
    .filter(Boolean)
    .join('\\n');

  const location = visit.clinic || '';
  const uid = `visit-${visit.id || cleanDate}-${Date.now()}@periodtracker.local`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Period Tracker//Doctor Visit Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${cleanDate}T100000Z`,
    `DTSTART:${cleanDate}T100000Z`,
    `DTEND:${cleanDate}T110000Z`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    location ? `LOCATION:${location}` : '',
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

/**
 * Generates a data URI for instant download of an .ics calendar file.
 *
 * @param {object} visit - Doctor visit record
 * @returns {string} Data URI string
 */
export function getIcsDataUri(visit) {
  const ics = generateIcsContent(visit);
  if (!ics) return '#';
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}
