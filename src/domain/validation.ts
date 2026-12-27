import { isValidIsoDate } from './cycles';
import {
  APP_ID,
  LIMITE_MAX_MONTO_CENTAVOS,
  LIMITE_MAX_TASA_ESCALA4,
  METODOS_PAGO,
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
  type RespaldoJSON,
  type TasaActiva,
  type TopeCategoria,
} from './models';
import { decimalNumberToTasaEscala4 } from './money';

export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const ISO_TS_RE = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function hasExactKeys(obj: Record<string, unknown>, required: readonly string[]): boolean {
  const keys = Object.keys(obj);
  if (keys.length !== required.length) return false;
  const set = new Set(required);
  return keys.every((k) => set.has(k) && Object.prototype.hasOwnProperty.call(obj, k));
}

function isNonEmptyString(v: unknown, maxLen = 240): v is string {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= maxLen;
}

function isStringMax(v: unknown, maxLen = 240): v is string {
  return typeof v === 'string' && v.length <= maxLen;
}

function isSafeDate(v: unknown): v is string {
  return typeof v === 'string' && isValidIsoDate(v);
}

function isSafeTimestamp(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const match = ISO_TS_RE.exec(v);
  if (!match || !match[1]) return false;
  return isValidIsoDate(match[1]) && !Number.isNaN(Date.parse(v));
}

function isCentavos(v: unknown, allowZero = true): v is number {
  if (typeof v !== 'number' || !Number.isInteger(v)) return false;
  if (allowZero ? v < 0 : v <= 0) return false;
  return v <= LIMITE_MAX_MONTO_CENTAVOS;
}

function isTasa(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= LIMITE_MAX_TASA_ESCALA4;
}

function isMoneda(v: unknown): v is 'VES' | 'USD' {
  return v === 'VES' || v === 'USD';
}

function isTipoTasa(v: unknown): v is 'BCV' | 'PERSONALIZADA' {
  return v === 'BCV' || v === 'PERSONALIZADA';
}

function isTipoMov(v: unknown): v is 'GASTO' | 'INGRESO' {
  return v === 'GASTO' || v === 'INGRESO';
}

function isMetodoPago(v: unknown): boolean {
  return typeof v === 'string' && (METODOS_PAGO as readonly string[]).includes(v);
}

export function hasDangerousKeys(obj: unknown): boolean {
  if (Array.isArray(obj)) return obj.some(hasDangerousKeys);
  if (!isPlainObject(obj)) return false;
  for (const key of Object.keys(obj)) {
    if (DANGEROUS_KEYS.has(key)) return true;
    if (hasDangerousKeys(obj[key])) return true;
  }
  return false;
}

function checkUnique<T>(
  items: T[],
  keyFn: (item: T) => string,
  label: string,
): ValidationResult<Set<string>> {
  const seen = new Set<string>();
  for (const item of items) {
    const k = keyFn(item);
    if (seen.has(k)) {
      return { ok: false, error: `Se encontró un identificador duplicado en ${label}.` };
    }
    seen.add(k);
  }
  return { ok: true, value: seen };
}

function validateConfig(v: unknown): ValidationResult<ConfiguracionApp> {
  const keys = [
    'id',
    'moneda_referencia',
    'tipo_tasa_defecto',
    'modalidad_ciclo',
    'dia_corte',
    'modo_discreto',
    'umbral_dias_respaldo',
    'aviso_vencimiento_dias',
    'ultima_exportacion_en',
    'actualizada_en',
  ];
  if (!isPlainObject(v) || !hasExactKeys(v, keys)) {
    return { ok: false, error: 'Configuración de respaldo inválida.' };
  }
  if (
    v.id !== 'default' ||
    !isMoneda(v.moneda_referencia) ||
    !isTipoTasa(v.tipo_tasa_defecto) ||
    !['MENSUAL_CALENDARIO', 'MENSUAL_CORTE', 'QUINCENAL'].includes(String(v.modalidad_ciclo)) ||
    typeof v.dia_corte !== 'number' ||
    !Number.isInteger(v.dia_corte) ||
    v.dia_corte < 1 ||
    v.dia_corte > 28 ||
    typeof v.modo_discreto !== 'boolean' ||
    typeof v.umbral_dias_respaldo !== 'number' ||
    !Number.isInteger(v.umbral_dias_respaldo) ||
    v.umbral_dias_respaldo < 1 ||
    v.umbral_dias_respaldo > 90 ||
    typeof v.aviso_vencimiento_dias !== 'number' ||
    !Number.isInteger(v.aviso_vencimiento_dias) ||
    v.aviso_vencimiento_dias < 0 ||
    v.aviso_vencimiento_dias > 30 ||
    !(v.ultima_exportacion_en === null || isSafeTimestamp(v.ultima_exportacion_en)) ||
    !isSafeTimestamp(v.actualizada_en)
  ) {
    return { ok: false, error: 'Valores de configuración fuera de rango en el respaldo.' };
  }
  return { ok: true, value: v as unknown as ConfiguracionApp };
}

