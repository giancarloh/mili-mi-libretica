import { useCallback, useEffect, useState } from 'react';
import { getCycleForDate, shiftCycle, todayLocalISO, type CicloInfo } from '../../domain/cycles';
import type {
  Categoria,
  CompraEnCuotas,
  ConfiguracionApp,
  Cuota,
  DeudaFiado,
  GastoFijoRecurrente,
  InstanciaGastoFijo,
  Movimiento,
  RegistroHistorialTasa,
  TasaActiva,
  TipoTasa,
} from '../../domain/models';
import { listCategorias } from '../../application/categorias';
import { ensureInstanciasFijosForCiclo } from '../../application/compromisos';
import { listMovimientosByCiclo } from '../../application/movimientos';
import { shouldRemindBackup } from '../../application/respaldos';
import {
  getAlertasVencimiento,
  getCicloResumen,
  type AlertaItem,
  type CicloResumen,
} from '../../application/resumen';
import { getConfiguracion, getTasasActivas, listHistorialTasas } from '../../application/tasas';
import type { MiliDB } from '../../infrastructure/db';
import { ensureInitialSeed } from '../../infrastructure/seed';
import { logEvent } from '../../infrastructure/logger';

export interface AppSnapshot {
  loading: boolean;
  error: string | null;
  config: ConfiguracionApp | null;
  tasas: Record<TipoTasa, TasaActiva | null>;
  historialTasas: RegistroHistorialTasa[];
  categorias: Categoria[];
  ciclo: CicloInfo | null;
  movimientos: Movimiento[];
  totalMovimientos: number;
  resumen: CicloResumen | null;
  alertas: { vencidos: AlertaItem[]; proximos: AlertaItem[] };
  gastosFijos: GastoFijoRecurrente[];
  instanciasFijos: InstanciaGastoFijo[];
  comprasCuotas: CompraEnCuotas[];
  cuotas: Cuota[];
  deudas: DeudaFiado[];
  recordarRespaldo: boolean;
}

export function useAppData(database: MiliDB) {
  const [anchorDate, setAnchorDate] = useState<string>(() => todayLocalISO());
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<AppSnapshot>({
    loading: true,
    error: null,
    config: null,
    tasas: { BCV: null, PERSONALIZADA: null },
    historialTasas: [],
    categorias: [],
    ciclo: null,
    movimientos: [],
    totalMovimientos: 0,
    resumen: null,
    alertas: { vencidos: [], proximos: [] },
    gastosFijos: [],
    instanciasFijos: [],
    comprasCuotas: [],
    cuotas: [],
    deudas: [],
    recordarRespaldo: false,
  });

  const refresh = useCallback(() => {
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        await ensureInitialSeed(database);
        const config = await getConfiguracion(database);
        const ciclo = getCycleForDate(anchorDate, config.modalidad_ciclo, config.dia_corte);
        await ensureInstanciasFijosForCiclo(database, ciclo);

        const [
          tasas,
          historialTasas,
          categorias,
          movimientos,
          totalMovimientos,
          resumen,
          alertas,
          gastosFijos,
          instanciasFijos,
          comprasCuotas,
          cuotas,
          deudas,
        ] = await Promise.all([
          getTasasActivas(database),
          listHistorialTasas(database),
          listCategorias(database),
          listMovimientosByCiclo(database, ciclo),
          database.movimientos.count(),
          getCicloResumen(database, ciclo, config.moneda_referencia),
          getAlertasVencimiento(database, todayLocalISO(), config.aviso_vencimiento_dias),
          database.gastos_fijos.toArray(),
          database.instancias_gastos_fijos.where('ciclo_clave').equals(ciclo.clave).toArray(),
          database.compras_cuotas.orderBy('fecha_compra').reverse().toArray(),
          database.cuotas.toArray(),
          database.deudas_fiado.toArray(),
        ]);

        if (cancelled) return;
        setState({
          loading: false,
          error: null,
          config,
          tasas,
          historialTasas,
          categorias,
          ciclo,
          movimientos,
          totalMovimientos,
          resumen,
          alertas,
          gastosFijos,
          instanciasFijos,
          comprasCuotas,
          cuotas,
          deudas,
          recordarRespaldo: shouldRemindBackup(config, totalMovimientos),
        });
      } catch (err) {
        logEvent('ERROR', 'app_data_load_failed', {
          message: err instanceof Error ? err.message : 'unknown',
        });
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: 'No se pudieron leer tus datos locales. Reintenta o restaura un respaldo JSON.',
          }));
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [database, anchorDate, tick]);

  const moveCycle = useCallback(
    (delta: -1 | 1) => {
      if (!state.ciclo || !state.config) return;
      const next = shiftCycle(
        state.ciclo,
        delta,
        state.config.modalidad_ciclo,
        state.config.dia_corte,
      );
      setAnchorDate(next.inicio);
    },
    [state.ciclo, state.config],
  );

  const resetCycleToToday = useCallback(() => {
    setAnchorDate(todayLocalISO());
  }, []);

  return { state, refresh, moveCycle, resetCycleToToday };
}
