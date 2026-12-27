import type { Categoria, ConfiguracionApp } from '../domain/models';
import type { MiliDB } from './db';

export const DEFAULT_CATEGORIAS: readonly Categoria[] = [
  {
    id: 'cat-mercado',
    nombre: 'Mercado / Alimentos',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 1,
  },
  {
    id: 'cat-servicios',
    nombre: 'Servicios',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 2,
  },
  {
    id: 'cat-transporte',
    nombre: 'Transporte',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 3,
  },
  {
    id: 'cat-salud',
    nombre: 'Salud / Farmacia',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 4,
  },
  {
    id: 'cat-colegio',
    nombre: 'Colegio / Niños',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 5,
  },
  {
    id: 'cat-hogar',
    nombre: 'Hogar / Limpieza',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 6,
  },
  {
    id: 'cat-cuidado',
    nombre: 'Cuidado personal',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 7,
  },
  {
    id: 'cat-deudas-cuotas',
    nombre: 'Deudas / Cuotas',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 8,
  },
  {
    id: 'cat-otros-gastos',
    nombre: 'Otros gastos',
    tipo: 'GASTO',
    es_sistema: true,
    archivada: false,
    orden: 9,
  },
  {
    id: 'cat-sueldo',
    nombre: 'Sueldo',
    tipo: 'INGRESO',
    es_sistema: true,
    archivada: false,
    orden: 1,
  },
  {
    id: 'cat-remesa',
    nombre: 'Remesa',
    tipo: 'INGRESO',
    es_sistema: true,
    archivada: false,
    orden: 2,
  },
  {
    id: 'cat-extras',
    nombre: 'Bonos / Extras',
    tipo: 'INGRESO',
    es_sistema: true,
    archivada: false,
    orden: 3,
  },
  {
    id: 'cat-cobro-deuda',
    nombre: 'Cobro de deuda',
    tipo: 'INGRESO',
    es_sistema: true,
    archivada: false,
    orden: 4,
  },
  {
    id: 'cat-otros-ingresos',
    nombre: 'Otros ingresos',
    tipo: 'INGRESO',
    es_sistema: true,
    archivada: false,
    orden: 5,
  },
] as const;

export function createDefaultConfig(nowISO: string = new Date().toISOString()): ConfiguracionApp {
  return {
    id: 'default',
    moneda_referencia: 'USD',
    tipo_tasa_defecto: 'BCV',
    modalidad_ciclo: 'QUINCENAL',
    dia_corte: 1,
    modo_discreto: false,
    umbral_dias_respaldo: 7,
    aviso_vencimiento_dias: 3,
    ultima_exportacion_en: null,
    actualizada_en: nowISO,
  };
}

export async function ensureInitialSeed(database: MiliDB): Promise<void> {
  await database.transaction('rw', database.configuracion_app, database.categorias, async () => {
    const existingCfg = await database.configuracion_app.get('default');
    if (!existingCfg) {
      await database.configuracion_app.add(createDefaultConfig());
    }
    const existingCount = await database.categorias.count();
    if (existingCount === 0) {
      await database.categorias.bulkAdd([...DEFAULT_CATEGORIAS]);
    }
  });
}
