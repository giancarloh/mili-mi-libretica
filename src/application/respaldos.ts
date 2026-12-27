import { APP_ID, SCHEMA_VERSION, type ConfiguracionApp, type RespaldoJSON } from '../domain/models';
import type { MiliDB } from '../infrastructure/db';
import { getConfiguracion } from './tasas';

export async function buildBackupJson(db: MiliDB): Promise<RespaldoJSON> {
  const [
    configuracion_app,
    tasas_activas,
    historial_tasas,
    categorias,
    presupuestos_ciclo,
    topes_categoria,
    movimientos,
    gastos_fijos,
    instancias_gastos_fijos,
    compras_cuotas,
    cuotas,
    deudas_fiado,
    abonos_deuda,
  ] = await Promise.all([
    getConfiguracion(db),
    db.tasas_activas.toArray(),
    db.historial_tasas.toArray(),
    db.categorias.toArray(),
    db.presupuestos_ciclo.toArray(),
    db.topes_categoria.toArray(),
    db.movimientos.toArray(),
    db.gastos_fijos.toArray(),
    db.instancias_gastos_fijos.toArray(),
    db.compras_cuotas.toArray(),
    db.cuotas.toArray(),
    db.deudas_fiado.toArray(),
    db.abonos_deuda.toArray(),
  ]);

  return {
    app: APP_ID,
    schema_version: SCHEMA_VERSION,
    exported_at: new Date().toISOString(),
    data: {
      configuracion_app,
      tasas_activas,
      historial_tasas,
      categorias,
      presupuestos_ciclo,
      topes_categoria,
      movimientos,
      gastos_fijos,
      instancias_gastos_fijos,
      compras_cuotas,
      cuotas,
      deudas_fiado,
      abonos_deuda,
    },
  };
}

export async function markExportCompleted(db: MiliDB): Promise<string> {
  const now = new Date().toISOString();
  const cfg = await getConfiguracion(db);
  await db.configuracion_app.put({ ...cfg, ultima_exportacion_en: now, actualizada_en: now });
  return now;
}

export function shouldRemindBackup(
  config: ConfiguracionApp,
  movimientosCount: number,
  now: Date = new Date(),
): boolean {
  if (!config.ultima_exportacion_en) {
    return movimientosCount >= 5;
  }
  const elapsedMs = now.getTime() - Date.parse(config.ultima_exportacion_en);
  const thresholdMs = config.umbral_dias_respaldo * 86_400_000;
  return elapsedMs >= thresholdMs;
}

