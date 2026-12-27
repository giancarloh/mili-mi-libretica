import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type MiliDB } from '../../src/infrastructure/db';
import { ensureInitialSeed } from '../../src/infrastructure/seed';
import { saveTasaManual, fetchBcvProposal, listHistorialTasas } from '../../src/application/tasas';
import { createCategoria, toggleArchivarCategoria } from '../../src/application/categorias';
import {
  createMovimiento,
  deleteMovimiento,
  updateMovimiento,
} from '../../src/application/movimientos';
import {
  createCompraEnCuotas,
  createDeuda,
  pagarCuota,
  registrarAbonoDeuda,
} from '../../src/application/compromisos';

describe('rates, categories, movements & atomic reversal (US-01..US-06, RD-01, RD-07)', () => {
  let db: MiliDB;

  beforeEach(async () => {
    db = createDb(`mili-mov-${crypto.randomUUID()}`);
    await ensureInitialSeed(db);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('freezes historical rate when active rate changes later (RD-01)', async () => {
    await saveTasaManual(db, 'BCV', 500000);
    const mov = await createMovimiento(db, {
      tipo: 'GASTO',
      fecha: '2026-12-27',
      categoria_id: 'cat-mercado',
      metodo_pago: 'PAGO_MOVIL',
      monto_original_centavos: 125000,
      moneda_original: 'VES',
      tipo_tasa: 'BCV',
      nota: 'Arroz y pasta',
    });
    expect(mov.monto_usd_centavos).toBe(2500);
    expect(mov.tasa_aplicada_escala4).toBe(500000);

    await saveTasaManual(db, 'BCV', 600000);
    const after = await db.movimientos.get(mov.id);
    expect(after?.tasa_aplicada_escala4).toBe(500000);
    expect(after?.monto_usd_centavos).toBe(2500);
    const hist = await listHistorialTasas(db);
    expect(hist.length).toBe(2);
  });

  it('flags >20% rate jumps from external provider', async () => {
    await saveTasaManual(db, 'BCV', 500000);
    const prop = await fetchBcvProposal(db, {
      fetchOficialBcv: async () => ({
        valor_escala4: 650000,
        fuente_fecha: '2026-12-27T12:00:00Z',
      }),
    });
    expect(prop.requiere_confirmacion_brusca).toBe(true);
    expect(prop.variacion_pct).toBeCloseTo(30, 1);
  });

  it('rejects movement creation when no active rate exists for selected type', async () => {
    await expect(
      createMovimiento(db, {
        tipo: 'GASTO',
        fecha: '2026-12-27',
        categoria_id: 'cat-mercado',
        metodo_pago: 'PAGO_MOVIL',
        monto_original_centavos: 10000,
        moneda_original: 'VES',
        tipo_tasa: 'BCV',
        nota: '',
      }),
    ).rejects.toThrow(/tasa/i);
  });

  it('rejects duplicate category names (case-insensitive) and archives without losing history', async () => {
    await expect(
      createCategoria(db, { nombre: '  mercado / alimentos ', tipo: 'GASTO' }),
    ).rejects.toThrow();
    const custom = await createCategoria(db, { nombre: 'Mascotas', tipo: 'GASTO' });
    await toggleArchivarCategoria(db, custom.id, true);
    const reloaded = await db.categorias.get(custom.id);
    expect(reloaded?.archivada).toBe(true);
  });

  it('reverts quota and debt payment atomically using frozen equivalent (Review Focus #5)', async () => {
    await saveTasaManual(db, 'BCV', 500000);
    const plan = await createCompraEnCuotas(db, {
      concepto: 'Zapatos',
      categoria_id: 'cat-otros-gastos',
      fecha_compra: '2026-12-27',
      moneda_anclaje: 'USD',
      monto_total_centavos: 10000,
      monto_inicial_centavos: 4000,
      cantidad_cuotas: 3,
      frecuencia_dias: 14,
      tipo_tasa_inicial: 'BCV',
    });
    const movCuota = await pagarCuota(db, plan.cuotas[0]!.id, {
      fecha: '2027-01-10',
      moneda_pagada: 'VES',
      monto_pagado_centavos: 100000,
      tipo_tasa: 'BCV',
      metodo_pago: 'PAGO_MOVIL',
    });
    const delCuota = await deleteMovimiento(db, movCuota.id);
    expect(delCuota.reverted).toBe('CUOTA');
    expect((await db.cuotas.get(plan.cuotas[0]!.id))?.estado).toBe('PENDIENTE');

    const deuda = await createDeuda(db, {
      direccion: 'DEBO',
      contraparte: 'Bodega La Esquina',
      concepto: 'Fiado semanal',
      moneda_anclaje: 'USD',
      monto_original_centavos: 3000,
      fecha_objetivo: null,
    });
    const abonoRes = await registrarAbonoDeuda(db, deuda.id, {
      fecha: '2026-12-27',
      monto_pagado_centavos: 50000,
      moneda_pagada: 'VES',
      tipo_tasa: 'BCV',
      metodo_pago: 'PAGO_MOVIL',
    });
    expect(abonoRes.deuda.saldo_pendiente_centavos).toBe(2000);

    // Rate jumps from 50 to 100 before deletion!
    await saveTasaManual(db, 'BCV', 1000000);
    await expect(
      updateMovimiento(db, abonoRes.movimiento.id, { monto_original_centavos: 60000 }),
    ).rejects.toThrow(/revi[eé]rt/i);
    const rev = await deleteMovimiento(db, abonoRes.movimiento.id);
    expect(rev.reverted).toBe('ABONO_DEUDA');

    const deudaAfter = await db.deudas_fiado.get(deuda.id);
    expect(deudaAfter?.saldo_pendiente_centavos).toBe(3000);
    expect(deudaAfter?.estado).toBe('PENDIENTE');
  });
});
