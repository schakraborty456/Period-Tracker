/**
 * calendarHelpers.js - Privacy-safe Doctor visit calendar integration (Task 6.6 / Phase A).
 *
 * Generates direct Google Calendar web links and standard iCalendar (.ics) files
 * containing ONLY:
 * - Neutral title ("Doctor visit")
 * - Appointment date and time
 * - Place name (`clinic`) if entered
 *
 * Strictly excludes notes, checklist items, doctor specialty, symptoms, risk flags,
 * reason for visit, or any health/tracker text.
 */

const NEUTRAL_EVENT_TITLE = 'Doctor visit';

function padTwo(num) {
  return String(num).padStart(2, '0');
}

/**
 * Parses an optional appointment time string (e.g., "10:00 AM", "02:30 PM", "14:15")
 * into start/end { hours, minutes } within the same local day (1-hour duration).
 * Defaults to 10:00–11:00 if missing or unrecognized.
 *
 * @param {string} [timeStr]
 * @returns {{ start: string, end: string }} HHMMSS strings
 */
function parseTimeWindow(timeStr) {
  let hours = 10;
  let minutes = 0;

  if (typeof timeStr === 'string' && timeStr.trim()) {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (match) {
      let parsedH = Number(match[1]);
      const parsedM = Number(match[2]);
      const meridiem = match[3] ? match[3].toUpperCase() : null;

      if (meridiem === 'PM' && parsedH < 12) parsedH += 12;
      if (meridiem === 'AM' && parsedH === 12) parsedH = 0;

      if (parsedH >= 0 && parsedH <= 23 && parsedM >= 0 && parsedM <= 59) {
        hours = parsedH;
        minutes = parsedM;
      }
    }
  }

  const endHours = hours < 23 ? hours + 1 : 23;
  const endMinutes = hours < 23 ? minutes : 59;

  return {
    start: `${padTwo(hours)}${padTwo(minutes)}00`,
    end: `${padTwo(endHours)}${padTwo(endMinutes)}00`,
  };
}

/**
 * Builds a privacy-safe Google Calendar event creation URL.
 *
 * @param {object} visit - Doctor visit record
 * @param {string} visit.date - Date in YYYY-MM-DD format
 * @param {string} [visit.time] - Appointment time (e.g. '10:30 AM')
 * @param {string} [visit.clinic] - Clinic or place name
 * @returns {string} URL string for Google Calendar template
 */
export function getGoogleCalendarUrl(visit) {
  if (!visit || !visit.date) return '#';

  const cleanDate = String(visit.date).replace(/-/g, '');
  const { start, end } = parseTimeWindow(visit.time);
  const title = encodeURIComponent(NEUTRAL_EVENT_TITLE);
  const dates = `${cleanDate}T${start}/${cleanDate}T${end}`;
  const trimmedLocation = typeof visit.clinic === 'string' ? visit.clinic.trim() : '';

  const locationParam = trimmedLocation
    ? `&location=${encodeURIComponent(trimmedLocation)}`
    : '';

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}${locationParam}`;
}

/**
 * Generates an RFC 5545 compliant iCalendar (.ics) file string containing
 * only neutral title, date/time, and optional place name.
 *
 * @param {object} visit - Doctor visit record
 * @returns {string} iCalendar file contents
 */
export function generateIcsContent(visit) {
  if (!visit || !visit.date) return '';

  const cleanDate = String(visit.date).replace(/-/g, '');
  const { start, end } = parseTimeWindow(visit.time);
  const location = typeof visit.clinic === 'string' ? visit.clinic.trim() : '';
  const uid = `visit-${cleanDate}-${start}@calendar.local`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Calendar Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${cleanDate}T${start}`,
    `DTSTART:${cleanDate}T${start}`,
    `DTEND:${cleanDate}T${end}`,
    `SUMMARY:${NEUTRAL_EVENT_TITLE}`,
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
