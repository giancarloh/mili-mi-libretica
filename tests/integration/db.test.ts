import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type MiliDB } from '../../src/infrastructure/db';
import { ensureInitialSeed } from '../../src/infrastructure/seed';

describe('MiliDB IndexedDB schema & seed (ADR-002)', () => {
  let db: MiliDB;

  beforeEach(() => {
    db = createDb(`mili-test-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('seeds initial config and Venezuelan household categories idempotently', async () => {
    await ensureInitialSeed(db);
    await ensureInitialSeed(db);

    const cfg = await db.configuracion_app.get('default');
    expect(cfg).toBeDefined();
    expect(cfg?.moneda_referencia).toBe('USD');
    expect(cfg?.modalidad_ciclo).toBe('QUINCENAL');
    expect(cfg?.umbral_dias_respaldo).toBe(7);

    const cats = await db.categorias.toArray();
    const names = cats.map((c) => c.nombre);
    expect(names).toContain('Mercado / Alimentos');
    expect(names).toContain('Servicios');
    expect(names).toContain('Remesa');
    expect(new Set(cats.map((c) => c.id)).size).toBe(cats.length);
  });

  it('enforces compound unique constraint on instancias_gastos_fijos [gasto_fijo_id+fecha_vencimiento]', async () => {
    await db.instancias_gastos_fijos.add({
      id: 'i-1',
      gasto_fijo_id: 'f-1',
      ciclo_clave: '2026-12-Q2',
      fecha_vencimiento: '2026-12-28',
      estado: 'POR_CONFIRMAR',
      movimiento_id: null,
    });
    await expect(
      db.instancias_gastos_fijos.add({
        id: 'i-2',
        gasto_fijo_id: 'f-1',
        ciclo_clave: '2026-12-Q2',
        fecha_vencimiento: '2026-12-28',
        estado: 'POR_CONFIRMAR',
        movimiento_id: null,
      }),
    ).rejects.toThrow();
  });
});
