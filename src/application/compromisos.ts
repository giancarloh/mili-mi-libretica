import { resolveFixedDueDatesInCycle, type CicloInfo } from '../domain/cycles';
import { buildInstallmentSchedule } from '../domain/installments';
import type {
  AbonoDeuda,
  CompraEnCuotas,
  Cuota,
  DeudaFiado,
  DireccionDeuda,
  FrecuenciaFijo,
  GastoFijoRecurrente,
  MetodoPago,
  Moneda,
  Movimiento,
  TipoTasa,
} from '../domain/models';
import {
  calcularEquivalentes,
  convertUsdToVesCentavos,
  convertVesToUsdCentavos,
} from '../domain/money';
import type { MiliDB } from '../infrastructure/db';
import { generateId } from './ids';

async function resolveTasa(db: MiliDB, tipo: TipoTasa, override?: number): Promise<number> {
  if (override !== undefined) {
    if (!Number.isInteger(override) || override <= 0)
      throw new Error('La tasa debe ser mayor a 0.');
    return override;
  }
  const active = await db.tasas_activas.get(tipo);
  if (!active) {
    throw new Error(`Define primero la tasa ${tipo === 'BCV' ? 'BCV' : 'Personalizada'}.`);
  }
  return active.valor_escala4;
}

export async function createGastoFijo(
  db: MiliDB,
  input: {
    concepto: string;
    categoria_id: string;
    dia_vencimiento: number;
    frecuencia: FrecuenciaFijo;
    monto_estimado_centavos: number;
    moneda_estimada: Moneda;
    metodo_pago_sugerido: MetodoPago;
  },
): Promise<GastoFijoRecurrente> {
  const concepto = input.concepto.trim().slice(0, 80);
  if (!concepto) throw new Error('El concepto del gasto fijo es obligatorio.');
  if (!Number.isInteger(input.monto_estimado_centavos) || input.monto_estimado_centavos <= 0) {
    throw new Error('Ingresa un monto estimado mayor a 0.');
  }
  const dia = Math.min(31, Math.max(1, Math.trunc(input.dia_vencimiento)));
  const fijo: GastoFijoRecurrente = {
    id: generateId(),
    concepto,
    categoria_id: input.categoria_id,
    dia_vencimiento: dia,
    frecuencia: input.frecuencia,
    monto_estimado_centavos: input.monto_estimado_centavos,
    moneda_estimada: input.moneda_estimada,
    metodo_pago_sugerido: input.metodo_pago_sugerido,
    activo: true,
    creado_en: new Date().toISOString(),
  };
  await db.gastos_fijos.add(fijo);
  return fijo;
}

export async function toggleGastoFijoActivo(
  db: MiliDB,
  id: string,
  activo: boolean,
): Promise<void> {
  const current = await db.gastos_fijos.get(id);
  if (!current) throw new Error('Gasto fijo no encontrado.');
  await db.gastos_fijos.put({ ...current, activo });
}

export async function deleteGastoFijo(db: MiliDB, id: string): Promise<void> {
  await db.transaction('rw', db.gastos_fijos, db.instancias_gastos_fijos, async () => {
    const allInst = await db.instancias_gastos_fijos.where('gasto_fijo_id').equals(id).toArray();
    const hasHistory = allInst.some((i) => i.estado !== 'POR_CONFIRMAR');
    if (hasHistory) {
      throw new Error(
        'Este gasto fijo tiene historial pagado u omitido. Desactívalo en lugar de eliminarlo para conservar los respaldos íntegros.',
      );
    }
    await db.instancias_gastos_fijos.bulkDelete(allInst.map((i) => i.id));
    await db.gastos_fijos.delete(id);
  });
}

