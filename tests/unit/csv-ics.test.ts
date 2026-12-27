import { describe, expect, it } from 'vitest';
import { movimientosToCsv, neutralizeCsvCell } from '../../src/domain/csv';
import { buildReminderIcs, escapeIcsText } from '../../src/domain/ics';
import type { Movimiento } from '../../src/domain/models';

describe('safe CSV export (RD-10, NFR-13, T-03)', () => {
  it('neutralizes formula injection prefixes and escapes quotes', () => {
    expect(neutralizeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(neutralizeCsvCell('+cmd|calc')).toBe(`"'+cmd|calc"`);
    expect(neutralizeCsvCell('-10')).toBe(`"'-10"`);
    expect(neutralizeCsvCell('@foo')).toBe(`"'@foo"`);
    expect(neutralizeCsvCell('\t=x')).toBe(`"'\t=x"`);
    expect(neutralizeCsvCell('\r=y')).toBe(`"'\r=y"`);
    expect(neutralizeCsvCell('Pan "canilla"')).toBe('"Pan ""canilla"""');
  });

  it('serializes movimientos with clear Spanish headers', () => {
    const mov: Movimiento = {
      id: 'm1',
      tipo: 'GASTO',
      fecha: '2026-12-27',
      categoria_id: 'cat-1',
      metodo_pago: 'PAGO_MOVIL',
      monto_original_centavos: 125000,
      moneda_original: 'VES',
      tipo_tasa: 'BCV',
      tasa_aplicada_escala4: 500000,
      monto_ves_centavos: 125000,
      monto_usd_centavos: 2500,
      nota: '=SUM(A1:A2)',
      origen_tipo: 'MANUAL',
      origen_id: null,
      creado_en: '2026-12-27T12:00:00.000Z',
      actualizado_en: '2026-12-27T12:00:00.000Z',
    };
    const csv = movimientosToCsv([mov], new Map([['cat-1', 'Mercado']]));
    const lines = csv.split('\r\n');
    expect(lines[0]).toContain('Fecha,Tipo,Categoria,Metodo');
    expect(lines[1]).toContain('2026-12-27');
    expect(lines[1]).toContain(`"'=SUM(A1:A2)"`);
    expect(lines[1]).toContain('50.0000');
  });
});

describe('RFC 5545 ICS generator (US-15, T-04)', () => {
  it('escapes CRLF and special delimiters to prevent header injection', () => {
    expect(escapeIcsText('Line1\r\nATTACK:1;a,b\\c')).toBe('Line1\\nATTACK:1\\;a\\,b\\\\c');
    const ics = buildReminderIcs({
      uid: 'cuota-1',
      title: 'Cuota Cashea\r\nX-EVIL:1',
      description: 'Pagar $20,00',
      dateISO: '2027-01-10',
      alarmHoursBefore: 24,
    });
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270110\r\n');
    expect(ics).toContain('SUMMARY:Cuota Cashea\\nX-EVIL:1\r\n');
    expect(ics).not.toContain('\r\nX-EVIL:1');
    expect(ics).toContain('BEGIN:VALARM\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
  });
});
