import { useState, type FormEvent } from 'react';
import {
  METODOS_PAGO,
  METODOS_PAGO_LABELS,
  type Categoria,
  type FrecuenciaFijo,
  type MetodoPago,
  type Moneda,
} from '../../domain/models';
import { parseMontoInputEsVE } from '../../domain/money';
import { createGastoFijo } from '../../application/compromisos';
import type { MiliDB } from '../../infrastructure/db';
import { Sheet } from './Sheet';

interface FijoSheetProps {
  open: boolean;
  database: MiliDB;
  categorias: Categoria[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export function FijoSheet({ open, database, categorias, onClose, onSaved }: FijoSheetProps) {
  const gastoCats = categorias.filter((c) => c.tipo === 'GASTO' && !c.archivada);
  const [concepto, setConcepto] = useState('');
  const [montoRaw, setMontoRaw] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('VES');
  const [categoriaId, setCategoriaId] = useState('cat-servicios');
  const [dia, setDia] = useState('15');
  const [frecuencia, setFrecuencia] = useState<FrecuenciaFijo>('MENSUAL');
  const [metodo, setMetodo] = useState<MetodoPago>('PAGO_MOVIL');
  const [error, setError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const monto = parseMontoInputEsVE(montoRaw);
    if (!monto) {
      setError('Ingresa un monto estimado mayor a 0.');
      return;
    }
    const dayNum = Number(dia);
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) {
      setError('El día de vencimiento debe estar entre 1 y 31.');
      return;
    }
    setSaving(true);
    try {
      const validCat = gastoCats.some((c) => c.id === categoriaId)
        ? categoriaId
        : (gastoCats[0]?.id ?? 'cat-servicios');
      await createGastoFijo(database, {
        concepto,
        categoria_id: validCat,
        dia_vencimiento: dayNum,
        frecuencia,
        monto_estimado_centavos: monto,
        moneda_estimada: moneda,
        metodo_pago_sugerido: metodo,
      });
      setConcepto('');
      setMontoRaw('');
      setError(null);
      onSaved('Gasto fijo creado.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} title="Nuevo gasto fijo" onClose={onClose} dismissOnBackdrop={false}>
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="fijo-concepto" className="field-label">
            Concepto
          </label>
          <input
            id="fijo-concepto"
            className="input"
            type="text"
            maxLength={80}
            placeholder="Ej. Internet, Luz, Condominio"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            data-autofocus
          />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="fijo-monto" className="field-label">
              Monto estimado
            </label>
            <input
              id="fijo-monto"
              className="input tabular"
              type="text"
              inputMode="decimal"
              value={montoRaw}
              onChange={(e) => setMontoRaw(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="fijo-moneda" className="field-label">
              Moneda
            </label>
            <select
              id="fijo-moneda"
              className="select"
              value={moneda}
              onChange={(e) => setMoneda(e.target.value as Moneda)}
            >
              <option value="VES">Bs.</option>
              <option value="USD">USD</option>
            </select>
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="fijo-dia" className="field-label">
              Día de vencimiento
            </label>
            <input
              id="fijo-dia"
              className="input tabular"
              type="number"
              min={1}
              max={31}
              value={dia}
              onChange={(e) => setDia(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="fijo-frec" className="field-label">
              Frecuencia
            </label>
            <select
              id="fijo-frec"
              className="select"
              value={frecuencia}
              onChange={(e) => setFrecuencia(e.target.value as FrecuenciaFijo)}
            >
              <option value="MENSUAL">Mensual</option>
              <option value="QUINCENAL">Quincenal</option>
            </select>
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="fijo-cat" className="field-label">
              Categoría
            </label>
            <select
              id="fijo-cat"
              className="select"
              value={
                gastoCats.some((c) => c.id === categoriaId) ? categoriaId : (gastoCats[0]?.id ?? '')
              }
              onChange={(e) => setCategoriaId(e.target.value)}
            >
              {gastoCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="fijo-metodo" className="field-label">
              Método sugerido
            </label>
            <select
              id="fijo-metodo"
              className="select"
              value={metodo}
              onChange={(e) => setMetodo(e.target.value as MetodoPago)}
            >
              {METODOS_PAGO.map((m) => (
                <option key={m} value={m}>
                  {METODOS_PAGO_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar gasto fijo'}
        </button>
      </form>
    </Sheet>
  );
}
