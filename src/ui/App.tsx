import { useCallback, useEffect, useState } from 'react';
import type { Movimiento } from '../domain/models';
import { formatTasa } from '../domain/money';
import { applyTasaExterna, fetchBcvProposal, updateConfiguracion } from '../application/tasas';
import { db as defaultDb, requestPersistentStorage, type MiliDB } from '../infrastructure/db';
import { DolarApiClient, type RateProvider } from '../infrastructure/dolarApiClient';
import { usePwaUpdate } from '../sw-update';
import { AnotarSheet } from './components/AnotarSheet';
import { BottomNav, type TabId } from './components/BottomNav';
import { EyeIcon } from './components/Icons';
import { RateBar } from './components/RateBar';
import { Sheet } from './components/Sheet';
import { Toast, type ToastMessage } from './components/Toast';
import { useAppData } from './hooks/useAppData';
import { InicioScreen } from './screens/InicioScreen';
import { LibretaScreen } from './screens/LibretaScreen';
import { MovimientosScreen } from './screens/MovimientosScreen';
import { PendientesScreen } from './screens/PendientesScreen';

interface AppProps {
  database?: MiliDB;
  rateProvider?: RateProvider;
}

const defaultRateProvider = new DolarApiClient();

export function App({ database = defaultDb, rateProvider = defaultRateProvider }: AppProps) {
  const { state, refresh, moveCycle } = useAppData(database);
  const { updateAvailable, applyUpdate } = usePwaUpdate();

  const [tab, setTab] = useState<TabId>('inicio');
  const [anotarOpen, setAnotarOpen] = useState(false);
  const [editingMov, setEditingMov] = useState<Movimiento | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [applyingRate, setApplyingRate] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [quickProposal, setQuickProposal] = useState<{
    valor_escala4: number;
    fuente_fecha: string;
    variacion_pct: number | null;
    requiere_confirmacion_brusca: boolean;
  } | null>(null);

  const notify = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  async function toggleDiscreto() {
    if (!state.config) return;
    try {
      await updateConfiguracion(database, { modo_discreto: !state.config.modo_discreto });
      refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo cambiar modo discreto.', 'error');
    }
  }

  async function handleQuickSync() {
    setSyncing(true);
    try {
      const prop = await fetchBcvProposal(database, rateProvider);
      setQuickProposal(prop);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Sin conexión. Ajusta la tasa manualmente en Libreta.',
        'error',
      );
    } finally {
      setSyncing(false);
    }
  }

  async function confirmQuickProposal() {
    if (!quickProposal || applyingRate) return;
    setApplyingRate(true);
    try {
      await applyTasaExterna(database, quickProposal.valor_escala4, quickProposal.fuente_fecha);
      setQuickProposal(null);
      refresh();
      notify('Tasa BCV actualizada.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo aplicar la tasa.', 'error');
    } finally {
      setApplyingRate(false);
    }
  }

  const pendingCount = state.alertas.vencidos.length + state.alertas.proximos.length;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-top">
          <div className="brand">
            <img className="brand-mark" src="/icons/icon-192.svg" alt="" width="32" height="32" />
            <div>
              <h1 className="brand-title">Mili</h1>
              <p className="brand-sub">Mi Libretica</p>
            </div>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label={state.config?.modo_discreto ? 'Mostrar montos' : 'Ocultar montos'}
              aria-pressed={Boolean(state.config?.modo_discreto)}
              onClick={toggleDiscreto}
            >
              <EyeIcon off={Boolean(state.config?.modo_discreto)} />
            </button>
          </div>
        </div>
        <RateBar
          tasas={state.tasas}
          syncing={syncing}
          onSyncBcv={handleQuickSync}
          onOpenRates={() => setTab('libreta')}
        />
      </header>

      <Toast message={toast} onDismiss={() => setToast(null)} />

      <main className="main-content">
        {updateAvailable && (
          <div className="banner banner-info" role="status">
            <span>Hay una nueva versión lista de Mili.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={applyUpdate}>
              Actualizar ahora
            </button>
          </div>
        )}

        {state.loading ? (
          <section className="card empty-state" aria-label="Cargando">
            <p className="muted">Abriendo tu libretica...</p>
          </section>
        ) : state.error ? (
          <section className="card empty-state" role="alert">
            <h2>No pudimos abrir tus datos</h2>
            <p className="muted">{state.error}</p>
            <button type="button" className="btn btn-primary" onClick={refresh}>
              Reintentar
            </button>
          </section>
        ) : (
          <>
            {tab === 'inicio' && (
              <InicioScreen
                data={state}
                onMoveCycle={moveCycle}
                onOpenAnotar={() => {
                  setEditingMov(null);
                  setAnotarOpen(true);
                }}
                onOpenPendientes={() => setTab('pendientes')}
                onOpenRespaldos={() => setTab('libreta')}
                onOpenRates={() => setTab('libreta')}
              />
            )}
            {tab === 'movimientos' && (
              <MovimientosScreen
                data={state}
                database={database}
                onMoveCycle={moveCycle}
                onEditMovimiento={(m) => {
                  setEditingMov(m);
                  setAnotarOpen(true);
                }}
                onDeleted={(msg) => {
                  refresh();
                  notify(msg);
                }}
                onDeleteError={(msg) => notify(msg, 'error')}
                onOpenAnotar={() => {
                  setEditingMov(null);
                  setAnotarOpen(true);
                }}
              />
            )}
            {tab === 'pendientes' && (
              <PendientesScreen
                data={state}
                database={database}
                onNotify={notify}
                onDataChanged={refresh}
              />
            )}
            {tab === 'libreta' && (
              <LibretaScreen
                data={state}
                database={database}
                rateProvider={rateProvider}
                onNotify={notify}
                onDataChanged={refresh}
              />
            )}
          </>
        )}
      </main>

      <BottomNav
        activeTab={tab}
        onSelectTab={setTab}
        onOpenAnotar={() => {
          setEditingMov(null);
          setAnotarOpen(true);
        }}
        pendingCount={pendingCount}
      />

      {state.config && (
        <AnotarSheet
          open={anotarOpen}
          database={database}
          categorias={state.categorias}
          tasas={state.tasas}
          defaultTipoTasa={state.config.tipo_tasa_defecto}
          editing={editingMov}
          onClose={() => {
            setAnotarOpen(false);
            setEditingMov(null);
          }}
          onSaved={(msg) => {
            refresh();
            notify(msg);
          }}
        />
      )}

      <Sheet
        open={quickProposal !== null}
        title="Confirmar tasa BCV"
        onClose={() => setQuickProposal(null)}
      >
        {quickProposal && (
          <div className="stack-md">
            <p>
              Tasa encontrada:{' '}
              <strong className="tabular">{formatTasa(quickProposal.valor_escala4)} Bs./USD</strong>
            </p>
            {quickProposal.requiere_confirmacion_brusca && quickProposal.variacion_pct !== null && (
              <p className="field-error" role="alert">
                Variación inusual de {quickProposal.variacion_pct.toFixed(1)}% frente a la tasa
                guardada. Confirma que sea correcta antes de aplicarla.
              </p>
            )}
            <div className="row">
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => setQuickProposal(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={confirmQuickProposal}
                disabled={applyingRate}
              >
                {applyingRate ? 'Aplicando...' : 'Aplicar tasa'}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
