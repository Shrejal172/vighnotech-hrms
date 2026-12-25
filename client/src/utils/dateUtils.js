export function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function formatDateTime(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Converts a Date or date string to YYYY-MM-DD in local time for HTML date inputs.
 */
export function toDateInputValue(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Converts 12-hour ("09:15 AM", "05:30 PM") or 24-hour ("17:30") string to "HH:MM" for <input type="time">.
 */
export function timeToInputValue(timeStr) {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  const match12 = trimmed.match(/^(\d{1,2}):([0-5]\d)(?::\d{2})?\s*(AM|PM)$/i);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = match12[2];
    const mer = match12[3].toUpperCase();
    if (mer === 'AM' && h === 12) h = 0;
    else if (mer === 'PM' && h !== 12) h += 12;
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  const match24 = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d)/);
  if (match24) {
    return `${String(match24[1]).padStart(2, '0')}:${match24[2]}`;
  }
  return '';
}

/**
 * Formats decimal work hours (e.g. 10.03) into "Xh YYm" format (e.g. "10h 02m").
 * Returns "-" for missing or invalid values.
 */
export function formatWorkHours(decimalHours) {
  if (decimalHours === null || decimalHours === undefined || decimalHours === '') {
    return '-';
  }
  const num = Number(decimalHours);
  if (Number.isNaN(num) || num < 0) return '-';
  const totalMinutes = Math.round(num * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

/**
 * Extracts filename from Content-Disposition header safely.
 */
export function parseDispositionFilename(header, fallback = 'document.pdf') {
  if (!header) return fallback;
  const utfMatch = header.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utfMatch) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      return utfMatch[1];
    }
  }
  const match = header.match(/filename="?([^";\n]+)"?/i);
  return match ? match[1] : fallback;
}

/**
 * Triggers a browser download for a Blob response and cleans up the object URL.
 */
export function triggerBlobDownload(response, fallbackName = 'document.pdf') {
  const filename = parseDispositionFilename(
    response.headers?.['content-disposition'],
    fallbackName
  );
  const blob = new Blob([response.data], { type: response.headers?.['content-type'] || 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

/**
 * Extracts a human-readable error message from an Axios error (including blob error responses).
 */
export async function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      // fall through
    }
  }
  if (data?.message) return data.message;
  if (error?.message) return error.message;
  return fallback;
}
