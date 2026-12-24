/**
 * Reliable date/time utilities for Attendance & Leave calculations.
 * Handles both 12-hour ("09:15 AM", "05:30 PM") and 24-hour ("09:15", "17:30") formats.
 */

const TIME_24_REGEX = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const TIME_12_REGEX = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\s*(AM|PM)$/i;

/**
 * Parses a time string in 12-hour or 24-hour format into total minutes since midnight.
 * Returns null if invalid.
 */
function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();

  const match12 = trimmed.match(TIME_12_REGEX);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const meridiem = match12[4].toUpperCase();

    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'AM') {
      if (hours === 12) hours = 0;
    } else {
      if (hours !== 12) hours += 12;
    }
    return hours * 60 + minutes;
  }

  const match24 = trimmed.match(TIME_24_REGEX);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = parseInt(match24[2], 10);
    return hours * 60 + minutes;
  }

  return null;
}

/**
 * Formats a Date object or valid time string to consistent 12-hour format ("09:15 AM").
 */
function formatTime12(input) {
  if (!input) return '';
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return '';
    return input.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }
  const mins = parseTimeToMinutes(String(input));
  if (mins === null) return String(input).trim();
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const meridiem = h24 >= 12 ? 'PM' : 'AM';
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${meridiem}`;
}

/**
 * Formats a time string into 24-hour "HH:MM" for HTML time inputs.
 */
function formatTime24(input) {
  const mins = parseTimeToMinutes(String(input || ''));
  if (mins === null) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Calculates working hours between checkIn and checkOut.
 * Prefers exact Date timestamps when both are provided, otherwise parses time strings accurately (AM/PM safe).
 * Returns { hours: number, error: string|null }.
 */
function calculateWorkHours(checkIn, checkOut, checkInAt = null, checkOutAt = null) {
  if (checkInAt && checkOutAt) {
    const start = new Date(checkInAt);
    const end = new Date(checkOutAt);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      const diffMs = end.getTime() - start.getTime();
      if (diffMs < 0) {
        return { hours: 0, error: 'Check-out time must be after check-in time' };
      }
      return { hours: Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100, error: null };
    }
  }

  const inMins = parseTimeToMinutes(checkIn);
  const outMins = parseTimeToMinutes(checkOut);

  if (inMins === null) {
    return { hours: 0, error: 'Invalid check-in time format' };
  }
  if (outMins === null) {
    return { hours: 0, error: 'Invalid check-out time format' };
  }
  if (outMins < inMins) {
    return { hours: 0, error: 'Check-out time must be after check-in time' };
  }

  const hours = Math.round(((outMins - inMins) / 60) * 100) / 100;
  return { hours, error: null };
}

/**
 * Parses a date input ("YYYY-MM-DD" or ISO string or Date) to local start-of-day Date.
 */
function parseDateStart(input) {
  if (!input) return null;
  if (typeof input === 'string') {
    const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      return new Date(parseInt(match[1], 10), parseInt(match[2], 10) - 1, parseInt(match[3], 10), 0, 0, 0, 0);
    }
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Parses a date input ("YYYY-MM-DD" or ISO string or Date) to local end-of-day Date.
 */
function parseDateEnd(input) {
  const start = parseDateStart(input);
  if (!start) return null;
  start.setHours(23, 59, 59, 999);
  return start;
}

/**
 * Combines a base date with a time string ("09:15 AM" or "17:30") into a Date object.
 */
function combineDateAndTime(baseDate, timeStr) {
  const start = parseDateStart(baseDate);
  const mins = parseTimeToMinutes(timeStr);
  if (!start || mins === null) return null;
  start.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return start;
}

/**
 * Returns { start, end } for a given month (1-12) and year.
 */
function getMonthBounds(year, month) {
  const y = parseInt(year, 10);
  const m = parseInt(month, 10);
  if (Number.isNaN(y) || Number.isNaN(m) || m < 1 || m > 12) return null;
  return {
    start: new Date(y, m - 1, 1, 0, 0, 0, 0),
    end: new Date(y, m, 0, 23, 59, 59, 999)
  };
}

module.exports = {
  parseTimeToMinutes,
  formatTime12,
  formatTime24,
  calculateWorkHours,
  parseDateStart,
  parseDateEnd,
  combineDateAndTime,
  getMonthBounds
};
