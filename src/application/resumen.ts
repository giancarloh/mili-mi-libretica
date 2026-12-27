import { addDaysISO, resolveFixedDueDatesInCycle, type CicloInfo } from '../domain/cycles';
import type { MetodoPago, Moneda } from '../domain/models';
import { convertUsdToVesCentavos, convertVesToUsdCentavos } from '../domain/money';
import type { MiliDB } from '../infrastructure/db';
import { ensureInstanciasFijosForCiclo } from './compromisos';
import { generateId } from './ids';

export type EstadoTope = 'AL_DIA' | 'CERCA_LIMITE' | 'EXCEDIDO';

export interface TopeResumenItem {
  categoria_id: string;
  nombre: string;
  gastado_centavos: number;
  tope_centavos: number;
  porcentaje: number;
  estado: EstadoTope;
}

export interface AlertaItem {
  id: string;
  tipo: 'GASTO_FIJO' | 'CUOTA' | 'DEUDA';
  titulo: string;
  fecha_vencimiento: string;
  monto_centavos: number;
  moneda: Moneda;
}

export interface CicloResumen {
  ingresos_centavos: number;
  gastos_centavos: number;
  disponible_actual_centavos: number;
  pendientes_ciclo_centavos: number;
  disponible_tras_pendientes_centavos: number;
  presupuesto_global_centavos: number | null;
  topes: TopeResumenItem[];
  por_categoria: { categoria_id: string; nombre: string; centavos: number }[];
  por_metodo_pago: { metodo_pago: MetodoPago; centavos: number }[];
}

function toRef(
  centavos: number,
  moneda: Moneda,
  monedaRef: Moneda,
  fallbackTasaEscala4: number | null,
): number | null {
  if (moneda === monedaRef) return centavos;
  if (!fallbackTasaEscala4) return null;
  return monedaRef === 'USD'
    ? convertVesToUsdCentavos(centavos, fallbackTasaEscala4)
    : convertUsdToVesCentavos(centavos, fallbackTasaEscala4);
}

