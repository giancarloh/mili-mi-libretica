export const APP_ID = 'mili-mi-libretica' as const;
export const SCHEMA_VERSION = '1.0.0' as const;
export const DB_NAME = 'mili-libretica-db' as const;
export const LIMITE_MAX_MONTO_CENTAVOS = 99_999_999_999; // 999.999.999,99
export const LIMITE_MAX_TASA_ESCALA4 = 10_000_000_000_000; // 1.000.000.000,0000

export type Moneda = 'VES' | 'USD';
export type TipoTasa = 'BCV' | 'PERSONALIZADA';
export type TipoMovimiento = 'GASTO' | 'INGRESO';
export type OrigenTasa = 'MANUAL' | 'API_EXTERNA';
export type ModalidadCiclo = 'MENSUAL_CALENDARIO' | 'MENSUAL_CORTE' | 'QUINCENAL';
export type FrecuenciaFijo = 'MENSUAL' | 'QUINCENAL';
export type EstadoInstanciaFijo = 'POR_CONFIRMAR' | 'PAGADO' | 'OMITIDO';
export type EstadoCuota = 'PENDIENTE' | 'PAGADA';
export type DireccionDeuda = 'DEBO' | 'ME_DEBEN';
export type EstadoDeuda = 'PENDIENTE' | 'PARCIAL' | 'SALDADA';
export type OrigenMovimiento =
  | 'MANUAL'
  | 'GASTO_FIJO'
  | 'CUOTA'
  | 'ABONO_DEUDA'
  | 'INICIAL_CUOTA';

export type MetodoPago =
  | 'PAGO_MOVIL'
  | 'EFECTIVO_BS'
  | 'EFECTIVO_USD'
  | 'PUNTO_TARJETA'
  | 'ZELLE_TRANSFERENCIA'
  | 'BINANCE_USDT'
  | 'COMPRA_CUOTAS';

export const METODOS_PAGO: readonly MetodoPago[] = [
  'PAGO_MOVIL',
  'EFECTIVO_BS',
  'EFECTIVO_USD',
  'PUNTO_TARJETA',
  'ZELLE_TRANSFERENCIA',
  'BINANCE_USDT',
  'COMPRA_CUOTAS',
] as const;

export const METODOS_PAGO_LABELS: Record<MetodoPago, string> = {
  PAGO_MOVIL: 'Pago Móvil',
  EFECTIVO_BS: 'Efectivo Bs.',
  EFECTIVO_USD: 'Efectivo USD',
  PUNTO_TARJETA: 'Punto / Tarjeta',
  ZELLE_TRANSFERENCIA: 'Zelle / Transf. int.',
  BINANCE_USDT: 'Binance / USDT',
  COMPRA_CUOTAS: 'Compra en cuotas',
};

export interface ConfiguracionApp {
  id: 'default';
  moneda_referencia: Moneda;
  tipo_tasa_defecto: TipoTasa;
  modalidad_ciclo: ModalidadCiclo;
  dia_corte: number;
  modo_discreto: boolean;
  umbral_dias_respaldo: number;
  aviso_vencimiento_dias: number;
  ultima_exportacion_en: string | null;
  actualizada_en: string;
}

export interface TasaActiva {
  tipo: TipoTasa;
  valor_escala4: number;
  origen: OrigenTasa;
  fuente_fecha: string | null;
  actualizada_en: string;
}

export interface RegistroHistorialTasa {
  id: string;
  tipo: TipoTasa;
  valor_escala4: number;
  origen: OrigenTasa;
  registrada_en: string;
}

export interface Categoria {
  id: string;
  nombre: string;
  tipo: TipoMovimiento;
  es_sistema: boolean;
  archivada: boolean;
  orden: number;
}

export interface PresupuestoCiclo {
  id: string;
  ciclo_clave: string;
  presupuesto_global_centavos: number | null;
  moneda_referencia: Moneda;
  actualizado_en: string;
}

export interface TopeCategoria {
  id: string;
  ciclo_clave: string;
  categoria_id: string;
  tope_centavos: number;
  moneda_referencia: Moneda;
}

export interface Movimiento {
  id: string;
  tipo: TipoMovimiento;
  fecha: string; // YYYY-MM-DD
  categoria_id: string;
  metodo_pago: MetodoPago;
  monto_original_centavos: number;
  moneda_original: Moneda;
  tipo_tasa: TipoTasa;
  tasa_aplicada_escala4: number;
  monto_ves_centavos: number;
  monto_usd_centavos: number;
  nota: string;
  origen_tipo: OrigenMovimiento;
  origen_id: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface GastoFijoRecurrente {
  id: string;
  concepto: string;
  categoria_id: string;
  dia_vencimiento: number; // 1..31
  frecuencia: FrecuenciaFijo;
  monto_estimado_centavos: number;
  moneda_estimada: Moneda;
  metodo_pago_sugerido: MetodoPago;
  activo: boolean;
  creado_en: string;
}

export interface InstanciaGastoFijo {
  id: string;
  gasto_fijo_id: string;
  ciclo_clave: string;
  fecha_vencimiento: string; // YYYY-MM-DD
  estado: EstadoInstanciaFijo;
  movimiento_id: string | null;
}

export interface CompraEnCuotas {
  id: string;
  concepto: string;
  categoria_id: string;
  fecha_compra: string; // YYYY-MM-DD
  moneda_anclaje: Moneda;
  monto_total_centavos: number;
  monto_inicial_centavos: number;
  cantidad_cuotas: number;
  frecuencia_dias: number;
  movimiento_inicial_id: string | null;
  creado_en: string;
}

export interface Cuota {
  id: string;
  compra_cuotas_id: string;
  numero: number;
  fecha_vencimiento: string; // YYYY-MM-DD
  monto_centavos: number;
  moneda_anclaje: Moneda;
  estado: EstadoCuota;
  movimiento_id: string | null;
}

export interface DeudaFiado {
  id: string;
  direccion: DireccionDeuda;
  contraparte: string;
  concepto: string;
  moneda_anclaje: Moneda;
  monto_original_centavos: number;
  saldo_pendiente_centavos: number;
  fecha_objetivo: string | null;
  estado: EstadoDeuda;
  creado_en: string;
}

export interface AbonoDeuda {
  id: string;
  deuda_id: string;
  fecha: string;
  monto_pagado_centavos: number;
  moneda_pagada: Moneda;
  tipo_tasa: TipoTasa;
  tasa_aplicada_escala4: number;
  equivalente_anclaje_centavos: number;
  movimiento_id: string;
  creado_en: string;
}

export interface RespaldoData {
  configuracion_app: ConfiguracionApp;
  tasas_activas: TasaActiva[];
  historial_tasas: RegistroHistorialTasa[];
  categorias: Categoria[];
  presupuestos_ciclo: PresupuestoCiclo[];
  topes_categoria: TopeCategoria[];
  movimientos: Movimiento[];
  gastos_fijos: GastoFijoRecurrente[];
  instancias_gastos_fijos: InstanciaGastoFijo[];
  compras_cuotas: CompraEnCuotas[];
  cuotas: Cuota[];
  deudas_fiado: DeudaFiado[];
  abonos_deuda: AbonoDeuda[];
}

export interface RespaldoJSON {
  app: typeof APP_ID;
  schema_version: string;
  exported_at: string;
  data: RespaldoData;
}
