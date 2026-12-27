import Dexie, { type Table } from 'dexie';
import {
  DB_NAME,
  type AbonoDeuda,
  type Categoria,
  type CompraEnCuotas,
  type ConfiguracionApp,
  type Cuota,
  type DeudaFiado,
  type GastoFijoRecurrente,
  type InstanciaGastoFijo,
  type Movimiento,
  type PresupuestoCiclo,
  type RegistroHistorialTasa,
  type TasaActiva,
  type TopeCategoria,
} from '../domain/models';

export class MiliDB extends Dexie {
  configuracion_app!: Table<ConfiguracionApp, 'default'>;
  tasas_activas!: Table<TasaActiva, 'BCV' | 'PERSONALIZADA'>;
  historial_tasas!: Table<RegistroHistorialTasa, string>;
  categorias!: Table<Categoria, string>;
  presupuestos_ciclo!: Table<PresupuestoCiclo, string>;
  topes_categoria!: Table<TopeCategoria, string>;
  movimientos!: Table<Movimiento, string>;
  gastos_fijos!: Table<GastoFijoRecurrente, string>;
  instancias_gastos_fijos!: Table<InstanciaGastoFijo, string>;
  compras_cuotas!: Table<CompraEnCuotas, string>;
  cuotas!: Table<Cuota, string>;
  deudas_fiado!: Table<DeudaFiado, string>;
  abonos_deuda!: Table<AbonoDeuda, string>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      configuracion_app: 'id',
      tasas_activas: 'tipo',
      historial_tasas: 'id, registrada_en, [tipo+registrada_en]',
      categorias: 'id, tipo, archivada, orden',
      presupuestos_ciclo: 'id, &ciclo_clave',
      topes_categoria: 'id, &[ciclo_clave+categoria_id], ciclo_clave',
      movimientos:
        'id, fecha, [fecha+tipo], categoria_id, metodo_pago, [origen_tipo+origen_id]',
      gastos_fijos: 'id, activo',
      instancias_gastos_fijos:
        'id, &[gasto_fijo_id+ciclo_clave], ciclo_clave, [estado+fecha_vencimiento], movimiento_id',
      compras_cuotas: 'id, fecha_compra',
      cuotas: 'id, compra_cuotas_id, [estado+fecha_vencimiento], movimiento_id',
      deudas_fiado: 'id, estado, direccion, fecha_objetivo',
      abonos_deuda: 'id, deuda_id, movimiento_id',
    });
  }
}

export function createDb(name: string = DB_NAME): MiliDB {
  return new MiliDB(name);
}

export const db = createDb();

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function estimateStorageUsage(): Promise<{
  usage: number;
  quota: number;
  ratio: number;
} | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    const usage = est.usage ?? 0;
    const quota = est.quota ?? 0;
    if (quota <= 0) return null;
    return { usage, quota, ratio: usage / quota };
  } catch {
    return null;
  }
}