export async function getCicloResumen(
  db: MiliDB,
  ciclo: CicloInfo,
  monedaRef: Moneda,
): Promise<CicloResumen> {
  await ensureInstanciasFijosForCiclo(db, ciclo);

  const [movs, categorias, presupuesto, topesRaw, instancias, fijos, cuotas, tasas] =
    await Promise.all([
      db.movimientos.where('fecha').between(ciclo.inicio, ciclo.fin, true, true).toArray(),
      db.categorias.toArray(),
      db.presupuestos_ciclo.where('ciclo_clave').equals(ciclo.clave).first(),
      db.topes_categoria.where('ciclo_clave').equals(ciclo.clave).toArray(),
      db.instancias_gastos_fijos.where('ciclo_clave').equals(ciclo.clave).toArray(),
      db.gastos_fijos.toArray(),
      db.cuotas
        .where('[estado+fecha_vencimiento]')
        .between(['PENDIENTE', ciclo.inicio], ['PENDIENTE', ciclo.fin], true, true)
        .toArray(),
      db.tasas_activas.toArray(),
    ]);

  const catName = new Map(categorias.map((c) => [c.id, c.nombre]));
  const fijoMap = new Map(fijos.map((f) => [f.id, f]));
  const bcv = tasas.find((t) => t.tipo === 'BCV')?.valor_escala4 ?? null;
  const pers = tasas.find((t) => t.tipo === 'PERSONALIZADA')?.valor_escala4 ?? null;
  const fallbackTasa = bcv ?? pers;

  let ingresos = 0;
  let gastos = 0;
  const catTotals = new Map<string, number>();
  const methodTotals = new Map<MetodoPago, number>();

  for (const m of movs) {
    const val = monedaRef === 'USD' ? m.monto_usd_centavos : m.monto_ves_centavos;
    if (m.tipo === 'INGRESO') {
      ingresos += val;
    } else {
      gastos += val;
      catTotals.set(m.categoria_id, (catTotals.get(m.categoria_id) ?? 0) + val);
      methodTotals.set(m.metodo_pago, (methodTotals.get(m.metodo_pago) ?? 0) + val);
    }
  }

  let pendientes = 0;
  for (const inst of instancias) {
    if (inst.estado !== 'POR_CONFIRMAR') continue;
    const f = fijoMap.get(inst.gasto_fijo_id);
    if (!f) continue;
    pendientes += toRef(f.monto_estimado_centavos, f.moneda_estimada, monedaRef, fallbackTasa) ?? 0;
  }
  for (const c of cuotas) {
    pendientes += toRef(c.monto_centavos, c.moneda_anclaje, monedaRef, fallbackTasa) ?? 0;
  }

  const topes: TopeResumenItem[] = [];
  for (const t of topesRaw) {
    if (t.tope_centavos <= 0) continue;
    const topeEnRef = toRef(t.tope_centavos, t.moneda_referencia, monedaRef, fallbackTasa);
    if (topeEnRef === null || topeEnRef <= 0) continue; // Avoid false EXCEDIDO when rate missing
    const gastado = catTotals.get(t.categoria_id) ?? 0;
    const pct = Math.round((gastado / topeEnRef) * 1000) / 10;
    const estado: EstadoTope =
      gastado > topeEnRef ? 'EXCEDIDO' : pct >= 80 ? 'CERCA_LIMITE' : 'AL_DIA';
    topes.push({
      categoria_id: t.categoria_id,
      nombre: catName.get(t.categoria_id) ?? 'Categoría',
      gastado_centavos: gastado,
      tope_centavos: topeEnRef,
      porcentaje: pct,
      estado,
    });
  }
  topes.sort((a, b) => b.porcentaje - a.porcentaje);

  const porCategoria = [...catTotals.entries()]
    .map(([categoria_id, centavos]) => ({
      categoria_id,
      nombre: catName.get(categoria_id) ?? 'Categoría',
      centavos,
    }))
    .sort((a, b) => b.centavos - a.centavos);

  const porMetodo = [...methodTotals.entries()]
    .map(([metodo_pago, centavos]) => ({ metodo_pago, centavos }))
    .sort((a, b) => b.centavos - a.centavos);

  const presupuestoGlobal =
    presupuesto?.presupuesto_global_centavos != null
      ? toRef(
          presupuesto.presupuesto_global_centavos,
          presupuesto.moneda_referencia,
          monedaRef,
          fallbackTasa,
        )
      : null;

  return {
    ingresos_centavos: ingresos,
    gastos_centavos: gastos,
    disponible_actual_centavos: ingresos - gastos,
    pendientes_ciclo_centavos: pendientes,
    disponible_tras_pendientes_centavos: ingresos - gastos - pendientes,
    presupuesto_global_centavos: presupuestoGlobal,
    topes,
    por_categoria: porCategoria,
    por_metodo_pago: porMetodo,
  };
}

export async function setPresupuestoGlobal(
  db: MiliDB,
  ciclo_clave: string,
  centavos: number | null,
  monedaRef: Moneda,
): Promise<void> {
  const existing = await db.presupuestos_ciclo.where('ciclo_clave').equals(ciclo_clave).first();
  const now = new Date().toISOString();
  if (existing) {
    await db.presupuestos_ciclo.put({
      ...existing,
      presupuesto_global_centavos: centavos,
      moneda_referencia: monedaRef,
      actualizado_en: now,
    });
  } else {
    await db.presupuestos_ciclo.add({
      id: generateId(),
      ciclo_clave,
      presupuesto_global_centavos: centavos,
      moneda_referencia: monedaRef,
      actualizado_en: now,
    });
  }
}

