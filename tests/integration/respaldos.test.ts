import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type MiliDB } from '../../src/infrastructure/db';
import { ensureInitialSeed } from '../../src/infrastructure/seed';
import { saveTasaManual } from '../../src/application/tasas';
import { createMovimiento } from '../../src/application/movimientos';
import {
  buildBackupJson,
  restoreBackup,
  shouldRemindBackup,
} from '../../src/application/respaldos';

describe('backup JSON restore replace/merge & reminder (US-17, US-18)', () => {
  let dbA: MiliDB;
  let dbB: MiliDB;

  beforeEach(async () => {
    dbA = createDb(`mili-bk-a-${crypto.randomUUID()}`);
    dbB = createDb(`mili-bk-b-${crypto.randomUUID()}`);
    await ensureInitialSeed(dbA);
    await ensureInitialSeed(dbB);
    await saveTasaManual(dbA, 'BCV', 500000);
    await saveTasaManual(dbB, 'BCV', 500000);
  });

  afterEach(async () => {
    await dbA.delete();
    await dbB.delete();
  });

  it('merges without duplicating existing IDs and replaces atomically', async () => {
    const m1 = await createMovimiento(dbA, {
      tipo: 'GASTO',
      fecha: '2026-12-27',
      categoria_id: 'cat-mercado',
      metodo_pago: 'PAGO_MOVIL',
      monto_original_centavos: 1000,
      moneda_original: 'USD',
      tipo_tasa: 'BCV',
      nota: 'A',
    });
    const m2 = await createMovimiento(dbA, {
      tipo: 'GASTO',
      fecha: '2026-12-27',
      categoria_id: 'cat-servicios',
      metodo_pago: 'PAGO_MOVIL',
      monto_original_centavos: 2000,
      moneda_original: 'USD',
      tipo_tasa: 'BCV',
      nota: 'B',
    });
    const backup = await buildBackupJson(dbA);

    // Seed dbB with B (same ID) + C (new ID)
    await dbB.movimientos.add({ ...m2 });
    const m3 = await createMovimiento(dbB, {
      tipo: 'GASTO',
      fecha: '2026-12-27',
      categoria_id: 'cat-hogar',
      metodo_pago: 'EFECTIVO_USD',
      monto_original_centavos: 3000,
      moneda_original: 'USD',
      tipo_tasa: 'BCV',
      nota: 'C',
    });

    const mergeRes = await restoreBackup(dbB, backup, 'FUSIONAR');
    expect(mergeRes.agregados).toBeGreaterThanOrEqual(1);
    const mergedIds = (await dbB.movimientos.toArray()).map((m) => m.id).sort();
    expect(mergedIds).toEqual([m1.id, m2.id, m3.id].sort());

    await restoreBackup(dbB, backup, 'REEMPLAZAR');
    const replacedIds = (await dbB.movimientos.toArray()).map((m) => m.id).sort();
    expect(replacedIds).toEqual([m1.id, m2.id].sort());
  });

  it('triggers backup reminder after 7 days or when >= 5 movements with no backup', async () => {
    const cfg = (await dbA.configuracion_app.get('default'))!;
    expect(shouldRemindBackup(cfg, 4, new Date('2026-12-27T12:00:00Z'))).toBe(false);
    expect(shouldRemindBackup(cfg, 5, new Date('2026-12-27T12:00:00Z'))).toBe(true);
    expect(
      shouldRemindBackup(
        { ...cfg, ultima_exportacion_en: '2026-12-19T12:00:00.000Z' },
        1,
        new Date('2026-12-27T12:00:00Z'),
      ),
    ).toBe(true);
    expect(
      shouldRemindBackup(
        { ...cfg, ultima_exportacion_en: '2026-12-25T12:00:00.000Z' },
        20,
        new Date('2026-12-27T12:00:00Z'),
      ),
    ).toBe(false);
  });
});