function validateArray<T>(
  raw: unknown,
  label: string,
  check: (item: unknown) => boolean,
): ValidationResult<T[]> {
  if (!Array.isArray(raw)) return { ok: false, error: `Colección inválida: ${label}.` };
  for (let i = 0; i < raw.length; i += 1) {
    if (!check(raw[i])) {
      return { ok: false, error: `Registro inválido en ${label} (posición ${i + 1}).` };
    }
  }
  return { ok: true, value: raw as T[] };
}

export function parseAndValidateBackup(
  rawText: string,
  byteSize?: number,
): ValidationResult<RespaldoJSON> {
  const actualBytes = new TextEncoder().encode(rawText).byteLength;
  const effectiveBytes = Math.max(actualBytes, byteSize ?? 0);
  if (effectiveBytes > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'El archivo excede el límite máximo permitido de 25 MB.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, val) => {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error('DANGEROUS_KEY');
      }
      return val;
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'DANGEROUS_KEY') {
      return { ok: false, error: 'El archivo contiene claves no permitidas por seguridad.' };
    }
    return { ok: false, error: 'El archivo no tiene un formato JSON válido.' };
  }

  if (hasDangerousKeys(parsed)) {
    return { ok: false, error: 'El archivo contiene claves peligrosas rechazadas.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'La estructura raíz del respaldo no corresponde a Mili.' };
  }
  if (parsed.app !== APP_ID) {
    return { ok: false, error: 'El archivo no pertenece a Mili - Mi Libretica.' };
  }
  if (typeof parsed.schema_version !== 'string' || !SEMVER_RE.test(parsed.schema_version)) {
    return { ok: false, error: 'Versión de esquema del respaldo inválida.' };
  }

  // Check schema_version major BEFORE strict v1 shape checks (Important #7, NFR-21)
  const major = Number(parsed.schema_version.split('.')[0]);
  if (!Number.isInteger(major) || major < 1) {
    return { ok: false, error: `Versión de respaldo inválida: ${parsed.schema_version}` };
  }
  if (major > 1) {
    return {
      ok: false,
      error: `Este respaldo usa una versión más reciente (${parsed.schema_version}). Actualiza Mili para importarlo.`,
    };
  }

  if (!hasExactKeys(parsed, ['app', 'schema_version', 'exported_at', 'data'])) {
    return { ok: false, error: 'La estructura raíz del respaldo no corresponde a Mili.' };
  }
  if (!isSafeTimestamp(parsed.exported_at)) {
    return { ok: false, error: 'Fecha de exportación inválida en el respaldo.' };
  }
  if (!isPlainObject(parsed.data)) {
    return { ok: false, error: 'Falta la sección data en el respaldo.' };
  }

  const requiredDataKeys = [
    'configuracion_app',
    'tasas_activas',
    'historial_tasas',
    'categorias',
    'presupuestos_ciclo',
    'topes_categoria',
    'movimientos',
    'gastos_fijos',
    'instancias_gastos_fijos',
    'compras_cuotas',
    'cuotas',
    'deudas_fiado',
    'abonos_deuda',
  ];
  if (!hasExactKeys(parsed.data, requiredDataKeys)) {
    return { ok: false, error: 'Faltan colecciones o existen colecciones desconocidas.' };
  }

  const cfgRes = validateConfig(parsed.data.configuracion_app);
  if (!cfgRes.ok) return cfgRes;

  const tasasRes = validateArray<TasaActiva>(
    parsed.data.tasas_activas,
    'tasas_activas',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, ['tipo', 'valor_escala4', 'origen', 'fuente_fecha', 'actualizada_en']) &&
      isTipoTasa(item.tipo) &&
      isTasa(item.valor_escala4) &&
      (item.origen === 'MANUAL' || item.origen === 'API_EXTERNA') &&
      (item.fuente_fecha === null || isSafeTimestamp(item.fuente_fecha)) &&
      isSafeTimestamp(item.actualizada_en),
  );
  if (!tasasRes.ok) return tasasRes;
  if (!checkUnique(tasasRes.value, (t) => t.tipo, 'tasas_activas').ok) {
    return { ok: false, error: 'Hay tasas activas duplicadas en el respaldo.' };
  }

  const histRes = validateArray<RegistroHistorialTasa>(
    parsed.data.historial_tasas,
    'historial_tasas',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, ['id', 'tipo', 'valor_escala4', 'origen', 'registrada_en']) &&
      isNonEmptyString(item.id, 100) &&
      isTipoTasa(item.tipo) &&
      isTasa(item.valor_escala4) &&
      (item.origen === 'MANUAL' || item.origen === 'API_EXTERNA') &&
      isSafeTimestamp(item.registrada_en),
  );
  if (!histRes.ok) return histRes;
  if (!checkUnique(histRes.value, (h) => h.id, 'historial_tasas').ok) {
    return { ok: false, error: 'Identificadores duplicados en historial_tasas.' };
  }

  const catsRes = validateArray<Categoria>(
    parsed.data.categorias,
    'categorias',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, ['id', 'nombre', 'tipo', 'es_sistema', 'archivada', 'orden']) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.nombre, 50) &&
      isTipoMov(item.tipo) &&
      typeof item.es_sistema === 'boolean' &&
      typeof item.archivada === 'boolean' &&
      typeof item.orden === 'number' &&
      Number.isInteger(item.orden) &&
      item.orden >= 0,
  );
  if (!catsRes.ok) return catsRes;
  const catIdsRes = checkUnique(catsRes.value, (c) => c.id, 'categorias');
  if (!catIdsRes.ok) return catIdsRes;
  const catIds = catIdsRes.value;

  const presRes = validateArray<PresupuestoCiclo>(
    parsed.data.presupuestos_ciclo,
    'presupuestos_ciclo',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'ciclo_clave',
        'presupuesto_global_centavos',
        'moneda_referencia',
        'actualizado_en',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.ciclo_clave, 40) &&
      (item.presupuesto_global_centavos === null ||
        isCentavos(item.presupuesto_global_centavos, true)) &&
      isMoneda(item.moneda_referencia) &&
      isSafeTimestamp(item.actualizado_en),
  );
  if (!presRes.ok) return presRes;
  if (
    !checkUnique(presRes.value, (p) => p.id, 'presupuestos_ciclo').ok ||
    !checkUnique(presRes.value, (p) => p.ciclo_clave, 'presupuestos_ciclo.ciclo_clave').ok
  ) {
    return { ok: false, error: 'Presupuestos de ciclo duplicados en el respaldo.' };
  }

  const topesRes = validateArray<TopeCategoria>(
    parsed.data.topes_categoria,
    'topes_categoria',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'ciclo_clave',
        'categoria_id',
        'tope_centavos',
        'moneda_referencia',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.ciclo_clave, 40) &&
      isNonEmptyString(item.categoria_id, 100) &&
      catIds.has(item.categoria_id) &&
      isCentavos(item.tope_centavos, true) &&
      isMoneda(item.moneda_referencia),
  );
  if (!topesRes.ok) return topesRes;
  if (
    !checkUnique(topesRes.value, (t) => t.id, 'topes_categoria').ok ||
    !checkUnique(topesRes.value, (t) => `${t.ciclo_clave}::${t.categoria_id}`, 'topes_categoria').ok
  ) {
    return { ok: false, error: 'Topes de categoría duplicados en el respaldo.' };
  }

  const movsRes = validateArray<Movimiento>(
    parsed.data.movimientos,
    'movimientos',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'tipo',
        'fecha',
        'categoria_id',
        'metodo_pago',
        'monto_original_centavos',
        'moneda_original',
        'tipo_tasa',
        'tasa_aplicada_escala4',
        'monto_ves_centavos',
        'monto_usd_centavos',
        'nota',
        'origen_tipo',
        'origen_id',
        'creado_en',
        'actualizado_en',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isTipoMov(item.tipo) &&
      isSafeDate(item.fecha) &&
      isNonEmptyString(item.categoria_id, 100) &&
      catIds.has(item.categoria_id) &&
      isMetodoPago(item.metodo_pago) &&
      isCentavos(item.monto_original_centavos, false) &&
      isMoneda(item.moneda_original) &&
      isTipoTasa(item.tipo_tasa) &&
      isTasa(item.tasa_aplicada_escala4) &&
      isCentavos(item.monto_ves_centavos, true) &&
      isCentavos(item.monto_usd_centavos, true) &&
      !(item.monto_ves_centavos === 0 && item.monto_usd_centavos === 0) &&
      isStringMax(item.nota, 240) &&
      ['MANUAL', 'GASTO_FIJO', 'CUOTA', 'ABONO_DEUDA', 'INICIAL_CUOTA'].includes(
        String(item.origen_tipo),
      ) &&
      (item.origen_tipo === 'MANUAL'
        ? item.origen_id === null
        : isNonEmptyString(item.origen_id, 100)) &&
      isSafeTimestamp(item.creado_en) &&
      isSafeTimestamp(item.actualizado_en),
  );
  if (!movsRes.ok) return movsRes;
  const movIdsRes = checkUnique(movsRes.value, (m) => m.id, 'movimientos');
  if (!movIdsRes.ok) return movIdsRes;
  const movIds = movIdsRes.value;

  const fijosRes = validateArray<GastoFijoRecurrente>(
    parsed.data.gastos_fijos,
    'gastos_fijos',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'concepto',
        'categoria_id',
        'dia_vencimiento',
        'frecuencia',
        'monto_estimado_centavos',
        'moneda_estimada',
        'metodo_pago_sugerido',
        'activo',
        'creado_en',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.concepto, 80) &&
      isNonEmptyString(item.categoria_id, 100) &&
      catIds.has(item.categoria_id) &&
      typeof item.dia_vencimiento === 'number' &&
      Number.isInteger(item.dia_vencimiento) &&
      item.dia_vencimiento >= 1 &&
      item.dia_vencimiento <= 31 &&
      (item.frecuencia === 'MENSUAL' || item.frecuencia === 'QUINCENAL') &&
      isCentavos(item.monto_estimado_centavos, false) &&
      isMoneda(item.moneda_estimada) &&
      isMetodoPago(item.metodo_pago_sugerido) &&
      typeof item.activo === 'boolean' &&
      isSafeTimestamp(item.creado_en),
  );
  if (!fijosRes.ok) return fijosRes;
  const fijoIdsRes = checkUnique(fijosRes.value, (f) => f.id, 'gastos_fijos');
  if (!fijoIdsRes.ok) return fijoIdsRes;
  const fijoIds = fijoIdsRes.value;

  const instRes = validateArray<InstanciaGastoFijo>(
    parsed.data.instancias_gastos_fijos,
    'instancias_gastos_fijos',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'gasto_fijo_id',
        'ciclo_clave',
        'fecha_vencimiento',
        'estado',
        'movimiento_id',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.gasto_fijo_id, 100) &&
      fijoIds.has(item.gasto_fijo_id) &&
      isNonEmptyString(item.ciclo_clave, 40) &&
      isSafeDate(item.fecha_vencimiento) &&
      ['POR_CONFIRMAR', 'PAGADO', 'OMITIDO'].includes(String(item.estado)) &&
      (item.movimiento_id === null ||
        (isNonEmptyString(item.movimiento_id, 100) && movIds.has(item.movimiento_id))),
  );
  if (!instRes.ok) return instRes;
  const instIdsRes = checkUnique(instRes.value, (i) => i.id, 'instancias_gastos_fijos');
  if (!instIdsRes.ok) return instIdsRes;
  if (
    !checkUnique(
      instRes.value,
      (i) => `${i.gasto_fijo_id}::${i.fecha_vencimiento}`,
      'instancias_gastos_fijos',
    ).ok
  ) {
    return { ok: false, error: 'Instancias de gastos fijos duplicadas en el respaldo.' };
  }

  const comprasRes = validateArray<CompraEnCuotas>(
    parsed.data.compras_cuotas,
    'compras_cuotas',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'concepto',
        'categoria_id',
        'fecha_compra',
        'moneda_anclaje',
        'monto_total_centavos',
        'monto_inicial_centavos',
        'cantidad_cuotas',
        'frecuencia_dias',
        'movimiento_inicial_id',
        'creado_en',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.concepto, 80) &&
      isNonEmptyString(item.categoria_id, 100) &&
      catIds.has(item.categoria_id) &&
      isSafeDate(item.fecha_compra) &&
      isMoneda(item.moneda_anclaje) &&
      isCentavos(item.monto_total_centavos, false) &&
      isCentavos(item.monto_inicial_centavos, true) &&
      Number(item.monto_inicial_centavos) < Number(item.monto_total_centavos) &&
      typeof item.cantidad_cuotas === 'number' &&
      Number.isInteger(item.cantidad_cuotas) &&
      item.cantidad_cuotas >= 1 &&
      item.cantidad_cuotas <= 24 &&
      typeof item.frecuencia_dias === 'number' &&
      Number.isInteger(item.frecuencia_dias) &&
      item.frecuencia_dias >= 1 &&
      item.frecuencia_dias <= 90 &&
      (item.movimiento_inicial_id === null ||
        (isNonEmptyString(item.movimiento_inicial_id, 100) &&
          movIds.has(item.movimiento_inicial_id))) &&
      isSafeTimestamp(item.creado_en),
  );
  if (!comprasRes.ok) return comprasRes;
  const compraIdsRes = checkUnique(comprasRes.value, (c) => c.id, 'compras_cuotas');
  if (!compraIdsRes.ok) return compraIdsRes;
  const compraIds = compraIdsRes.value;

  const cuotasRes = validateArray<Cuota>(
    parsed.data.cuotas,
    'cuotas',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'compra_cuotas_id',
        'numero',
        'fecha_vencimiento',
        'monto_centavos',
        'moneda_anclaje',
        'estado',
        'movimiento_id',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.compra_cuotas_id, 100) &&
      compraIds.has(item.compra_cuotas_id) &&
      typeof item.numero === 'number' &&
      Number.isInteger(item.numero) &&
      item.numero >= 1 &&
      item.numero <= 24 &&
      isSafeDate(item.fecha_vencimiento) &&
      isCentavos(item.monto_centavos, false) &&
      isMoneda(item.moneda_anclaje) &&
      (item.estado === 'PENDIENTE' || item.estado === 'PAGADA') &&
      (item.movimiento_id === null ||
        (isNonEmptyString(item.movimiento_id, 100) && movIds.has(item.movimiento_id))),
  );
  if (!cuotasRes.ok) return cuotasRes;
  const cuotaIdsRes = checkUnique(cuotasRes.value, (c) => c.id, 'cuotas');
  if (!cuotaIdsRes.ok) return cuotaIdsRes;

  const deudasRes = validateArray<DeudaFiado>(parsed.data.deudas_fiado, 'deudas_fiado', (item) => {
    if (
      !isPlainObject(item) ||
      !hasExactKeys(item, [
        'id',
        'direccion',
        'contraparte',
        'concepto',
        'moneda_anclaje',
        'monto_original_centavos',
        'saldo_pendiente_centavos',
        'fecha_objetivo',
        'estado',
        'creado_en',
      ]) ||
      !isNonEmptyString(item.id, 100) ||
      !(item.direccion === 'DEBO' || item.direccion === 'ME_DEBEN') ||
      !isNonEmptyString(item.contraparte, 80) ||
      !isNonEmptyString(item.concepto, 120) ||
      !isMoneda(item.moneda_anclaje) ||
      !isCentavos(item.monto_original_centavos, false) ||
      !isCentavos(item.saldo_pendiente_centavos, true) ||
      !(item.fecha_objetivo === null || isSafeDate(item.fecha_objetivo)) ||
      !['PENDIENTE', 'PARCIAL', 'SALDADA'].includes(String(item.estado)) ||
      !isSafeTimestamp(item.creado_en)
    ) {
      return false;
    }
    const orig = item.monto_original_centavos;
    const saldo = item.saldo_pendiente_centavos;
    if (saldo > orig) return false;
    if (item.estado === 'SALDADA' && saldo !== 0) return false;
    if (item.estado === 'PENDIENTE' && saldo !== orig) return false;
    if (item.estado === 'PARCIAL' && (saldo <= 0 || saldo >= orig)) return false;
    return true;
  });
  if (!deudasRes.ok) return deudasRes;
  const deudaIdsRes = checkUnique(deudasRes.value, (d) => d.id, 'deudas_fiado');
  if (!deudaIdsRes.ok) return deudaIdsRes;
  const deudaIds = deudaIdsRes.value;

  const abonosRes = validateArray<AbonoDeuda>(
    parsed.data.abonos_deuda,
    'abonos_deuda',
    (item) =>
      isPlainObject(item) &&
      hasExactKeys(item, [
        'id',
        'deuda_id',
        'fecha',
        'monto_pagado_centavos',
        'moneda_pagada',
        'tipo_tasa',
        'tasa_aplicada_escala4',
        'equivalente_anclaje_centavos',
        'movimiento_id',
        'creado_en',
      ]) &&
      isNonEmptyString(item.id, 100) &&
      isNonEmptyString(item.deuda_id, 100) &&
      deudaIds.has(item.deuda_id) &&
      isSafeDate(item.fecha) &&
      isCentavos(item.monto_pagado_centavos, false) &&
      isMoneda(item.moneda_pagada) &&
      isTipoTasa(item.tipo_tasa) &&
      isTasa(item.tasa_aplicada_escala4) &&
      isCentavos(item.equivalente_anclaje_centavos, false) &&
      isNonEmptyString(item.movimiento_id, 100) &&
      movIds.has(item.movimiento_id) &&
      isSafeTimestamp(item.creado_en),
  );
  if (!abonosRes.ok) return abonosRes;
  const abonoIdsRes = checkUnique(abonosRes.value, (a) => a.id, 'abonos_deuda');
  if (!abonoIdsRes.ok) return abonoIdsRes;

  // Cross-validate movimientos.origen_id against target stores
  for (const m of movsRes.value) {
    if (m.origen_tipo === 'GASTO_FIJO' && (!m.origen_id || !instIdsRes.value.has(m.origen_id))) {
      return { ok: false, error: 'Movimiento vinculado a gasto fijo inexistente.' };
    }
    if (m.origen_tipo === 'CUOTA' && (!m.origen_id || !cuotaIdsRes.value.has(m.origen_id))) {
      return { ok: false, error: 'Movimiento vinculado a cuota inexistente.' };
    }
    if (m.origen_tipo === 'INICIAL_CUOTA' && (!m.origen_id || !compraIds.has(m.origen_id))) {
      return { ok: false, error: 'Movimiento de inicial vinculado a compra inexistente.' };
    }
    if (m.origen_tipo === 'ABONO_DEUDA' && (!m.origen_id || !abonoIdsRes.value.has(m.origen_id))) {
      return { ok: false, error: 'Movimiento vinculado a abono inexistente.' };
    }
  }

  return {
    ok: true,
    value: {
      app: APP_ID,
      schema_version: parsed.schema_version,
      exported_at: parsed.exported_at,
      data: {
        configuracion_app: cfgRes.value,
        tasas_activas: tasasRes.value,
        historial_tasas: histRes.value,
        categorias: catsRes.value,
        presupuestos_ciclo: presRes.value,
        topes_categoria: topesRes.value,
        movimientos: movsRes.value,
        gastos_fijos: fijosRes.value,
        instancias_gastos_fijos: instRes.value,
        compras_cuotas: comprasRes.value,
        cuotas: cuotasRes.value,
        deudas_fiado: deudasRes.value,
        abonos_deuda: abonosRes.value,
      },
    },
  };
}

