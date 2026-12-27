import { useEffect, useState, type FormEvent } from 'react';
import type { ModalidadCiclo, Moneda, TipoMovimiento, TipoTasa } from '../../domain/models';
import {
  centavosToInputString,
  formatTasa,
  parseMontoInputEsVE,
  parseTasaInputEsVE,
  tasaToInputString,
} from '../../domain/money';
import { createCategoria, toggleArchivarCategoria } from '../../application/categorias';
import { setPresupuestoGlobal, setTopeCategoria } from '../../application/resumen';
import {
  applyTasaExterna,
  fetchBcvProposal,
  saveTasaManual,
  updateConfiguracion,
} from '../../application/tasas';
import type { MiliDB } from '../../infrastructure/db';
import type { RateProvider } from '../../infrastructure/dolarApiClient';
import type { AppSnapshot } from '../hooks/useAppData';
import { BackupPanel } from '../components/BackupPanel';

interface LibretaScreenProps {
  data: AppSnapshot;
  database: MiliDB;
  rateProvider: RateProvider;
  onNotify: (msg: string, tone?: 'ok' | 'error') => void;
  onDataChanged: () => void;
}

export function LibretaScreen({
  data,
  database,
  rateProvider,
  onNotify,
  onDataChanged,
}: LibretaScreenProps) {
  const { config, tasas, historialTasas, categorias, ciclo, resumen } = data;
  const [bcvInput, setBcvInput] = useState('');
  const [persInput, setPersInput] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [proposal, setProposal] = useState<{
    valor_escala4: number;
    fuente_fecha: string;
    variacion_pct: number | null;
    requiere_confirmacion_brusca: boolean;
  } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [presInput, setPresInput] = useState('');
  const [topeCatId, setTopeCatId] = useState('cat-mercado');
  const [topeMontoRaw, setTopeMontoRaw] = useState('');
  const [nuevaCatNombre, setNuevaCatNombre] = useState('');
  const [nuevaCatTipo, setNuevaCatTipo] = useState<TipoMovimiento>('GASTO');
  const [corteInput, setCorteInput] = useState('1');

  useEffect(() => {
    if (tasas.BCV) setBcvInput(tasaToInputString(tasas.BCV.valor_escala4));
  }, [tasas.BCV]);

  useEffect(() => {
    if (tasas.PERSONALIZADA) setPersInput(tasaToInputString(tasas.PERSONALIZADA.valor_escala4));
  }, [tasas.PERSONALIZADA]);

  useEffect(() => {
    if (config) setCorteInput(String(config.dia_corte));
  }, [config]);

  useEffect(() => {
    setPresInput(
      resumen?.presupuesto_global_centavos != null
        ? centavosToInputString(resumen.presupuesto_global_centavos)
        : '',
    );
  }, [resumen?.presupuesto_global_centavos, ciclo?.clave]);

  if (!config || !ciclo) return null;

  const activeGastoCats = categorias.filter((c) => c.tipo === 'GASTO' && !c.archivada);
  const effectiveTopeCatId = activeGastoCats.some((c) => c.id === topeCatId)
    ? topeCatId
    : (activeGastoCats[0]?.id ?? '');

  async function saveManual(tipo: TipoTasa, raw: string) {
    const parsed = parseTasaInputEsVE(raw);
    if (!parsed) {
      onNotify('Ingresa una tasa válida mayor a 0.', 'error');
      return;
    }
    try {
      await saveTasaManual(database, tipo, parsed);
      onDataChanged();
      onNotify(`Tasa ${tipo === 'BCV' ? 'BCV' : 'Personalizada'} guardada.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo guardar la tasa.', 'error');
    }
  }

  async function handleSyncBcv() {
    setSyncing(true);
    setSyncError(null);
    setProposal(null);
    try {
      const prop = await fetchBcvProposal(database, rateProvider);
      setProposal(prop);
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'No se pudo consultar la tasa. Escríbela manualmente.',
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleApplyProposal() {
    if (!proposal) return;
    try {
      await applyTasaExterna(database, proposal.valor_escala4, proposal.fuente_fecha);
      setProposal(null);
      onDataChanged();
      onNotify('Tasa BCV actualizada.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo aplicar la tasa.', 'error');
    }
  }

  async function handleSavePresupuesto(e: FormEvent) {
    e.preventDefault();
    if (!config || !ciclo) return;
    const val = presInput.trim() === '' ? null : parseMontoInputEsVE(presInput);
    if (presInput.trim() !== '' && val === null) {
      onNotify('Monto de presupuesto inválido.', 'error');
      return;
    }
    try {
      await setPresupuestoGlobal(database, ciclo.clave, val, config.moneda_referencia);
      onDataChanged();
      onNotify('Presupuesto del ciclo actualizado.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo guardar el presupuesto.', 'error');
    }
  }

  async function handleSaveTope(e: FormEvent) {
    e.preventDefault();
    if (!config || !ciclo || !effectiveTopeCatId) return;
    const val = topeMontoRaw.trim() === '' ? null : parseMontoInputEsVE(topeMontoRaw);
    if (topeMontoRaw.trim() !== '' && val === null) {
      onNotify('Monto de tope inválido.', 'error');
      return;
    }
    try {
      await setTopeCategoria(
        database,
        ciclo.clave,
        effectiveTopeCatId,
        val,
        config.moneda_referencia,
      );
      setTopeMontoRaw('');
      onDataChanged();
      onNotify('Tope por categoría guardado.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo guardar el tope.', 'error');
    }
  }

  async function handleAddCat(e: FormEvent) {
    e.preventDefault();
    try {
      await createCategoria(database, { nombre: nuevaCatNombre, tipo: nuevaCatTipo });
      setNuevaCatNombre('');
      onDataChanged();
      onNotify('Categoría agregada.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo agregar.', 'error');
    }
  }

  return (
    <div className="stack-md">
      <section className="card stack-md" aria-label="Tasas de cambio">
        <div className="between">
          <h2 className="section-title">Tasas de cambio (Bs. / USD)</h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSyncBcv}
            disabled={syncing}
          >
            {syncing ? 'Consultando...' : 'Actualizar tasa'}
          </button>
        </div>

        {proposal && (
          <div
            className={`banner stack-sm ${proposal.requiere_confirmacion_brusca ? 'banner-danger' : 'banner-info'}`}
          >
            <div>
              <strong>Nueva tasa BCV: {formatTasa(proposal.valor_escala4)} Bs.</strong>
              <p className="muted">
                {proposal.requiere_confirmacion_brusca && proposal.variacion_pct !== null
                  ? `Atención: variación inusual de ${proposal.variacion_pct.toFixed(1)}% respecto a tu tasa guardada. Confirma antes de aplicar.`
                  : `Fecha reportada: ${new Date(proposal.fuente_fecha).toLocaleString('es-VE')}`}
              </p>
            </div>
            <div className="row">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleApplyProposal}
              >
                Aplicar tasa
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setProposal(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {syncError && (
          <p className="field-error" role="alert">
            {syncError}
          </p>
        )}

        <div className="field">
          <label htmlFor="rate-bcv" className="field-label">
            Tasa BCV (manual offline)
          </label>
          <div className="row">
            <input
              id="rate-bcv"
              className="input tabular"
              type="text"
              inputMode="decimal"
              placeholder="Ej. 52,45"
              value={bcvInput}
              onChange={(e) => setBcvInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => saveManual('BCV', bcvInput)}
            >
              Guardar
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="rate-pers" className="field-label">
            Tasa personalizada (comercio / referencia)
          </label>
          <div className="row">
            <input
              id="rate-pers"
              className="input tabular"
              type="text"
              inputMode="decimal"
              placeholder="Ej. 60,00"
              value={persInput}
              onChange={(e) => setPersInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => saveManual('PERSONALIZADA', persInput)}
            >
              Guardar
            </button>
          </div>
        </div>

        <details>
          <summary className="muted">Historial de tasas ({historialTasas.length})</summary>
          {historialTasas.length === 0 ? (
            <p className="muted">Aún no hay cambios de tasa registrados.</p>
          ) : (
            <ul className="list">
              {historialTasas.slice(0, 12).map((h) => (
                <li key={h.id} className="between">
                  <span className="muted">
                    {h.tipo} · {h.origen === 'API_EXTERNA' ? 'Auto' : 'Manual'} ·{' '}
                    {new Date(h.registrada_en).toLocaleDateString('es-VE')}
                  </span>
                  <strong className="tabular">{formatTasa(h.valor_escala4)}</strong>
                </li>
              ))}
            </ul>
          )}
        </details>
      </section>

      <section className="card stack-md" aria-label="Preferencias y presupuesto">
        <h2 className="section-title">Preferencias de tu libretica</h2>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="pref-moneda" className="field-label">
              Moneda de referencia
            </label>
            <select
              id="pref-moneda"
              className="select"
              value={config.moneda_referencia}
              onChange={async (e) => {
                await updateConfiguracion(database, {
                  moneda_referencia: e.target.value as Moneda,
                });
                onDataChanged();
              }}
            >
              <option value="USD">USD (por defecto)</option>
              <option value="VES">Bs. (VES)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="pref-ciclo" className="field-label">
              Ciclo de presupuesto
            </label>
            <select
              id="pref-ciclo"
              className="select"
              value={config.modalidad_ciclo}
              onChange={async (e) => {
                await updateConfiguracion(database, {
                  modalidad_ciclo: e.target.value as ModalidadCiclo,
                });
                onDataChanged();
              }}
            >
              <option value="QUINCENAL">Quincenal (1–15 / 16–fin)</option>
              <option value="MENSUAL_CALENDARIO">Mensual calendario</option>
              <option value="MENSUAL_CORTE">Mensual desde día de corte</option>
            </select>
          </div>
        </div>

        {config.modalidad_ciclo === 'MENSUAL_CORTE' && (
          <div className="field">
            <label htmlFor="pref-corte" className="field-label">
              Día de corte (1 a 28)
            </label>
            <div className="row">
              <input
                id="pref-corte"
                className="input tabular"
                type="number"
                min={1}
                max={28}
                value={corteInput}
                onChange={(e) => setCorteInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  try {
                    await updateConfiguracion(database, { dia_corte: Number(corteInput) });
                    onDataChanged();
                    onNotify('Día de corte actualizado.');
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Valor inválido.', 'error');
                  }
                }}
              >
                Aplicar
              </button>
            </div>
          </div>
        )}

        <form className="field" onSubmit={handleSavePresupuesto}>
          <label htmlFor="pref-pres" className="field-label">
            Presupuesto global del ciclo ({config.moneda_referencia === 'USD' ? 'USD' : 'Bs.'})
          </label>
          <div className="row">
            <input
              id="pref-pres"
              className="input tabular"
              type="text"
              inputMode="decimal"
              placeholder="Opcional"
              value={presInput}
              onChange={(e) => setPresInput(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">
              Guardar
            </button>
          </div>
        </form>

        <form className="stack-sm" onSubmit={handleSaveTope}>
          <label htmlFor="tope-cat" className="field-label">
            Tope por categoría ({config.moneda_referencia === 'USD' ? 'USD' : 'Bs.'})
          </label>
          <div className="row-wrap">
            <select
              id="tope-cat"
              className="select"
              value={effectiveTopeCatId}
              onChange={(e) => setTopeCatId(e.target.value)}
            >
              {activeGastoCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            <input
              className="input tabular"
              type="text"
              inputMode="decimal"
              aria-label="Monto tope"
              placeholder="Vacío = quitar"
              value={topeMontoRaw}
              onChange={(e) => setTopeMontoRaw(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary btn-block">
              Fijar
            </button>
          </div>
        </form>
      </section>

      <section className="card stack-md" aria-label="Categorías">
        <h2 className="section-title">Categorías</h2>
        <form className="stack-sm" onSubmit={handleAddCat}>
          <div className="row-wrap">
            <input
              className="input"
              type="text"
              maxLength={50}
              aria-label="Nueva categoría"
              placeholder="Ej. Mascotas"
              value={nuevaCatNombre}
              onChange={(e) => setNuevaCatNombre(e.target.value)}
            />
            <select
              className="select"
              aria-label="Tipo de categoría"
              value={nuevaCatTipo}
              onChange={(e) => setNuevaCatTipo(e.target.value as TipoMovimiento)}
            >
              <option value="GASTO">Gasto</option>
              <option value="INGRESO">Ingreso</option>
            </select>
            <button type="submit" className="btn btn-secondary btn-block">
              Crear
            </button>
          </div>
        </form>
        <ul className="list">
          {categorias.map((c) => (
            <li key={c.id} className="between">
              <span>
                {c.nombre}{' '}
                <span className="muted">({c.tipo === 'GASTO' ? 'Gasto' : 'Ingreso'})</span>
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await toggleArchivarCategoria(database, c.id, !c.archivada);
                  onDataChanged();
                }}
              >
                {c.archivada ? 'Reactivar' : 'Archivar'}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <BackupPanel
        database={database}
        ultimaExportacion={config.ultima_exportacion_en}
        onNotify={onNotify}
        onDataChanged={onDataChanged}
      />

      <section className="card stack-sm" aria-label="Instalar en el teléfono">
        <h2 className="section-title">Instalar Mili en tu pantalla de inicio</h2>
        <p className="muted">
          <strong>Android (Chrome):</strong> menú (⋮) → <em>Agregar a la pantalla principal</em>.
          <br />
          <strong>iPhone (Safari):</strong> botón Compartir → <em>Agregar a inicio</em>. Esto ayuda
          a abrirla sin internet y protege mejor tus datos locales.
        </p>
      </section>
    </div>
  );
}
