import { useState, type ChangeEvent } from 'react';
import { movimientosToCsv } from '../../domain/csv';
import type { RespaldoJSON } from '../../domain/models';
import { MAX_BACKUP_BYTES, migrateBackup, parseAndValidateBackup } from '../../domain/validation';
import { buildBackupJson, markExportCompleted, restoreBackup } from '../../application/respaldos';
import type { MiliDB } from '../../infrastructure/db';
import { downloadTextFile, readFileAsText } from '../../infrastructure/fileAdapter';
import { getRecentLogs } from '../../infrastructure/logger';
import { Sheet } from './Sheet';

interface BackupPanelProps {
  database: MiliDB;
  ultimaExportacion: string | null;
  onNotify: (msg: string, tone?: 'ok' | 'error') => void;
  onDataChanged: () => void;
}

export function BackupPanel({
  database,
  ultimaExportacion,
  onNotify,
  onDataChanged,
}: BackupPanelProps) {
  const [pendingBackup, setPendingBackup] = useState<RespaldoJSON | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleExportJson() {
    setBusy(true);
    try {
      const backup = await buildBackupJson(database);
      const stamp = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `mili-respaldo-${stamp}.json`,
        JSON.stringify(backup, null, 2),
        'application/json;charset=utf-8',
      );
      await markExportCompleted(database);
      onDataChanged();
      onNotify('Respaldo JSON descargado. Guárdalo en un lugar privado.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo exportar.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleExportCsv() {
    setBusy(true);
    try {
      const [movs, cats] = await Promise.all([
        database.movimientos.orderBy('fecha').reverse().toArray(),
        database.categorias.toArray(),
      ]);
      const catMap = new Map(cats.map((c) => [c.id, c.nombre]));
      const csv = movimientosToCsv(movs, catMap);
      const stamp = new Date().toISOString().slice(0, 10);
      downloadTextFile(`mili-movimientos-${stamp}.csv`, csv, 'text/csv;charset=utf-8');
      onNotify('Archivo CSV descargado para Excel o Google Sheets.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo exportar CSV.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await readFileAsText(file, MAX_BACKUP_BYTES);
      const validated = parseAndValidateBackup(text, file.size);
      if (!validated.ok) {
        setImportError(validated.error);
        return;
      }
      const migrated = migrateBackup(validated.value);
      if (!migrated.ok) {
        setImportError(migrated.error);
        return;
      }
      setPendingBackup(migrated.value);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Error leyendo el archivo.');
    }
  }

  async function applyRestore(mode: 'REEMPLAZAR' | 'FUSIONAR') {
    if (!pendingBackup) return;
    setBusy(true);
    try {
      const res = await restoreBackup(database, pendingBackup, mode);
      setPendingBackup(null);
      onDataChanged();
      onNotify(
        mode === 'REEMPLAZAR'
          ? `Respaldo restaurado (${res.agregados} movimientos).`
          : `Fusión lista: ${res.agregados} nuevo(s), ${res.omitidos} ya existente(s).`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo restaurar el respaldo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  function handleExportLogs() {
    const logs = getRecentLogs();
    downloadTextFile(
      'mili-diagnostico.json',
      JSON.stringify(logs, null, 2),
      'application/json;charset=utf-8',
    );
    onNotify('Registro de diagnóstico (sin montos ni notas) exportado.');
  }

  return (
    <section className="card stack-md" aria-label="Respaldos y exportación">
      <h2 className="section-title">Respaldos y datos locales</h2>
      <p className="muted">
        Tus datos viven solo en este teléfono. El archivo JSON/CSV contiene información financiera
        de tu hogar: guárdalo en un lugar privado.
      </p>
      <p className="muted">
        Último respaldo:{' '}
        <strong>
          {ultimaExportacion
            ? new Date(ultimaExportacion).toLocaleDateString('es-VE')
            : 'Todavía no has exportado'}
        </strong>
      </p>
      <div className="stack-sm">
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={handleExportJson}
          disabled={busy}
        >
          Exportar respaldo (JSON)
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={handleExportCsv}
          disabled={busy}
        >
          Exportar movimientos (CSV)
        </button>
        <label className="btn btn-secondary btn-block" htmlFor="import-json-input">
          Importar respaldo JSON
        </label>
        <input
          id="import-json-input"
          className="file-input-hidden"
          type="file"
          accept=".json,application/json"
          aria-label="Importar respaldo JSON"
          onChange={handleFileSelect}
        />
        <button type="button" className="btn btn-ghost btn-sm" onClick={handleExportLogs}>
          Descargar diagnóstico técnico (sin datos privados)
        </button>
      </div>

      {importError && (
        <p className="field-error" role="alert">
          {importError}
        </p>
      )}

      <Sheet
        open={pendingBackup !== null}
        title="Confirmar restauración"
        onClose={() => setPendingBackup(null)}
      >
        {pendingBackup && (
          <div className="stack-md">
            <p className="muted">
              Respaldo del{' '}
              <strong>{new Date(pendingBackup.exported_at).toLocaleDateString('es-VE')}</strong>{' '}
              (versión {pendingBackup.schema_version}).
            </p>
            <ul className="list">
              <li className="between">
                <span>Movimientos</span>
                <strong>{pendingBackup.data.movimientos.length}</strong>
              </li>
              <li className="between">
                <span>Gastos fijos</span>
                <strong>{pendingBackup.data.gastos_fijos.length}</strong>
              </li>
              <li className="between">
                <span>Cuotas</span>
                <strong>{pendingBackup.data.cuotas.length}</strong>
              </li>
              <li className="between">
                <span>Deudas / Fiado</span>
                <strong>{pendingBackup.data.deudas_fiado.length}</strong>
              </li>
            </ul>
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={busy}
              onClick={() => applyRestore('FUSIONAR')}
            >
              Fusionar sin duplicar (por ID)
            </button>
            <button
              type="button"
              className="btn btn-danger btn-block"
              disabled={busy}
              onClick={() => applyRestore('REEMPLAZAR')}
            >
              Reemplazar todo en este dispositivo
            </button>
          </div>
        )}
      </Sheet>
    </section>
  );
}
