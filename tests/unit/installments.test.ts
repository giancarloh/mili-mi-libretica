import { describe, expect, it } from 'vitest';
import { buildInstallmentSchedule } from '../../src/domain/installments';

describe('installment schedules (RD-04 Cashea)', () => {
  it('generates 3 equal biweekly installments after initial payment', () => {
    const plan = buildInstallmentSchedule({
      monto_total_centavos: 10000,
      monto_inicial_centavos: 4000,
      cantidad_cuotas: 3,
      frecuencia_dias: 14,
      fecha_compra: '2026-12-27',
    });
    expect(plan).toEqual([
      { numero: 1, fecha_vencimiento: '2027-01-10', monto_centavos: 2000 },
      { numero: 2, fecha_vencimiento: '2027-01-24', monto_centavos: 2000 },
      { numero: 3, fecha_vencimiento: '2027-02-07', monto_centavos: 2000 },
    ]);
  });

  it('places remainder cents in the last installment so totals match exactly', () => {
    const plan = buildInstallmentSchedule({
      monto_total_centavos: 10000,
      monto_inicial_centavos: 0,
      cantidad_cuotas: 3,
      frecuencia_dias: 14,
      fecha_compra: '2026-12-27',
    });
    expect(plan.map((p) => p.monto_centavos)).toEqual([3333, 3333, 3334]);
    expect(plan.reduce((sum, p) => sum + p.monto_centavos, 0)).toBe(10000);
  });

  it('rejects invalid totals, initial >= total, and out-of-range counts', () => {
    expect(() =>
      buildInstallmentSchedule({
        monto_total_centavos: 10000,
        monto_inicial_centavos: 10000,
        cantidad_cuotas: 3,
        frecuencia_dias: 14,
        fecha_compra: '2026-12-27',
      }),
    ).toThrow();
    expect(() =>
      buildInstallmentSchedule({
        monto_total_centavos: 10000,
        monto_inicial_centavos: 1000,
        cantidad_cuotas: 0,
        frecuencia_dias: 14,
        fecha_compra: '2026-12-27',
      }),
    ).toThrow();
    expect(() =>
      buildInstallmentSchedule({
        monto_total_centavos: 10000,
        monto_inicial_centavos: 1000,
        cantidad_cuotas: 25,
        frecuencia_dias: 14,
        fecha_compra: '2026-12-27',
      }),
    ).toThrow();
  });
});
