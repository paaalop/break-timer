export function formatTimeHHMM(time?: string | null): string {
  return time ? time.slice(0, 5) : '';
}

/** 직접 입력한 시간을 'HH:MM'으로 바꾼다. '17:30', '1730', '17' 형태를 받고, 아니면 null. */
export function parseTimeInput(text: string): string | null {
  const match = text.trim().match(/^(\d{1,2})(?::?(\d{2}))?$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