export async function setTopeCategoria(
  db: MiliDB,
  ciclo_clave: string,
  categoria_id: string,
  centavos: number | null,
  monedaRef: Moneda,
): Promise<void> {
  const existing = await db.topes_categoria
    .where('[ciclo_clave+categoria_id]')
    .equals([ciclo_clave, categoria_id])
    .first();
  if (centavos === null || centavos <= 0) {
    if (existing) await db.topes_categoria.delete(existing.id);
    return;
  }
  if (existing) {
    await db.topes_categoria.put({
      ...existing,
      tope_centavos: centavos,
      moneda_referencia: monedaRef,
    });
  } else {
    await db.topes_categoria.add({
      id: generateId(),
      ciclo_clave,
      categoria_id,
      tope_centavos: centavos,
      moneda_referencia: monedaRef,
    });
  }
}

export async function getAlertasVencimiento(
  db: MiliDB,
  todayISO: string,
  diasAviso: number,
): Promise<{ vencidos: AlertaItem[]; proximos: AlertaItem[] }> {
  const horizon = addDaysISO(todayISO, Math.max(0, diasAviso));
  const [instancias, fijos, cuotas, compras, deudas] = await Promise.all([
    db.instancias_gastos_fijos.toArray(),
    db.gastos_fijos.toArray(),
    db.cuotas.filter((c) => c.estado === 'PENDIENTE').toArray(),
    db.compras_cuotas.toArray(),
    db.deudas_fiado.filter((d) => d.estado !== 'SALDADA' && d.fecha_objetivo !== null).toArray(),
  ]);

  const fijoMap = new Map(fijos.map((f) => [f.id, f]));
  const compraMap = new Map(compras.map((c) => [c.id, c]));
  const existingFijoDates = new Set(
    instancias.map((i) => `${i.gasto_fijo_id}::${i.fecha_vencimiento}`),
  );

  const all: AlertaItem[] = [];
  for (const inst of instancias) {
    if (inst.estado !== 'POR_CONFIRMAR') continue;
    const f = fijoMap.get(inst.gasto_fijo_id);
    if (!f) continue;
    all.push({
      id: inst.id,
      tipo: 'GASTO_FIJO',
      titulo: f.concepto,
      fecha_vencimiento: inst.fecha_vencimiento,
      monto_centavos: f.monto_estimado_centavos,
      moneda: f.moneda_estimada,
    });
  }

  // Project active fixed expenses across [todayISO, horizon] even if next cycle wasn't visited yet
  const windowCiclo: CicloInfo = {
    clave: 'alert-window',
    inicio: todayISO,
    fin: horizon,
    etiqueta: '',
  };
  for (const f of fijos) {
    if (!f.activo) continue;
    const upcomingDates = resolveFixedDueDatesInCycle(windowCiclo, f.dia_vencimiento, f.frecuencia);
    for (const dateISO of upcomingDates) {
      if (existingFijoDates.has(`${f.id}::${dateISO}`)) continue;
      all.push({
        id: `proj-${f.id}-${dateISO}`,
        tipo: 'GASTO_FIJO',
        titulo: f.concepto,
        fecha_vencimiento: dateISO,
        monto_centavos: f.monto_estimado_centavos,
        moneda: f.moneda_estimada,
      });
    }
  }

  for (const c of cuotas) {
    const compra = compraMap.get(c.compra_cuotas_id);
    all.push({
      id: c.id,
      tipo: 'CUOTA',
      titulo: `Cuota ${c.numero} · ${compra?.concepto ?? 'Compra'}`,
      fecha_vencimiento: c.fecha_vencimiento,
      monto_centavos: c.monto_centavos,
      moneda: c.moneda_anclaje,
    });
  }
  for (const d of deudas) {
    if (!d.fecha_objetivo) continue;
    all.push({
      id: d.id,
      tipo: 'DEUDA',
      titulo: `${d.direccion === 'DEBO' ? 'Deuda' : 'Por cobrar'}: ${d.contraparte}`,
      fecha_vencimiento: d.fecha_objetivo,
      monto_centavos: d.saldo_pendiente_centavos,
      moneda: d.moneda_anclaje,
    });
  }

  const vencidos = all
    .filter((a) => a.fecha_vencimiento < todayISO)
    .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento));
  const proximos = all
    .filter((a) => a.fecha_vencimiento >= todayISO && a.fecha_vencimiento <= horizon)
    .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento));

  return { vencidos, proximos };
}
