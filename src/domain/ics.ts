export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toIcsDate(dateISO: string): string {
  return dateISO.replace(/-/g, '');
}

function toIcsStamp(now: Date): string {
  return now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

export function buildReminderIcs(params: {
  uid: string;
  title: string;
  description: string;
  dateISO: string;
  alarmHoursBefore?: number;
  now?: Date;
}): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dateISO)) {
    throw new Error('Fecha de recordatorio inválida.');
  }
  const dt = toIcsDate(params.dateISO);
  const stamp = toIcsStamp(params.now ?? new Date());
  const alarmHours = Math.max(1, Math.min(168, Math.trunc(params.alarmHoursBefore ?? 24)));
  const uid = escapeIcsText(params.uid);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mili Mi Libretica//ES-VE',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}@mili-mi-libretica.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dt}`,
    `SUMMARY:${escapeIcsText(params.title)}`,
    `DESCRIPTION:${escapeIcsText(params.description)}`,
    'BEGIN:VALARM',
    `TRIGGER:-PT${alarmHours}H`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(params.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  return lines.join('\r\n');
}
