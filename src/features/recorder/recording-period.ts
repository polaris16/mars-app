import { RECORDING_HISTORY_TIME_ZONE } from '@/services/recordingService';
import type { RecordingPeriod } from '@/types/recording';

export function recordingInPeriod(value: string | null | undefined, period: RecordingPeriod) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RECORDING_HISTORY_TIME_ZONE, year: 'numeric', month: 'numeric',
  }).formatToParts(date);
  const year = Number(parts.find(part => part.type === 'year')?.value);
  const month = Number(parts.find(part => part.type === 'month')?.value);
  return year === period.year && (period.month == null || month === period.month);
}

export function parseRecordingPeriod(year: unknown, month: unknown): RecordingPeriod | undefined {
  if (typeof year !== 'string' || !/^\d{4}$/.test(year)) return;
  if (month == null) return { year: Number(year) };
  if (typeof month !== 'string' || !/^\d{1,2}$/.test(month)) return;
  const value = Number(month);
  if (value >= 1 && value <= 12) return { year: Number(year), month: value };
}
