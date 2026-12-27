import type { CicloInfo } from '../domain/cycles';
import type { MetodoPago, Moneda, Movimiento, TipoMovimiento, TipoTasa } from '../domain/models';
import { calcularEquivalentes } from '../domain/money';
import type { MiliDB } from '../infrastructure/db';
import { generateId } from './ids';

export interface CreateMovimientoInput {
  tipo: TipoMovimiento;
  fecha: string;
  categoria_id: string;
  metodo_pago: MetodoPago;
  monto_original_centavos: number;
  moneda_original: Moneda;
  tipo_tasa: TipoTasa;
  tasa_override_escala4?: number;
  nota: string;
}

export interface FiltrosMovimientos {
  texto?: string;
  categoria_id?: string;
  metodo_pago?: MetodoPago | '';
  tipo?: TipoMovimiento | '';
  moneda?: Moneda | '';
}

export async function createMovimiento(
  db: MiliDB,
  input: CreateMovimientoInput,
): Promise<Movimiento> {
  if (!Number.isInteger(input.monto_original_centavos) || input.monto_original_centavos <= 0) {
    throw new Error('Ingresa un monto válido mayor a 0.');
  }
  const nota = input.nota.trim().slice(0, 240);

  let tasaEscala4 = input.tasa_override_escala4;
  if (tasaEscala4 === undefined) {
    const active = await db.tasas_activas.get(input.tipo_tasa);
    if (!active) {
      const label = input.tipo_tasa === 'BCV' ? 'BCV' : 'Personalizada';
      throw new Error(`Define primero la tasa ${label} para convertir Bs. y USD.`);
    }
    tasaEscala4 = active.valor_escala4;
  }
  if (!Number.isInteger(tasaEscala4) || tasaEscala4 <= 0) {
    throw new Error('La tasa aplicada debe ser mayor a 0.');
  }

  const eq = calcularEquivalentes(
    input.monto_original_centavos,
    input.moneda_original,
    tasaEscala4,
  );
  const now = new Date().toISOString();
  const mov: Movimiento = {
    id: generateId(),
    tipo: input.tipo,
    fecha: input.fecha,
    categoria_id: input.categoria_id,
    metodo_pago: input.metodo_pago,
    monto_original_centavos: input.monto_original_centavos,
    moneda_original: input.moneda_original,
    tipo_tasa: input.tipo_tasa,
    tasa_aplicada_escala4: tasaEscala4,
    monto_ves_centavos: eq.monto_ves_centavos,
    monto_usd_centavos: eq.monto_usd_centavos,
    nota,
    origen_tipo: 'MANUAL',
    origen_id: null,
    creado_en: now,
    actualizado_en: now,
  };
  await db.movimientos.add(mov);
  return mov;
}

export async function updateMovimiento(
  db: MiliDB,
  id: string,
  patch: Partial<{
    fecha: string;
    categoria_id: string;
    metodo_pago: MetodoPago;
    monto_original_centavos: number;
    moneda_original: Moneda;
    tipo_tasa: TipoTasa;
    tasa_aplicada_escala4: number;
    nota: string;
  }>,
): Promise<Movimiento> {
  return await db.transaction('rw', [db.movimientos, db.categorias, db.abonos_deuda], async () => {
    const current = await db.movimientos.get(id);
    if (!current) throw new Error('Movimiento no encontrado.');

    const changesAmount =
      (patch.monto_original_centavos !== undefined &&
        patch.monto_original_centavos !== current.monto_original_centavos) ||
      (patch.moneda_original !== undefined && patch.moneda_original !== current.moneda_original) ||
      (patch.tasa_aplicada_escala4 !== undefined &&
        patch.tasa_aplicada_escala4 !== current.tasa_aplicada_escala4);

    if (
      (current.origen_tipo === 'ABONO_DEUDA' ||
        current.origen_tipo === 'CUOTA' ||
        current.origen_tipo === 'INICIAL_CUOTA') &&
      changesAmount
    ) {
      throw new Error(
        'Este movimiento está vinculado a un abono o cuota. Para cambiar su monto o moneda, reviértelo eliminándolo y regístralo de nuevo.',
      );
    }
    if (
      current.origen_tipo === 'GASTO_FIJO' &&
      patch.fecha !== undefined &&
      patch.fecha !== current.fecha
    ) {
      throw new Error('No puedes mover la fecha de un gasto fijo pagado fuera de su ciclo.');
    }

    const nextFecha = patch.fecha ?? current.fecha;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextFecha)) {
      throw new Error('Fecha inválida.');
    }
    const nextCatId = patch.categoria_id ?? current.categoria_id;
    const cat = await db.categorias.get(nextCatId);
    if (!cat || cat.tipo !== current.tipo) {
      throw new Error('La categoría seleccionada no es válida para este movimiento.');
    }

    const nextMonto = patch.monto_original_centavos ?? current.monto_original_centavos;
    const nextMoneda = patch.moneda_original ?? current.moneda_original;
    const nextTasa = patch.tasa_aplicada_escala4 ?? current.tasa_aplicada_escala4;

    if (!Number.isInteger(nextMonto) || nextMonto <= 0) {
      throw new Error('Ingresa un monto válido mayor a 0.');
    }
    if (!Number.isInteger(nextTasa) || nextTasa <= 0) {
      throw new Error('La tasa debe ser mayor a 0.');
    }

    const eq = calcularEquivalentes(nextMonto, nextMoneda, nextTasa);
    const updated: Movimiento = {
      ...current,
      fecha: nextFecha,
      categoria_id: nextCatId,
      metodo_pago: patch.metodo_pago ?? current.metodo_pago,
      monto_original_centavos: nextMonto,
      moneda_original: nextMoneda,
      tipo_tasa: patch.tipo_tasa ?? current.tipo_tasa,
      tasa_aplicada_escala4: nextTasa,
      monto_ves_centavos: eq.monto_ves_centavos,
      monto_usd_centavos: eq.monto_usd_centavos,
      nota: (patch.nota ?? current.nota).trim().slice(0, 240),
      actualizado_en: new Date().toISOString(),
    };
    await db.movimientos.put(updated);
    if (current.origen_tipo === 'ABONO_DEUDA' && current.origen_id && nextFecha !== current.fecha) {
      const abono = await db.abonos_deuda.get(current.origen_id);
      if (abono) await db.abonos_deuda.put({ ...abono, fecha: nextFecha });
    }
    return updated;
  });
}

