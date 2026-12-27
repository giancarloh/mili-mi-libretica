import { useState, type FormEvent } from 'react';
import type { DireccionDeuda, Moneda } from '../../domain/models';
import { parseMontoInputEsVE } from '../../domain/money';
import { createDeuda } from '../../application/compromisos';
import type { MiliDB } from '../../infrastructure/db';
import { Sheet } from './Sheet';

interface DeudaSheetProps {
  open: boolean;
  database: MiliDB;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export function DeudaSheet({ open, database, onClose, onSaved }: DeudaSheetProps) {
  const [direccion, setDireccion] = useState<DireccionDeuda>('DEBO');
  const [contraparte, setContraparte] = useState('');
  const [concepto, setConcepto] = useState('');
  const [montoRaw, setMontoRaw] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('USD');
  const [fechaObjetivo, setFechaObjetivo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const monto = parseMontoInputEsVE(montoRaw);
    if (!monto) {
      setError('Ingresa un monto válido mayor a 0.');
      return;
    }
    setSaving(true);
    try {
      await createDeuda(database, {
        direccion,
        contraparte,
        concepto,
        moneda_anclaje: moneda,
        monto_original_centavos: monto,
        fecha_objetivo: fechaObjetivo.trim() || null,
      });
      setContraparte('');
      setConcepto('');
      setMontoRaw('');
      setFechaObjetivo('');
      setError(null);
      onSaved('Deuda registrada.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} title="Nueva deuda o fiado" onClose={onClose} dismissOnBackdrop={false}>
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="segmented" role="group" aria-label="Tipo de deuda">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={direccion === 'DEBO'}
            onClick={() => setDireccion('DEBO')}
          >
            Lo que debo
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={direccion === 'ME_DEBEN'}
            onClick={() => setDireccion('ME_DEBEN')}
          >
            Lo que me deben
          </button>
        </div>
        <div className="field">
          <label htmlFor="deuda-persona" className="field-label">
            Persona / Bodega
          </label>
          <input
            id="deuda-persona"
            className="input"
            type="text"
            maxLength={80}
            placeholder="Ej. Bodega La Esquina"
            value={contraparte}
            onChange={(e) => setContraparte(e.target.value)}
            data-autofocus
          />
        </div>
        <div className="field">
          <label htmlFor="deuda-concepto" className="field-label">
            Concepto
          </label>
          <input
            id="deuda-concepto"
            className="input"
            type="text"
            maxLength={120}
            placeholder="Ej. Fiado de la semana"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
          />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="deuda-monto" className="field-label">
              Monto
            </label>
            <input
              id="deuda-monto"
              className="input tabular"
              type="text"
              inputMode="decimal"
              value={montoRaw}
              onChange={(e) => setMontoRaw(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="deuda-moneda" className="field-label">
              Moneda de anclaje
            </label>
            <select
              id="deuda-moneda"
              className="select"
              value={moneda}
              onChange={(e) => setMoneda(e.target.value as Moneda)}
            >
              <option value="USD">USD</option>
              <option value="VES">Bs.</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="deuda-fecha" className="field-label">
            Fecha objetivo (opcional)
          </label>
          <input
            id="deuda-fecha"
            className="input"
            type="date"
            value={fechaObjetivo}
            onChange={(e) => setFechaObjetivo(e.target.value)}
          />
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar registro'}
        </button>
      </form>
    </Sheet>
  );
}