export function migrateBackup(backup: RespaldoJSON): ValidationResult<RespaldoJSON> {
  const major = Number(backup.schema_version.split('.')[0]);
  if (!Number.isInteger(major) || major < 1) {
    return { ok: false, error: `Versión de respaldo inválida: ${backup.schema_version}` };
  }
  if (major > 1) {
    return {
      ok: false,
      error: `Este respaldo usa una versión más reciente (${backup.schema_version}). Actualiza Mili para importarlo.`,
    };
  }
  return { ok: true, value: backup };
}

export function validateDolarApiResponse(
  raw: unknown,
): ValidationResult<{ valor_escala4: number; fuente_fecha: string }> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'La respuesta del servicio de tasa no es un objeto válido.' };
  }
  const promedio = typeof raw.promedio === 'number' ? raw.promedio : null;
  const venta = typeof raw.venta === 'number' ? raw.venta : null;
  const chosen =
    promedio !== null && promedio > 0 ? promedio : venta !== null && venta > 0 ? venta : null;
  if (chosen === null) {
    return { ok: false, error: 'El servicio no devolvió una tasa BCV válida.' };
  }
  const escala4 = decimalNumberToTasaEscala4(chosen);
  if (escala4 === null) {
    return { ok: false, error: 'La tasa recibida está fuera del rango permitido.' };
  }
  const fuenteFecha =
    typeof raw.fechaActualizacion === 'string' && !Number.isNaN(Date.parse(raw.fechaActualizacion))
      ? raw.fechaActualizacion
      : new Date().toISOString();
  return { ok: true, value: { valor_escala4: escala4, fuente_fecha: fuenteFecha } };
}
