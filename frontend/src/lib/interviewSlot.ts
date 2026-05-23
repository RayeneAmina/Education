export const VALID_HOURS = [8, 9, 10, 11];

export function buildInterviewValue(date: string, hour: number): string {
  return `${date}T${String(hour).padStart(2, '0')}:30`;
}

export function validateInterviewTime(value: string): string | null {
  if (!value) return null;
  const [, timePart] = value.split('T');
  if (!timePart) return 'تاريخ غير صالح.';
  const [h] = timePart.split(':').map(Number);
  if (!VALID_HOURS.includes(h)) return 'يجب اختيار ساعة صحيحة (08:30 — 12:30).';
  return null;
}

export function slotLabel(hour: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hour)}:30 — ${pad(hour + 1)}:30`;
}
