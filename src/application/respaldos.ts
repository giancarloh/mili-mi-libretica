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
      countMov = false,
    ): Promise<void> {
      for (const item of items) {
        const exists = await table.get(item.id);
        if (exists) {
          if (countMov) omitidos += 1;
        } else {
          await table.add(item);
          if (countMov) agregados += 1;
        }
      }
    }

    await mergeById(db.categorias, d.categorias);
    await mergeById(db.historial_tasas, d.historial_tasas);
    for (const tasa of d.tasas_activas) {
      const existing = await db.tasas_activas.get(tasa.tipo);
      if (!existing) await db.tasas_activas.add(tasa);
    }
    for (const pres of d.presupuestos_ciclo) {
      const byClave = await db.presupuestos_ciclo
        .where('ciclo_clave')
        .equals(pres.ciclo_clave)
        .first();
      if (!byClave) await db.presupuestos_ciclo.add(pres);
    }
    for (const tope of d.topes_categoria) {
      const byKey = await db.topes_categoria
        .where('[ciclo_clave+categoria_id]')
        .equals([tope.ciclo_clave, tope.categoria_id])
        .first();
      if (!byKey) await db.topes_categoria.add(tope);
    }
    await mergeById(db.movimientos, d.movimientos, true);
    await mergeById(db.gastos_fijos, d.gastos_fijos);
    for (const inst of d.instancias_gastos_fijos) {
      const byKey = await db.instancias_gastos_fijos
        .where('[gasto_fijo_id+ciclo_clave]')
        .equals([inst.gasto_fijo_id, inst.ciclo_clave])
        .first();
      if (!byKey) await db.instancias_gastos_fijos.add(inst);
    }
    await mergeById(db.compras_cuotas, d.compras_cuotas);
    await mergeById(db.cuotas, d.cuotas);
    await mergeById(db.deudas_fiado, d.deudas_fiado);
    await mergeById(db.abonos_deuda, d.abonos_deuda);

    return { agregados, omitidos };
  });
}
