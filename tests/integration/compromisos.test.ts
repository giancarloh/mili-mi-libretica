import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type MiliDB } from '../../src/infrastructure/db';
import { ensureInitialSeed } from '../../src/infrastructure/seed';
import { saveTasaManual } from '../../src/application/tasas';
import { getCycleForDate } from '../../src/domain/cycles';
import {
  confirmarGastoFijo,
  createCompraEnCuotas,
  createDeuda,
  createGastoFijo,
  ensureInstanciasFijosForCiclo,
  omitirInstanciaGastoFijo,
  pagarCuota,
  registrarAbonoDeuda,
} from '../../src/application/compromisos';
import { createMovimiento } from '../../src/application/movimientos';
import {
  getAlertasVencimiento,
  getCicloResumen,
  setPresupuestoGlobal,
  setTopeCategoria,
} from '../../src/application/resumen';

describe('compromisos, resumen & RD-03..RD-06', () => {
  let db: MiliDB;

  beforeEach(async () => {
    db = createDb(`mili-comp-${crypto.randomUUID()}`);
    await ensureInitialSeed(db);
    await saveTasaManual(db, 'BCV', 500000);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('generates fixed expense instances idempotently even under concurrent calls (Review Focus #4)', async () => {
    const fijo = await createGastoFijo(db, {
      concepto: 'Internet Fibra',
      categoria_id: 'cat-servicios',
      dia_vencimiento: 29,
      frecuencia: 'MENSUAL',
      monto_estimado_centavos: 150000,
      moneda_estimada: 'VES',
      metodo_pago_sugerido: 'PAGO_MOVIL',
    });
    const ciclo = getCycleForDate('2026-12-27', 'QUINCENAL', 1);
    await Promise.all([
      ensureInstanciasFijosForCiclo(db, ciclo),
      ensureInstanciasFijosForCiclo(db, ciclo),
      ensureInstanciasFijosForCiclo(db, ciclo),
    ]);
    const instancias = await db.instancias_gastos_fijos
      .where('gasto_fijo_id')
      .equals(fijo.id)
      .toArray();
    expect(instancias).toHaveLength(1);
    expect(instancias[0]!.estado).toBe('POR_CONFIRMAR');

    const mov = await confirmarGastoFijo(db, instancias[0]!.id, {
      fecha: '2026-12-29',
      monto_original_centavos: 168000,
      moneda_original: 'VES',
      tipo_tasa: 'BCV',
      metodo_pago: 'PAGO_MOVIL',
    });
    expect(mov.monto_original_centavos).toBe(168000);
    expect((await db.instancias_gastos_fijos.get(instancias[0]!.id))?.estado).toBe('PAGADO');
  });

  it('omits fixed instance without creating a movement', async () => {
    const fijo = await createGastoFijo(db, {
      concepto: 'Condominio',
      categoria_id: 'cat-servicios',
      dia_vencimiento: 20,
      frecuencia: 'MENSUAL',
      monto_estimado_centavos: 2000,
      moneda_estimada: 'USD',
      metodo_pago_sugerido: 'EFECTIVO_USD',
    });
    const ciclo = getCycleForDate('2026-12-27', 'QUINCENAL', 1);
    await ensureInstanciasFijosForCiclo(db, ciclo);
    const inst = (await db.instancias_gastos_fijos.where('gasto_fijo_id').equals(fijo.id).first())!;
    await omitirInstanciaGastoFijo(db, inst.id);
    expect((await db.instancias_gastos_fijos.get(inst.id))?.estado).toBe('OMITIDO');
    expect(await db.movimientos.count()).toBe(0);
  });

  it('prevents double-paying a quota', async () => {
    const plan = await createCompraEnCuotas(db, {
      concepto: 'Licuadora',
      categoria_id: 'cat-hogar',
      fecha_compra: '2026-12-27',
      moneda_anclaje: 'USD',
      monto_total_centavos: 10000,
      monto_inicial_centavos: 4000,
      cantidad_cuotas: 3,
      frecuencia_dias: 14,
      tipo_tasa_inicial: 'BCV',
    });
    const first = plan.cuotas[0]!;
    await pagarCuota(db, first.id, {
      fecha: '2027-01-10',
      moneda_pagada: 'USD',
      monto_pagado_centavos: 2000,
      tipo_tasa: 'BCV',
      metodo_pago: 'EFECTIVO_USD',
    });
    await expect(
      pagarCuota(db, first.id, {
        fecha: '2027-01-10',
        moneda_pagada: 'USD',
        monto_pagado_centavos: 2000,
        tipo_tasa: 'BCV',
        metodo_pago: 'EFECTIVO_USD',
      }),
    ).rejects.toThrow(/pagada/i);
  });

  it('handles debt 0.01 rounding closure tolerance and rejects larger overpayment (RD-06)', async () => {
    const d = await createDeuda(db, {
      direccion: 'ME_DEBEN',
      contraparte: 'Vecina Maria',
      concepto: 'Prestamo',
      moneda_anclaje: 'USD',
      monto_original_centavos: 1000,
      fecha_objetivo: '2026-12-29',
    });
    await expect(
      registrarAbonoDeuda(db, d.id, {
        fecha: '2026-12-27',
        monto_pagado_centavos: 1500,
        moneda_pagada: 'USD',
        tipo_tasa: 'BCV',
        metodo_pago: 'EFECTIVO_USD',
      }),
    ).rejects.toThrow(/saldo/i);

    // 500.50 Bs at 50.0000 = 10.01 USD (0.01 tolerance closes debt cleanly to 0.00!)
    const paid = await registrarAbonoDeuda(db, d.id, {
      fecha: '2026-12-27',
      monto_pagado_centavos: 50050,
      moneda_pagada: 'VES',
      tipo_tasa: 'BCV',
      metodo_pago: 'PAGO_MOVIL',
    });
    expect(paid.deuda.saldo_pendiente_centavos).toBe(0);
    expect(paid.deuda.estado).toBe('SALDADA');
    expect(paid.movimiento.tipo).toBe('INGRESO');
  });

  it('separates paid movements from pending commitments and computes budget statuses (RD-03, US-08, US-14)', async () => {
    const ciclo = getCycleForDate('2026-12-27', 'QUINCENAL', 1);
    await createMovimiento(db, {
      tipo: 'INGRESO',
      fecha: '2026-12-20',
      categoria_id: 'cat-remesa',
      metodo_pago: 'ZELLE_TRANSFERENCIA',
      monto_original_centavos: 30000,
      moneda_original: 'USD',
      tipo_tasa: 'BCV',
      nota: '',
    });
    await createMovimiento(db, {
      tipo: 'GASTO',
      fecha: '2026-12-21',
      categoria_id: 'cat-mercado',
      metodo_pago: 'PAGO_MOVIL',
      monto_original_centavos: 16500,
      moneda_original: 'USD',
      tipo_tasa: 'BCV',
      nota: '',
    });
    await createGastoFijo(db, {
      concepto: 'Gas',
      categoria_id: 'cat-servicios',
      dia_vencimiento: 29,
      frecuencia: 'MENSUAL',
      monto_estimado_centavos: 1500,
      moneda_estimada: 'USD',
      metodo_pago_sugerido: 'EFECTIVO_USD',
    });
    await createDeuda(db, {
      direccion: 'DEBO',
      contraparte: 'Bodega',
      concepto: 'Queso',
      moneda_anclaje: 'USD',
      monto_original_centavos: 1000,
      fecha_objetivo: '2026-12-26',
    });
    await setPresupuestoGlobal(db, ciclo.clave, 25000, 'USD');
    await setTopeCategoria(db, ciclo.clave, 'cat-mercado', 20000, 'USD');

    const resumen = await getCicloResumen(db, ciclo, 'USD');
    expect(resumen.ingresos_centavos).toBe(30000);
    expect(resumen.gastos_centavos).toBe(16500);
    expect(resumen.disponible_actual_centavos).toBe(13500);
    expect(resumen.pendientes_ciclo_centavos).toBe(1500);
    expect(resumen.disponible_tras_pendientes_centavos).toBe(12000);
    expect(resumen.topes[0]?.estado).toBe('CERCA_LIMITE');

    const alertas = await getAlertasVencimiento(db, '2026-12-27', 3);
    expect(alertas.vencidos).toHaveLength(1);
    expect(alertas.proximos).toHaveLength(1);
  });

  it('generates both occurrences of a QUINCENAL fixed expense in a monthly cycle and alerts across month boundaries', async () => {
    const fijo = await createGastoFijo(db, {
      concepto: 'Mercado quincenal',
      categoria_id: 'cat-mercado',
      dia_vencimiento: 10,
      frecuencia: 'QUINCENAL',
      monto_estimado_centavos: 5000,
      moneda_estimada: 'USD',
      metodo_pago_sugerido: 'PAGO_MOVIL',
    });
    const febMonthly = getCycleForDate('2027-02-15', 'MENSUAL_CALENDARIO', 1);
    await ensureInstanciasFijosForCiclo(db, febMonthly);
    const insts = await db.instancias_gastos_fijos.where('gasto_fijo_id').equals(fijo.id).toArray();
    expect(insts.map((i) => i.fecha_vencimiento).sort()).toEqual(['2027-02-10', '2027-02-25']);

    // Cross-month upcoming alert (Dec 30 looking 3 days ahead to Jan 1)
    await createGastoFijo(db, {
      concepto: 'Alquiler',
      categoria_id: 'cat-servicios',
      dia_vencimiento: 1,
      frecuencia: 'MENSUAL',
      monto_estimado_centavos: 10000,
      moneda_estimada: 'USD',
      metodo_pago_sugerido: 'EFECTIVO_USD',
    });
    const alertas = await getAlertasVencimiento(db, '2026-12-30', 3);
    expect(
      alertas.proximos.some((a) => a.titulo === 'Alquiler' && a.fecha_vencimiento === '2027-01-01'),
    ).toBe(true);
  });
});
