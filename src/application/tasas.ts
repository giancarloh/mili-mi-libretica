import type {
  ConfiguracionApp,
  RegistroHistorialTasa,
  TasaActiva,
  TipoTasa,
} from '../domain/models';
import { calcularVariacionPct } from '../domain/money';
import type { MiliDB } from '../infrastructure/db';
import type { RateProvider } from '../infrastructure/dolarApiClient';
import { createDefaultConfig } from '../infrastructure/seed';
import { generateId } from './ids';

export async function getTasasActivas(db: MiliDB): Promise<Record<TipoTasa, TasaActiva | null>> {
  const rows = await db.tasas_activas.toArray();
  return {
    BCV: rows.find((r) => r.tipo === 'BCV') ?? null,
    PERSONALIZADA: rows.find((r) => r.tipo === 'PERSONALIZADA') ?? null,
  };
}

export async function saveTasaManual(
  db: MiliDB,
  tipo: TipoTasa,
  valor_escala4: number,
): Promise<TasaActiva> {
  if (!Number.isInteger(valor_escala4) || valor_escala4 <= 0) {
    throw new Error('Ingresa una tasa válida mayor a 0.');
  }
  const now = new Date().toISOString();
  const tasa: TasaActiva = {
    tipo,
    valor_escala4,
    origen: 'MANUAL',
    fuente_fecha: null,
    actualizada_en: now,
  };
  await db.transaction('rw', db.tasas_activas, db.historial_tasas, async () => {
    await db.tasas_activas.put(tasa);
    await db.historial_tasas.add({
      id: generateId(),
      tipo,
      valor_escala4,
      origen: 'MANUAL',
      registrada_en: now,
    });
  });
  return tasa;
}

export async function fetchBcvProposal(
  db: MiliDB,
  provider: RateProvider,
): Promise<{
  valor_escala4: number;
  fuente_fecha: string;
  variacion_pct: number | null;
  requiere_confirmacion_brusca: boolean;
}> {
  const quote = await provider.fetchOficialBcv();
  const current = await db.tasas_activas.get('BCV');
  if (!current) {
    return {
      valor_escala4: quote.valor_escala4,
      fuente_fecha: quote.fuente_fecha,
      variacion_pct: null,
      requiere_confirmacion_brusca: false,
    };
  }
  const variacionPct = calcularVariacionPct(current.valor_escala4, quote.valor_escala4);
  return {
    valor_escala4: quote.valor_escala4,
    fuente_fecha: quote.fuente_fecha,
    variacion_pct: variacionPct,
    requiere_confirmacion_brusca: variacionPct > 20,
  };
}

export async function applyTasaExterna(
  db: MiliDB,
  valor_escala4: number,
  fuente_fecha: string,
): Promise<TasaActiva> {
  if (!Number.isInteger(valor_escala4) || valor_escala4 <= 0) {
    throw new Error('La tasa a aplicar no es válida.');
  }
  const now = new Date().toISOString();
  const tasa: TasaActiva = {
    tipo: 'BCV',
    valor_escala4,
    origen: 'API_EXTERNA',
    fuente_fecha,
    actualizada_en: now,
  };
  await db.transaction('rw', db.tasas_activas, db.historial_tasas, async () => {
    await db.tasas_activas.put(tasa);
    await db.historial_tasas.add({
      id: generateId(),
      tipo: 'BCV',
      valor_escala4,
      origen: 'API_EXTERNA',
      registrada_en: now,
    });
  });
  return tasa;
}

export async function listHistorialTasas(db: MiliDB): Promise<RegistroHistorialTasa[]> {
  return await db.historial_tasas.orderBy('registrada_en').reverse().limit(100).toArray();
}

export async function getConfiguracion(db: MiliDB): Promise<ConfiguracionApp> {
  const existing = await db.configuracion_app.get('default');
  if (existing) return existing;
  const fresh = createDefaultConfig();
  await db.configuracion_app.put(fresh);
  return fresh;
}

export async function updateConfiguracion(
  db: MiliDB,
  patch: Partial<Omit<ConfiguracionApp, 'id' | 'actualizada_en'>>,
): Promise<ConfiguracionApp> {
  if (
    patch.dia_corte !== undefined &&
    (!Number.isInteger(patch.dia_corte) || patch.dia_corte < 1 || patch.dia_corte > 28)
  ) {
    throw new Error('El día de corte debe estar entre 1 y 28 para funcionar en todos los meses.');
  }
  if (
    patch.umbral_dias_respaldo !== undefined &&
    (patch.umbral_dias_respaldo < 1 || patch.umbral_dias_respaldo > 90)
  ) {
    throw new Error('El recordatorio de respaldo debe estar entre 1 y 90 días.');
  }
  if (
    patch.aviso_vencimiento_dias !== undefined &&
    (patch.aviso_vencimiento_dias < 0 || patch.aviso_vencimiento_dias > 30)
  ) {
    throw new Error('El aviso de vencimiento debe estar entre 0 y 30 días.');
  }
  const current = await getConfiguracion(db);
  const updated: ConfiguracionApp = {
    ...current,
    ...patch,
    id: 'default',
    actualizada_en: new Date().toISOString(),
  };
  await db.configuracion_app.put(updated);
  return updated;
}
