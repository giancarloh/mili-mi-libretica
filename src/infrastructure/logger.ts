export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export interface LogEntry {
  ts: string;
  level: LogLevel;
  event: string;
  correlation_id: string;
  meta: Record<string, string | number | boolean>;
}

const MAX_LOG_ENTRIES = 200;
const PII_KEY_RE = /monto|nota|contraparte|concepto|password|token|secret|cookie|email/i;
const buffer: LogEntry[] = [];

function makeCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 8);
  }
  return String(Date.now());
}

export function logEvent(
  level: LogLevel,
  event: string,
  meta: Record<string, string | number | boolean> = {},
): LogEntry {
  const safeMeta: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (!PII_KEY_RE.test(key)) {
      safeMeta[key] = value;
    }
  }
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    level,
    event,
    correlation_id: makeCorrelationId(),
    meta: safeMeta,
  };
  buffer.push(entry);
  if (buffer.length > MAX_LOG_ENTRIES) {
    buffer.shift();
  }
  if (level === 'ERROR') {
    console.error(JSON.stringify(entry));
  } else if (level === 'WARN') {
    console.warn(JSON.stringify(entry));
  }
  return entry;
}

export function getRecentLogs(): LogEntry[] {
  return [...buffer];
}

export function clearLogs(): void {
  buffer.length = 0;
}
