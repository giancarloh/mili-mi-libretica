import { METODOS_PAGO_LABELS, type Movimiento } from './models';

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function neutralizeCsvCell(value: string): string {
  const safe = FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function centavosToPlainDecimal(centavos: number): string {
  const abs = Math.abs(Math.round(centavos));
  const sign = centavos < 0 ? '-' : '';
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

function tasaToPlainDecimal(escala4: number): string {
  return `${Math.floor(escala4 / 10_000)}.${String(escala4 % 10_000).padStart(4, '0')}`;
}

export function movimientosToCsv(
  movimientos: readonly Movimiento[],
  categoriasById: ReadonlyMap<string, string>,
): string {
  const header = [
    'Fecha',
    'Tipo',
    'Categoria',
    'Metodo',
    'MontoOriginal',
    'MonedaOriginal',
    'TipoTasa',
    'TasaAplicada',
    'MontoUSD',
    'MontoBs',
    'Origen',
    'Nota',
  ].join(',');

  const rows = movimientos.map((m) =>
    [
      m.fecha,
      m.tipo,
      neutralizeCsvCell(categoriasById.get(m.categoria_id) ?? 'Sin categoría'),
      neutralizeCsvCell(METODOS_PAGO_LABELS[m.metodo_pago] ?? m.metodo_pago),
      centavosToPlainDecimal(m.monto_original_centavos),
      m.moneda_original,
      m.tipo_tasa,
      tasaToPlainDecimal(m.tasa_aplicada_escala4),
      centavosToPlainDecimal(m.monto_usd_centavos),
      centavosToPlainDecimal(m.monto_ves_centavos),
      m.origen_tipo,
      neutralizeCsvCell(m.nota),
    ].join(','),
  );

  return [header, ...rows].join('\r\n');
}
