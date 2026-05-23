/**
 * Validates an interview datetime string from a datetime-local input.
 * Returns an error message (Arabic) or null if valid.
 */
export function validateInterviewTime(value: string): string | null {
  if (!value) return null;
  const dt = new Date(value);
  if (isNaN(dt.getTime())) return 'تاريخ غير صالح.';

  // Extract hours and minutes from the local-time string (browser doesn't add timezone)
  const [, timePart] = value.split('T');
  if (!timePart) return 'تاريخ غير صالح.';
  const [h, m] = timePart.split(':').map(Number);
  const totalMins = h * 60 + m;
  const minMins = 8 * 60 + 30;   // 08:30
  const maxMins = 12 * 60 + 30;  // 12:30

  if (totalMins < minMins || totalMins > maxMins) {
    return 'يجب أن يكون موعد المقابلة بين 08:30 و 12:30.';
  }
  return null;
}

/**
 * Rounds a datetime-local string down to the nearest half-hour label for display.
 * e.g. "2026-05-23T09:47" → "09:30 – 10:30"
 */
export function slotLabel(value: string): string {
  if (!value) return '';
  const [, timePart] = value.split('T');
  if (!timePart) return '';
  const [h] = timePart.split(':').map(Number);
  const nextH = h + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:00 – ${pad(nextH)}:00`;
}
