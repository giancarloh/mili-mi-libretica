import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  diffDaysISO,
  getCycleForDate,
  getDaysInMonth,
  resolveFixedDueDatesInCycle,
  shiftCycle,
} from '../../src/domain/cycles';

describe('budget cycles (RD-08)', () => {
  it('calculates days in leap and non-leap February', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2027, 2)).toBe(28);
    expect(getDaysInMonth(2026, 12)).toBe(31);
  });

  it('computes biweekly cycles accurately', () => {
    const q2 = getCycleForDate('2026-12-27', 'QUINCENAL', 1);
    expect(q2.inicio).toBe('2026-12-16');
    expect(q2.fin).toBe('2026-12-31');
    expect(q2.clave).toBe('2026-12-Q2');

    const prev = shiftCycle(q2, -1, 'QUINCENAL', 1);
    expect(prev.inicio).toBe('2026-12-01');
    expect(prev.fin).toBe('2026-12-15');
    expect(prev.clave).toBe('2026-12-Q1');

    const next = shiftCycle(q2, 1, 'QUINCENAL', 1);
    expect(next.inicio).toBe('2027-01-01');
    expect(next.fin).toBe('2027-01-15');
  });

  it('computes monthly cutoff cycles across February without skipping or overlapping days', () => {
    const c1 = getCycleForDate('2027-02-10', 'MENSUAL_CORTE', 28);
    expect(c1.inicio).toBe('2027-01-28');
    expect(c1.fin).toBe('2027-02-27');

    const c2 = shiftCycle(c1, 1, 'MENSUAL_CORTE', 28);
    expect(c2.inicio).toBe('2027-02-28');
    expect(c2.fin).toBe('2027-03-27');
    expect(diffDaysISO(c1.fin, c2.inicio)).toBe(1);

    const leap = getCycleForDate('2024-02-29', 'MENSUAL_CORTE', 28);
    expect(leap.inicio).toBe('2024-02-28');
    expect(leap.fin).toBe('2024-03-27');
  });

  it('computes monthly calendar cycles and clamps fixed due day 31 in February', () => {
    const feb2027 = getCycleForDate('2027-02-15', 'MENSUAL_CALENDARIO', 1);
    expect(feb2027.inicio).toBe('2027-02-01');
    expect(feb2027.fin).toBe('2027-02-28');
    expect(resolveFixedDueDatesInCycle(feb2027, 31, 'MENSUAL')).toEqual(['2027-02-28']);

    const feb2024 = getCycleForDate('2024-02-15', 'MENSUAL_CALENDARIO', 1);
    expect(resolveFixedDueDatesInCycle(feb2024, 31, 'MENSUAL')).toEqual(['2024-02-29']);

    const q1 = getCycleForDate('2026-12-05', 'QUINCENAL', 1);
    expect(resolveFixedDueDatesInCycle(q1, 10, 'MENSUAL')).toEqual(['2026-12-10']);
    expect(resolveFixedDueDatesInCycle(q1, 20, 'MENSUAL')).toEqual([]);
    expect(resolveFixedDueDatesInCycle(q1, 10, 'QUINCENAL')).toEqual(['2026-12-10']);
  });

  it('adds and diffs ISO dates safely', () => {
    expect(addDaysISO('2026-12-27', 14)).toBe('2027-01-10');
    expect(addDaysISO('2024-02-28', 1)).toBe('2024-02-29');
    expect(diffDaysISO('2026-12-26', '2026-12-27')).toBe(1);
  });
});