export async function restoreBackup(
  db: MiliDB,
  backup: RespaldoJSON,
  mode: 'REEMPLAZAR' | 'FUSIONAR',
): Promise<{ agregados: number; omitidos: number }> {
  const d = backup.data;

  return await db.transaction('rw', db.tables, async () => {
    if (mode === 'REEMPLAZAR') {
      await Promise.all([
        db.configuracion_app.clear(),
        db.tasas_activas.clear(),
        db.historial_tasas.clear(),
        db.categorias.clear(),
        db.presupuestos_ciclo.clear(),
        db.topes_categoria.clear(),
        db.movimientos.clear(),
        db.gastos_fijos.clear(),
        db.instancias_gastos_fijos.clear(),
        db.compras_cuotas.clear(),
        db.cuotas.clear(),
        db.deudas_fiado.clear(),
        db.abonos_deuda.clear(),
      ]);
      await db.configuracion_app.put(d.configuracion_app);
      await db.tasas_activas.bulkPut(d.tasas_activas);
      await db.historial_tasas.bulkPut(d.historial_tasas);
      await db.categorias.bulkPut(d.categorias);
      await db.presupuestos_ciclo.bulkPut(d.presupuestos_ciclo);
      await db.topes_categoria.bulkPut(d.topes_categoria);
      await db.movimientos.bulkPut(d.movimientos);
      await db.gastos_fijos.bulkPut(d.gastos_fijos);
      await db.instancias_gastos_fijos.bulkPut(d.instancias_gastos_fijos);
      await db.compras_cuotas.bulkPut(d.compras_cuotas);
      await db.cuotas.bulkPut(d.cuotas);
      await db.deudas_fiado.bulkPut(d.deudas_fiado);
      await db.abonos_deuda.bulkPut(d.abonos_deuda);

      return { agregados: d.movimientos.length, omitidos: 0 };
    }

    let agregados = 0;
    let omitidos = 0;

    async function mergeById<T extends { id: string }>(
      table: { get: (id: string) => Promise<T | undefined>; add: (item: T) => Promise<unknown> },
      items: T[],
    ): Promise<Set<string>> {
      const inserted = new Set<string>();
      for (const item of items) {
        if (!(await table.get(item.id))) {
          await table.add(item);
          inserted.add(item.id);
        }
      }
      return inserted;
    }

    await mergeById(db.categorias, d.categorias);
    await mergeById(db.historial_tasas, d.historial_tasas);
    for (const tasa of d.tasas_activas) {
      if (!(await db.tasas_activas.get(tasa.tipo))) {
        await db.tasas_activas.add(tasa);
      }
    }
    for (const pres of d.presupuestos_ciclo) {
      const byId = await db.presupuestos_ciclo.get(pres.id);
      const byClave = await db.presupuestos_ciclo
        .where('ciclo_clave')
        .equals(pres.ciclo_clave)
        .first();
      if (!byId && !byClave) await db.presupuestos_ciclo.add(pres);
    }
    for (const tope of d.topes_categoria) {
      const byId = await db.topes_categoria.get(tope.id);
      const byKey = await db.topes_categoria
        .where('[ciclo_clave+categoria_id]')
        .equals([tope.ciclo_clave, tope.categoria_id])
        .first();
      if (!byId && !byKey) await db.topes_categoria.add(tope);
    }

    // Track newly inserted parents so existing parents never get orphan/duplicate children
    await mergeById(db.gastos_fijos, d.gastos_fijos);
    const insertedInstIds = new Set<string>();
    for (const inst of d.instancias_gastos_fijos) {
      const byId = await db.instancias_gastos_fijos.get(inst.id);
      const byKey = await db.instancias_gastos_fijos
        .where('[gasto_fijo_id+fecha_vencimiento]')
        .equals([inst.gasto_fijo_id, inst.fecha_vencimiento])
        .first();
      if (!byId && !byKey) {
        await db.instancias_gastos_fijos.add(inst);
        insertedInstIds.add(inst.id);
      }
    }

    const insertedCompraIds = await mergeById(db.compras_cuotas, d.compras_cuotas);
    const insertedCuotaIds = new Set<string>();
    for (const cuota of d.cuotas) {
      if (insertedCompraIds.has(cuota.compra_cuotas_id) && !(await db.cuotas.get(cuota.id))) {
        await db.cuotas.add(cuota);
        insertedCuotaIds.add(cuota.id);
      }
    }

    const insertedDeudaIds = await mergeById(db.deudas_fiado, d.deudas_fiado);
    const insertedAbonoIds = new Set<string>();
    for (const abono of d.abonos_deuda) {
      if (insertedDeudaIds.has(abono.deuda_id) && !(await db.abonos_deuda.get(abono.id))) {
        await db.abonos_deuda.add(abono);
        insertedAbonoIds.add(abono.id);
      }
    }

    // Only insert movements whose linked entity was accepted in this merge (no orphans!)
    for (const m of d.movimientos) {
      const exists = await db.movimientos.get(m.id);
      if (exists) {
        omitidos += 1;
        continue;
      }
      const linkedAccepted =
        m.origen_tipo === 'MANUAL' ||
        (m.origen_tipo === 'GASTO_FIJO' &&
          m.origen_id !== null &&
          insertedInstIds.has(m.origen_id)) ||
        (m.origen_tipo === 'CUOTA' && m.origen_id !== null && insertedCuotaIds.has(m.origen_id)) ||
        (m.origen_tipo === 'INICIAL_CUOTA' &&
          m.origen_id !== null &&
          insertedCompraIds.has(m.origen_id)) ||
        (m.origen_tipo === 'ABONO_DEUDA' &&
          m.origen_id !== null &&
          insertedAbonoIds.has(m.origen_id));
      if (!linkedAccepted) {
        omitidos += 1;
        continue;
      }
      await db.movimientos.add(m);
      agregados += 1;
    }

    return { agregados, omitidos };
  });
}
