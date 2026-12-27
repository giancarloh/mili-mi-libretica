import { afterEach, describe, expect, it } from 'vitest';
import { createDb } from '../../src/infrastructure/db';
import { ensureInitialSeed } from '../../src/infrastructure/seed';
import { saveTasaManual } from '../../src/application/tasas';
import { getCycleForDate } from '../../src/domain/cycles';
import { createMovimiento, listMovimientosByCiclo } from '../../src/application/movimientos';
import { getCicloResumen } from '../../src/application/resumen';
import { buildBackupJson, restoreBackup } from '../../src/application/respaldos';
import type { Movimiento } from '../../src/domain/models';

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

describe('local performance benchmarks (NFR-04, NFR-17, NFR-20)', () => {
  const dbs: ReturnType<typeof createDb>[] = [];

  afterEach(async () => {
    for (const d of dbs.splice(0)) await d.delete();
  });

  it('meets local query/summary latency and backup restore budget with 5,000 movements', async () => {
    const db = createDb(`mili-perf-${crypto.randomUUID()}`);
    dbs.push(db);
    await ensureInitialSeed(db);
    await saveTasaManual(db, 'BCV', 500000);

    const rows: Movimiento[] = Array.from({ length: 5000 }, (_, i) => {
      const month = String((i % 12) + 1).padStart(2, '0');
      const day = String((i % 28) + 1).padStart(2, '0');
      const isIncome = i % 10 === 0;
      return {
        id: `perf-${i}`,
        tipo: isIncome ? 'INGRESO' : 'GASTO',
        fecha: `2026-${month}-${day}`,
        categoria_id: isIncome ? 'cat-remesa' : 'cat-mercado',
        metodo_pago: 'PAGO_MOVIL',
        monto_original_centavos: 1000 + (i % 5000),
        moneda_original: 'USD',
        tipo_tasa: 'BCV',
        tasa_aplicada_escala4: 500000,
        monto_ves_centavos: (1000 + (i % 5000)) * 50,
        monto_usd_centavos: 1000 + (i % 5000),
        nota: `Compra #${i}`,
        origen_tipo: 'MANUAL',
        origen_id: null,
        creado_en: '2026-12-27T12:00:00.000Z',
        actualizado_en: '2026-12-27T12:00:00.000Z',
      };
    });
    await db.movimientos.bulkAdd(rows);

    const ciclo = getCycleForDate('2026-12-27', 'QUINCENAL', 1);
    const readTimes: number[] = [];
    const summaryTimes: number[] = [];
    for (let k = 0; k < 10; k += 1) {
      let t0 = performance.now();
      await listMovimientosByCiclo(db, ciclo);
      readTimes.push(performance.now() - t0);

      t0 = performance.now();
      await getCicloResumen(db, ciclo, 'USD');
      summaryTimes.push(performance.now() - t0);
    }
    const tWrite0 = performance.now();
    await createMovimiento(db, {
      tipo: 'GASTO',
      fecha: '2026-12-27',
      categoria_id: 'cat-mercado',
      metodo_pago: 'PAGO_MOVIL',
      monto_original_centavos: 2500,
      moneda_original: 'USD',
      tipo_tasa: 'BCV',
      nota: 'Nueva',
    });
    const writeMs = performance.now() - tWrite0;

    // Backup + restore timing (NFR-20 <= 5000 ms)
    const backup = await buildBackupJson(db);
    const dbRestore = createDb(`mili-restore-${crypto.randomUUID()}`);
    dbs.push(dbRestore);
    const tRes0 = performance.now();
    await restoreBackup(dbRestore, backup, 'REEMPLAZAR');
    const restoreMs = performance.now() - tRes0;

    expect(p95(readTimes)).toBeLessThanOrEqual(250); // generous ceiling for fake-indexeddb in CI JS
    expect(p95(summaryTimes)).toBeLessThanOrEqual(250);
    expect(writeMs).toBeLessThanOrEqual(250);
    expect(restoreMs).toBeLessThanOrEqual(5000);
    expect(await dbRestore.movimientos.count()).toBe(5001);
  }, 20_000);
});
