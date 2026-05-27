export const VALID_HOURS = [8, 9, 10, 11, 13];
export const INTERVIEW_MIN_DATE = '2026-05-19';
export const INTERVIEW_MAX_DATE = '2026-07-23';

export function buildInterviewValue(date: string, hour: number): string {
  return `${date}T${String(hour).padStart(2, '0')}:30`;
}

export function validateInterviewTime(value: string, minDate = INTERVIEW_MIN_DATE, maxDate = INTERVIEW_MAX_DATE): string | null {
  if (!value) return null;
  const [datePart, timePart] = value.split("T");
  if (!timePart) return "تاريخ غير صالح.";

  // Validate date range
  if (datePart < minDate || datePart > maxDate) {
    return "يرجى اختيار موعد ضمن فترة المقابلات المتاحة.";
  }

  // Validate hour
  const [h] = timePart.split(':').map(Number);
  if (!VALID_HOURS.includes(h)) return 'يجب اختيار ساعة صحيحة (08:30 — 12:30 أو 13:30 — 14:30).';
  return null;
}

export function slotLabel(hour: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hour)}:30 — ${pad(hour + 1)}:30`;
}
