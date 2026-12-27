import { describe, expect, it } from 'vitest';
import {
  MAX_BACKUP_BYTES,
  migrateBackup,
  parseAndValidateBackup,
  validateDolarApiResponse,
} from '../../src/domain/validation';
import type { RespaldoJSON } from '../../src/domain/models';

function makeValidBackup(): RespaldoJSON {
  return {
    app: 'mili-mi-libretica',
    schema_version: '1.0.0',
    exported_at: '2026-12-27T12:00:00.000Z',
    data: {
      configuracion_app: {
        id: 'default',
        moneda_referencia: 'USD',
        tipo_tasa_defecto: 'BCV',
        modalidad_ciclo: 'QUINCENAL',
        dia_corte: 1,
        modo_discreto: false,
        umbral_dias_respaldo: 7,
        aviso_vencimiento_dias: 3,
        ultima_exportacion_en: null,
        actualizada_en: '2026-12-27T12:00:00.000Z',
      },
      tasas_activas: [
        {
          tipo: 'BCV',
          valor_escala4: 500000,
          origen: 'MANUAL',
          fuente_fecha: null,
          actualizada_en: '2026-12-27T12:00:00.000Z',
        },
      ],
      historial_tasas: [],
      categorias: [
        {
          id: 'cat-mercado',
          nombre: 'Mercado',
          tipo: 'GASTO',
          es_sistema: true,
          archivada: false,
          orden: 1,
        },
      ],
      presupuestos_ciclo: [],
      topes_categoria: [],
      movimientos: [
        {
          id: 'mov-1',
          tipo: 'GASTO',
          fecha: '2026-12-27',
          categoria_id: 'cat-mercado',
          metodo_pago: 'PAGO_MOVIL',
          monto_original_centavos: 125000,
          moneda_original: 'VES',
          tipo_tasa: 'BCV',
          tasa_aplicada_escala4: 500000,
          monto_ves_centavos: 125000,
          monto_usd_centavos: 2500,
          nota: 'Harina PAN y queso',
          origen_tipo: 'MANUAL',
          origen_id: null,
          creado_en: '2026-12-27T12:00:00.000Z',
          actualizado_en: '2026-12-27T12:00:00.000Z',
        },
      ],
      gastos_fijos: [],
      instancias_gastos_fijos: [],
      compras_cuotas: [],
      cuotas: [],
      deudas_fiado: [],
      abonos_deuda: [],
    },
  };
}

describe('strict boundary validation (NFR-14, NFR-21, T-01)', () => {
  it('accepts a valid RespaldoJSON v1.0.0 and passes migration', () => {
    const raw = JSON.stringify(makeValidBackup());
    const parsed = parseAndValidateBackup(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const migrated = migrateBackup(parsed.value);
      expect(migrated.ok).toBe(true);
    }
  });

  it('rejects prototype pollution keys in raw JSON', () => {
    const poisoned = '{"__proto__":{"polluted":true},"app":"mili-mi-libretica"}';
    expect(parseAndValidateBackup(poisoned).ok).toBe(false);
    const ctorPoison = JSON.stringify({ ...makeValidBackup(), constructor: { x: 1 } });
    expect(parseAndValidateBackup(ctorPoison).ok).toBe(false);
  });

  it('rejects extra unknown fields, negative amounts, broken FKs, oversized files, and future major versions', () => {
    const extra = { ...makeValidBackup(), extra: 123 };
    expect(parseAndValidateBackup(JSON.stringify(extra)).ok).toBe(false);

    const neg = makeValidBackup();
    neg.data.movimientos[0]!.monto_original_centavos = -10;
    expect(parseAndValidateBackup(JSON.stringify(neg)).ok).toBe(false);

    const brokenFk = makeValidBackup();
    brokenFk.data.movimientos[0]!.categoria_id = 'cat-inexistente';
    expect(parseAndValidateBackup(JSON.stringify(brokenFk)).ok).toBe(false);

    expect(parseAndValidateBackup('{}', MAX_BACKUP_BYTES + 1).ok).toBe(false);

    const future = makeValidBackup();
    future.schema_version = '2.0.0';
    expect(migrateBackup(future).ok).toBe(false);
  });

  it('validates DolarApi responses safely treating null as missing data', () => {
    expect(
      validateDolarApiResponse({
        fuente: 'oficial',
        nombre: 'Oficial',
        compra: null,
        venta: null,
        promedio: 53.125,
        fechaActualizacion: '2026-12-27T12:00:00Z',
        moneda: 'USD',
      }),
    ).toEqual({
      ok: true,
      value: { valor_escala4: 531250, fuente_fecha: '2026-12-27T12:00:00Z' },
    });

    expect(
      validateDolarApiResponse({
        fuente: 'oficial',
        nombre: 'Oficial',
        promedio: null,
        venta: 54.0,
        fechaActualizacion: '2026-12-27T12:00:00Z',
      }),
    ).toEqual({
      ok: true,
      value: { valor_escala4: 540000, fuente_fecha: '2026-12-27T12:00:00Z' },
    });

    expect(
      validateDolarApiResponse({
        fuente: 'oficial',
        nombre: 'Oficial',
        promedio: 0,
        venta: null,
        fechaActualizacion: '2026-12-27T12:00:00Z',
      }).ok,
    ).toBe(false);

    expect(validateDolarApiResponse(null).ok).toBe(false);
  });
});