export async function ensureInstanciasFijosForCiclo(db: MiliDB, ciclo: CicloInfo): Promise<void> {
  const activos = await db.gastos_fijos.filter((f) => f.activo).toArray();
  for (const fijo of activos) {
    const dates = resolveFixedDueDatesInCycle(ciclo, fijo.dia_vencimiento, fijo.frecuencia);
    for (const dueDate of dates) {
      try {
        await db.transaction('rw', db.instancias_gastos_fijos, async () => {
          const exists = await db.instancias_gastos_fijos
            .where('[gasto_fijo_id+fecha_vencimiento]')
            .equals([fijo.id, dueDate])
            .first();
          if (!exists) {
            await db.instancias_gastos_fijos.add({
              id: generateId(),
              gasto_fijo_id: fijo.id,
              ciclo_clave: ciclo.clave,
              fecha_vencimiento: dueDate,
              estado: 'POR_CONFIRMAR',
              movimiento_id: null,
            });
          }
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'ConstraintError') {
          continue; // Concurrent generation hit compound unique index — idempotent!
        }
        throw err;
      }
    }
  }
}

export async function confirmarGastoFijo(
  db: MiliDB,
  instanciaId: string,
  input: {
    fecha: string;
    monto_original_centavos: number;
    moneda_original: Moneda;
    tipo_tasa: TipoTasa;
    tasa_override_escala4?: number;
    metodo_pago: MetodoPago;
    nota?: string;
  },
): Promise<Movimiento> {
  if (!Number.isInteger(input.monto_original_centavos) || input.monto_original_centavos <= 0) {
    throw new Error('Ingresa un monto válido mayor a 0.');
  }
  const tasa = await resolveTasa(db, input.tipo_tasa, input.tasa_override_escala4);
  const eq = calcularEquivalentes(input.monto_original_centavos, input.moneda_original, tasa);
  const now = new Date().toISOString();

  return await db.transaction(
    'rw',
    db.instancias_gastos_fijos,
    db.gastos_fijos,
    db.movimientos,
    async () => {
      const inst = await db.instancias_gastos_fijos.get(instanciaId);
      if (!inst) throw new Error('Instancia de gasto fijo no encontrada.');
      if (inst.estado === 'PAGADO')
        throw new Error('Este gasto fijo ya fue confirmado como pagado.');
      const fijo = await db.gastos_fijos.get(inst.gasto_fijo_id);
      const mov: Movimiento = {
        id: generateId(),
        tipo: 'GASTO',
        fecha: input.fecha,
        categoria_id: fijo?.categoria_id ?? 'cat-servicios',
        metodo_pago: input.metodo_pago,
        monto_original_centavos: input.monto_original_centavos,
        moneda_original: input.moneda_original,
        tipo_tasa: input.tipo_tasa,
        tasa_aplicada_escala4: tasa,
        monto_ves_centavos: eq.monto_ves_centavos,
        monto_usd_centavos: eq.monto_usd_centavos,
        nota: (input.nota?.trim() || fijo?.concepto || 'Gasto fijo').slice(0, 240),
        origen_tipo: 'GASTO_FIJO',
        origen_id: inst.id,
        creado_en: now,
        actualizado_en: now,
      };
      await db.movimientos.add(mov);
      await db.instancias_gastos_fijos.put({
        ...inst,
        estado: 'PAGADO',
        movimiento_id: mov.id,
      });
      return mov;
    },
  );
}

export async function omitirInstanciaGastoFijo(db: MiliDB, instanciaId: string): Promise<void> {
  const inst = await db.instancias_gastos_fijos.get(instanciaId);
  if (!inst) throw new Error('Gasto fijo no encontrado.');
  if (inst.estado === 'PAGADO') throw new Error('No puedes omitir un gasto fijo ya pagado.');
  await db.instancias_gastos_fijos.put({ ...inst, estado: 'OMITIDO' });
}

export async function reactivarInstanciaGastoFijo(db: MiliDB, instanciaId: string): Promise<void> {
  const inst = await db.instancias_gastos_fijos.get(instanciaId);
  if (!inst) throw new Error('Gasto fijo no encontrado.');
  if (inst.estado === 'PAGADO') throw new Error('Este gasto ya está pagado.');
  await db.instancias_gastos_fijos.put({ ...inst, estado: 'POR_CONFIRMAR' });
}

export async function createCompraEnCuotas(
  db: MiliDB,
  input: {
    concepto: string;
    categoria_id: string;
    fecha_compra: string;
    moneda_anclaje: Moneda;
    monto_total_centavos: number;
    monto_inicial_centavos: number;
    cantidad_cuotas: number;
    frecuencia_dias: number;
    tipo_tasa_inicial: TipoTasa;
    tasa_override_escala4?: number;
  },
): Promise<{ compra: CompraEnCuotas; cuotas: Cuota[]; movimientoInicial: Movimiento | null }> {
  const concepto = input.concepto.trim().slice(0, 80);
  if (!concepto) throw new Error('El concepto o tienda es obligatorio.');

  const schedule = buildInstallmentSchedule({
    monto_total_centavos: input.monto_total_centavos,
    monto_inicial_centavos: input.monto_inicial_centavos,
    cantidad_cuotas: input.cantidad_cuotas,
    frecuencia_dias: input.frecuencia_dias,
    fecha_compra: input.fecha_compra,
  });

  const tasaInicial =
    input.monto_inicial_centavos > 0
      ? await resolveTasa(db, input.tipo_tasa_inicial, input.tasa_override_escala4)
      : null;

  const now = new Date().toISOString();
  const compraId = generateId();

  return await db.transaction('rw', db.compras_cuotas, db.cuotas, db.movimientos, async () => {
    let movInicial: Movimiento | null = null;
    if (input.monto_inicial_centavos > 0 && tasaInicial !== null) {
      const eq = calcularEquivalentes(
        input.monto_inicial_centavos,
        input.moneda_anclaje,
        tasaInicial,
      );
      movInicial = {
        id: generateId(),
        tipo: 'GASTO',
        fecha: input.fecha_compra,
        categoria_id: input.categoria_id,
        metodo_pago: 'COMPRA_CUOTAS',
        monto_original_centavos: input.monto_inicial_centavos,
        moneda_original: input.moneda_anclaje,
        tipo_tasa: input.tipo_tasa_inicial,
        tasa_aplicada_escala4: tasaInicial,
        monto_ves_centavos: eq.monto_ves_centavos,
        monto_usd_centavos: eq.monto_usd_centavos,
        nota: `Inicial: ${concepto}`.slice(0, 240),
        origen_tipo: 'INICIAL_CUOTA',
        origen_id: compraId,
        creado_en: now,
        actualizado_en: now,
      };
      await db.movimientos.add(movInicial);
    }

    const compra: CompraEnCuotas = {
      id: compraId,
      concepto,
      categoria_id: input.categoria_id,
      fecha_compra: input.fecha_compra,
      moneda_anclaje: input.moneda_anclaje,
      monto_total_centavos: input.monto_total_centavos,
      monto_inicial_centavos: input.monto_inicial_centavos,
      cantidad_cuotas: input.cantidad_cuotas,
      frecuencia_dias: input.frecuencia_dias,
      movimiento_inicial_id: movInicial?.id ?? null,
      creado_en: now,
    };
    await db.compras_cuotas.add(compra);

    const cuotas: Cuota[] = schedule.map((item) => ({
      id: generateId(),
      compra_cuotas_id: compraId,
      numero: item.numero,
      fecha_vencimiento: item.fecha_vencimiento,
      monto_centavos: item.monto_centavos,
      moneda_anclaje: input.moneda_anclaje,
      estado: 'PENDIENTE',
      movimiento_id: null,
    }));
    await db.cuotas.bulkAdd(cuotas);
    return { compra, cuotas, movimientoInicial: movInicial };
  });
}

export async function pagarCuota(
  db: MiliDB,
  cuotaId: string,
  input: {
    fecha: string;
    moneda_pagada: Moneda;
    monto_pagado_centavos: number;
    tipo_tasa: TipoTasa;
    tasa_override_escala4?: number;
    metodo_pago: MetodoPago;
  },
): Promise<Movimiento> {
  if (!Number.isInteger(input.monto_pagado_centavos) || input.monto_pagado_centavos <= 0) {
    throw new Error('Ingresa un monto pagado mayor a 0.');
  }
  const tasa = await resolveTasa(db, input.tipo_tasa, input.tasa_override_escala4);
  const eq = calcularEquivalentes(input.monto_pagado_centavos, input.moneda_pagada, tasa);
  const now = new Date().toISOString();

  return await db.transaction('rw', db.cuotas, db.compras_cuotas, db.movimientos, async () => {
    const cuota = await db.cuotas.get(cuotaId);
    if (!cuota) throw new Error('Cuota no encontrada.');
    if (cuota.estado === 'PAGADA') throw new Error('Esta cuota ya está pagada.');
    const compra = await db.compras_cuotas.get(cuota.compra_cuotas_id);

    const mov: Movimiento = {
      id: generateId(),
      tipo: 'GASTO',
      fecha: input.fecha,
      categoria_id: compra?.categoria_id ?? 'cat-deudas-cuotas',
      metodo_pago: input.metodo_pago,
      monto_original_centavos: input.monto_pagado_centavos,
      moneda_original: input.moneda_pagada,
      tipo_tasa: input.tipo_tasa,
      tasa_aplicada_escala4: tasa,
      monto_ves_centavos: eq.monto_ves_centavos,
      monto_usd_centavos: eq.monto_usd_centavos,
      nota: `Cuota ${cuota.numero}/${compra?.cantidad_cuotas ?? '?'}: ${compra?.concepto ?? 'Compra'}`.slice(
        0,
        240,
      ),
      origen_tipo: 'CUOTA',
      origen_id: cuota.id,
      creado_en: now,
      actualizado_en: now,
    };
    await db.movimientos.add(mov);
    await db.cuotas.put({ ...cuota, estado: 'PAGADA', movimiento_id: mov.id });
    return mov;
  });
}

export async function createDeuda(
  db: MiliDB,
  input: {
    direccion: DireccionDeuda;
    contraparte: string;
    concepto: string;
    moneda_anclaje: Moneda;
    monto_original_centavos: number;
    fecha_objetivo: string | null;
  },
): Promise<DeudaFiado> {
  const contraparte = input.contraparte.trim().slice(0, 80);
  const concepto = input.concepto.trim().slice(0, 120);
  if (!contraparte) throw new Error('Indica la persona o bodega.');
  if (!concepto) throw new Error('Indica el concepto de la deuda o fiado.');
  if (!Number.isInteger(input.monto_original_centavos) || input.monto_original_centavos <= 0) {
    throw new Error('Ingresa un monto válido mayor a 0.');
  }
  const deuda: DeudaFiado = {
    id: generateId(),
    direccion: input.direccion,
    contraparte,
    concepto,
    moneda_anclaje: input.moneda_anclaje,
    monto_original_centavos: input.monto_original_centavos,
    saldo_pendiente_centavos: input.monto_original_centavos,
    fecha_objetivo: input.fecha_objetivo,
    estado: 'PENDIENTE',
    creado_en: new Date().toISOString(),
  };
  await db.deudas_fiado.add(deuda);
  return deuda;
}

export async function registrarAbonoDeuda(
  db: MiliDB,
  deudaId: string,
  input: {
    fecha: string;
    monto_pagado_centavos: number;
    moneda_pagada: Moneda;
    tipo_tasa: TipoTasa;
    tasa_override_escala4?: number;
    metodo_pago: MetodoPago;
  },
): Promise<{ abono: AbonoDeuda; deuda: DeudaFiado; movimiento: Movimiento }> {
  if (!Number.isInteger(input.monto_pagado_centavos) || input.monto_pagado_centavos <= 0) {
    throw new Error('Ingresa un abono válido mayor a 0.');
  }
  const tasa = await resolveTasa(db, input.tipo_tasa, input.tasa_override_escala4);
  const eq = calcularEquivalentes(input.monto_pagado_centavos, input.moneda_pagada, tasa);
  const now = new Date().toISOString();

  return await db.transaction('rw', db.deudas_fiado, db.abonos_deuda, db.movimientos, async () => {
    const deuda = await db.deudas_fiado.get(deudaId);
    if (!deuda) throw new Error('Deuda no encontrada.');
    if (deuda.estado === 'SALDADA' || deuda.saldo_pendiente_centavos <= 0) {
      throw new Error('Esta deuda ya está saldada.');
    }

    let equivalenteAnclaje =
      deuda.moneda_anclaje === input.moneda_pagada
        ? input.monto_pagado_centavos
        : deuda.moneda_anclaje === 'USD'
          ? convertVesToUsdCentavos(input.monto_pagado_centavos, tasa)
          : convertUsdToVesCentavos(input.monto_pagado_centavos, tasa);

    const diff = equivalenteAnclaje - deuda.saldo_pendiente_centavos;
    if (diff > 1) {
      throw new Error('El abono supera el saldo pendiente de la deuda.');
    }
    if (diff >= -1 && diff <= 1) {
      // Rounding tolerance <= 0.01 closes the debt cleanly at 0.00 (RD-06)
      equivalenteAnclaje = deuda.saldo_pendiente_centavos;
    }

    const nuevoSaldo = Math.max(0, deuda.saldo_pendiente_centavos - equivalenteAnclaje);
    const nuevoEstado = nuevoSaldo === 0 ? 'SALDADA' : 'PARCIAL';
    const abonoId = generateId();
    const movId = generateId();
    const esPago = deuda.direccion === 'DEBO';

    const movimiento: Movimiento = {
      id: movId,
      tipo: esPago ? 'GASTO' : 'INGRESO',
      fecha: input.fecha,
      categoria_id: esPago ? 'cat-deudas-cuotas' : 'cat-cobro-deuda',
      metodo_pago: input.metodo_pago,
      monto_original_centavos: input.monto_pagado_centavos,
      moneda_original: input.moneda_pagada,
      tipo_tasa: input.tipo_tasa,
      tasa_aplicada_escala4: tasa,
      monto_ves_centavos: eq.monto_ves_centavos,
      monto_usd_centavos: eq.monto_usd_centavos,
      nota: `${esPago ? 'Abono' : 'Cobro'}: ${deuda.contraparte} — ${deuda.concepto}`.slice(0, 240),
      origen_tipo: 'ABONO_DEUDA',
      origen_id: abonoId,
      creado_en: now,
      actualizado_en: now,
    };

    const abono: AbonoDeuda = {
      id: abonoId,
      deuda_id: deuda.id,
      fecha: input.fecha,
      monto_pagado_centavos: input.monto_pagado_centavos,
      moneda_pagada: input.moneda_pagada,
      tipo_tasa: input.tipo_tasa,
      tasa_aplicada_escala4: tasa,
      equivalente_anclaje_centavos: equivalenteAnclaje,
      movimiento_id: movId,
      creado_en: now,
    };

    const updatedDeuda: DeudaFiado = {
      ...deuda,
      saldo_pendiente_centavos: nuevoSaldo,
      estado: nuevoEstado,
    };

    await db.movimientos.add(movimiento);
    await db.abonos_deuda.add(abono);
    await db.deudas_fiado.put(updatedDeuda);

    return { abono, deuda: updatedDeuda, movimiento };
  });
}
