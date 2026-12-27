import type { FrecuenciaFijo, ModalidadCiclo } from './models';

export interface CicloInfo {
  clave: string;
  inicio: string; // YYYY-MM-DD
  fin: string; // YYYY-MM-DD
  etiqueta: string;
}

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

const MESES_LARGOS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseISO(dateISO: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
  if (!match) throw new Error(`Fecha ISO inválida: ${dateISO}`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > getDaysInMonth(y, m)) {
    throw new Error(`Fecha calendario inválida: ${dateISO}`);
  }
  return { y, m, d };
}

function toISO(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function isValidIsoDate(dateISO: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return m >= 1 && m <= 12 && d >= 1 && d <= getDaysInMonth(y, m);
}

export function todayLocalISO(now: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(now);
}

export function formatDateEsVE(dateISO: string): string {
  const { y, m, d } = parseISO(dateISO);
  return `${pad2(d)}/${pad2(m)}/${y}`;
}

export function getDaysInMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

export function addDaysISO(dateISO: string, days: number): string {
  const { y, m, d } = parseISO(dateISO);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diffDaysISO(fromISO: string, toISOValue: string): number {
  const a = parseISO(fromISO);
  const b = parseISO(toISOValue);
  const msA = Date.UTC(a.y, a.m - 1, a.d);
  const msB = Date.UTC(b.y, b.m - 1, b.d);
  return Math.round((msB - msA) / 86_400_000);
}

function shiftYearMonth(y: number, m: number, deltaMonths: number): { y: number; m: number } {
  const total = y * 12 + (m - 1) + deltaMonths;
  return { y: Math.floor(total / 12), m: (total % 12) + 1 };
}

export function getCycleForDate(
  dateISO: string,
  modalidad: ModalidadCiclo,
  diaCorte: number,
): CicloInfo {
  const { y, m, d } = parseISO(dateISO);
  const safeCutoff = Math.min(28, Math.max(1, Math.trunc(diaCorte)));

  if (modalidad === 'QUINCENAL') {
    if (d <= 15) {
      return {
        clave: `${y}-${pad2(m)}-Q1`,
        inicio: toISO(y, m, 1),
        fin: toISO(y, m, 15),
        etiqueta: `Quincena: 1–15 ${MESES_CORTOS[m - 1]} ${y}`,
      };
    }
    const lastDay = getDaysInMonth(y, m);
    return {
      clave: `${y}-${pad2(m)}-Q2`,
      inicio: toISO(y, m, 16),
      fin: toISO(y, m, lastDay),
      etiqueta: `Quincena: 16–${lastDay} ${MESES_CORTOS[m - 1]} ${y}`,
    };
  }

  if (modalidad === 'MENSUAL_CORTE') {
    const startYM = d >= safeCutoff ? { y, m } : shiftYearMonth(y, m, -1);
    const nextYM = shiftYearMonth(startYM.y, startYM.m, 1);
    const inicio = toISO(startYM.y, startYM.m, safeCutoff);
    const fin = addDaysISO(toISO(nextYM.y, nextYM.m, safeCutoff), -1);
    const endParsed = parseISO(fin);
    return {
      clave: `${startYM.y}-${pad2(startYM.m)}-C${pad2(safeCutoff)}`,
      inicio,
      fin,
      etiqueta: `${safeCutoff} ${MESES_CORTOS[startYM.m - 1]} – ${endParsed.d} ${MESES_CORTOS[endParsed.m - 1]} ${endParsed.y}`,
    };
  }

  const lastDay = getDaysInMonth(y, m);
  return {
    clave: `${y}-${pad2(m)}-M`,
    inicio: toISO(y, m, 1),
    fin: toISO(y, m, lastDay),
    etiqueta: `${MESES_LARGOS[m - 1]} ${y}`,
  };
}

export function shiftCycle(
  ciclo: CicloInfo,
  delta: -1 | 1,
  modalidad: ModalidadCiclo,
  diaCorte: number,
): CicloInfo {
  const anchor = delta === -1 ? addDaysISO(ciclo.inicio, -1) : addDaysISO(ciclo.fin, 1);
  return getCycleForDate(anchor, modalidad, diaCorte);
}

export function resolveFixedDueDatesInCycle(
  ciclo: CicloInfo,
  diaVencimiento: number,
  frecuencia: FrecuenciaFijo,
): string[] {
  const safeDay = Math.min(31, Math.max(1, Math.trunc(diaVencimiento)));
  const start = parseISO(ciclo.inicio);
  const end = parseISO(ciclo.fin);
  const candidates: string[] = [];

  let cursor = { y: start.y, m: start.m };
  while (cursor.y < end.y || (cursor.y === end.y && cursor.m <= end.m)) {
    const days = getDaysInMonth(cursor.y, cursor.m);
    const day = Math.min(safeDay, days);
    const candidate = toISO(cursor.y, cursor.m, day);
    if (candidate >= ciclo.inicio && candidate <= ciclo.fin) {
      candidates.push(candidate);
    }
    if (frecuencia === 'QUINCENAL') {
      const altDay =
        safeDay >= 29
          ? 15
          : safeDay <= 15
            ? Math.min(safeDay + 15, days)
            : Math.max(1, safeDay - 15);
      const alt = toISO(cursor.y, cursor.m, altDay);
      if (alt >= ciclo.inicio && alt <= ciclo.fin && !candidates.includes(alt)) {
        candidates.push(alt);
      }
    }
    cursor = shiftYearMonth(cursor.y, cursor.m, 1);
  }

  return candidates.sort();
}