export async function deleteMovimiento(
  db: MiliDB,
  id: string,
): Promise<{ reverted: 'NONE' | 'GASTO_FIJO' | 'CUOTA' | 'ABONO_DEUDA' }> {
  return await db.transaction(
    'rw',
    [
      db.movimientos,
      db.instancias_gastos_fijos,
      db.cuotas,
      db.compras_cuotas,
      db.abonos_deuda,
      db.deudas_fiado,
    ],
    async () => {
      const mov = await db.movimientos.get(id);
      if (!mov) throw new Error('Movimiento no encontrado.');

      let reverted: 'NONE' | 'GASTO_FIJO' | 'CUOTA' | 'ABONO_DEUDA' = 'NONE';

      if (mov.origen_tipo === 'GASTO_FIJO' && mov.origen_id) {
        const inst = await db.instancias_gastos_fijos.get(mov.origen_id);
        if (inst) {
          await db.instancias_gastos_fijos.put({
            ...inst,
            estado: 'POR_CONFIRMAR',
            movimiento_id: null,
          });
          reverted = 'GASTO_FIJO';
        }
      } else if (mov.origen_tipo === 'CUOTA' && mov.origen_id) {
        const cuota = await db.cuotas.get(mov.origen_id);
        if (cuota) {
          await db.cuotas.put({ ...cuota, estado: 'PENDIENTE', movimiento_id: null });
          reverted = 'CUOTA';
        }
      } else if (mov.origen_tipo === 'ABONO_DEUDA' && mov.origen_id) {
        const abono = await db.abonos_deuda.get(mov.origen_id);
        if (abono) {
          const deuda = await db.deudas_fiado.get(abono.deuda_id);
          if (deuda) {
            const restored = Math.min(
              deuda.monto_original_centavos,
              deuda.saldo_pendiente_centavos + abono.equivalente_anclaje_centavos,
            );
            const nextEstado =
              restored >= deuda.monto_original_centavos
                ? 'PENDIENTE'
                : restored <= 0
                  ? 'SALDADA'
                  : 'PARCIAL';
            await db.deudas_fiado.put({
              ...deuda,
              saldo_pendiente_centavos: restored,
              estado: nextEstado,
            });
          }
          await db.abonos_deuda.delete(abono.id);
          reverted = 'ABONO_DEUDA';
        }
      } else if (mov.origen_tipo === 'INICIAL_CUOTA' && mov.origen_id) {
        const compra = await db.compras_cuotas.get(mov.origen_id);
        if (compra && compra.movimiento_inicial_id === mov.id) {
          await db.compras_cuotas.put({ ...compra, movimiento_inicial_id: null });
        }
      }

      await db.movimientos.delete(id);
      return { reverted };
    },
  );
}

export async function listMovimientosByCiclo(
  db: MiliDB,
  ciclo: CicloInfo,
  filtros?: FiltrosMovimientos,
): Promise<Movimiento[]> {
  const rows = await db.movimientos
    .where('fecha')
    .between(ciclo.inicio, ciclo.fin, true, true)
    .toArray();

  const textQuery = filtros?.texto?.trim().toLowerCase() ?? '';
  return rows
    .filter((m) => {
      if (filtros?.tipo && m.tipo !== filtros.tipo) return false;
      if (filtros?.categoria_id && m.categoria_id !== filtros.categoria_id) return false;
      if (filtros?.metodo_pago && m.metodo_pago !== filtros.metodo_pago) return false;
      if (filtros?.moneda && m.moneda_original !== filtros.moneda) return false;
      if (textQuery && !m.nota.toLowerCase().includes(textQuery)) return false;
      return true;
    })
    .sort((a, b) =>
      a.fecha !== b.fecha ? (a.fecha < b.fecha ? 1 : -1) : b.creado_en.localeCompare(a.creado_en),
    );
}
