import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { todayLocalISO } from '../../domain/cycles';
import {
  METODOS_PAGO,
  METODOS_PAGO_LABELS,
  type Categoria,
  type MetodoPago,
  type Moneda,
  type Movimiento,
  type TasaActiva,
  type TipoMovimiento,
  type TipoTasa,
} from '../../domain/models';
import {
  calcularEquivalentes,
  centavosToInputString,
  formatCentavos,
  formatTasa,
  parseMontoInputEsVE,
  parseTasaInputEsVE,
} from '../../domain/money';
import { createMovimiento, updateMovimiento } from '../../application/movimientos';
import { saveTasaManual } from '../../application/tasas';
import type { MiliDB } from '../../infrastructure/db';
import { Sheet } from './Sheet';

interface AnotarSheetProps {
  open: boolean;
  database: MiliDB;
  categorias: Categoria[];
  tasas: Record<TipoTasa, TasaActiva | null>;
  defaultTipoTasa: TipoTasa;
  editing: Movimiento | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AnotarSheet({
  open,
  database,
  categorias,
  tasas,
  defaultTipoTasa,
  editing,
  onClose,
  onSaved,
}: AnotarSheetProps) {
  const [tipo, setTipo] = useState<TipoMovimiento>('GASTO');
  const [montoRaw, setMontoRaw] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('VES');
  const [tipoTasa, setTipoTasa] = useState<TipoTasa>(defaultTipoTasa);
  const [categoriaId, setCategoriaId] = useState('');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('PAGO_MOVIL');
  const [fecha, setFecha] = useState(todayLocalISO());
  const [nota, setNota] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [needsRate, setNeedsRate] = useState(false);
  const [inlineRateRaw, setInlineRateRaw] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleCategorias = useMemo(
    () =>
      categorias.filter((c) => c.tipo === tipo && (!c.archivada || c.id === editing?.categoria_id)),
    [categorias, tipo, editing?.categoria_id],
  );

  const categoriasRef = useMemo(() => categorias, [categorias]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNeedsRate(false);
    setInlineRateRaw('');
    setSaving(false);
    if (editing) {
      setTipo(editing.tipo);
      setMontoRaw(centavosToInputString(editing.monto_original_centavos));
      setMoneda(editing.moneda_original);
      setTipoTasa(editing.tipo_tasa);
      setCategoriaId(editing.categoria_id);
      setMetodoPago(editing.metodo_pago);
      setFecha(editing.fecha);
      setNota(editing.nota);
    } else {
      setTipo('GASTO');
      setMontoRaw('');
      setMoneda('VES');
      setTipoTasa(defaultTipoTasa);
      const firstCat = categoriasRef.find((c) => c.tipo === 'GASTO' && !c.archivada);
      setCategoriaId(firstCat?.id ?? '');
      setMetodoPago('PAGO_MOVIL');
      setFecha(todayLocalISO());
      setNota('');
    }
    // Intentionally depend only on open/editing id so background refreshes never wipe typed input
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id, defaultTipoTasa]);

  useEffect(() => {
    if (!open || editing) return;
    if (!visibleCategorias.some((c) => c.id === categoriaId)) {
      setCategoriaId(visibleCategorias[0]?.id ?? '');
    }
  }, [tipo, visibleCategorias, categoriaId, open, editing]);

  const activeRate = editing
    ? editing.tasa_aplicada_escala4
    : (tasas[tipoTasa]?.valor_escala4 ?? null);
  const parsedMonto = parseMontoInputEsVE(montoRaw);
  const liveEquiv = useMemo(() => {
    if (!parsedMonto || !activeRate) return null;
    const eq = calcularEquivalentes(parsedMonto, moneda, activeRate);
    return moneda === 'VES'
      ? formatCentavos(eq.monto_usd_centavos, 'USD')
      : formatCentavos(eq.monto_ves_centavos, 'VES');
  }, [parsedMonto, moneda, activeRate]);

  async function persistMovimiento(rateOverride?: number) {
    if (!parsedMonto) {
      setError('Ingresa un monto válido mayor a 0.');
      setSaving(false);
      return;
    }
    if (!categoriaId) {
      setError('Selecciona una categoría.');
      setSaving(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateMovimiento(database, editing.id, {
          fecha,
          categoria_id: categoriaId,
          metodo_pago: metodoPago,
          monto_original_centavos: parsedMonto,
          moneda_original: moneda,
          tipo_tasa: tipoTasa,
          nota,
        });
        onSaved('Movimiento actualizado.');
      } else {
        await createMovimiento(database, {
          tipo,
          fecha,
          categoria_id: categoriaId,
          metodo_pago: metodoPago,
          monto_original_centavos: parsedMonto,
          moneda_original: moneda,
          tipo_tasa: tipoTasa,
          tasa_override_escala4: rateOverride,
          nota,
        });
        onSaved(tipo === 'GASTO' ? 'Gasto anotado.' : 'Ingreso anotado.');
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo guardar el movimiento.';
      if (/Define primero la tasa/i.test(msg)) {
        setNeedsRate(true);
      }
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await persistMovimiento();
  }

  async function handleSaveInlineRate() {
    const parsedRate = parseTasaInputEsVE(inlineRateRaw);
    if (!parsedRate) {
      setError('Ingresa una tasa válida mayor a 0 (ej. 52,45).');
      return;
    }
    setSaving(true);
    try {
      await saveTasaManual(database, tipoTasa, parsedRate);
      setNeedsRate(false);
      await persistMovimiento(parsedRate);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la tasa.');
      setSaving(false);
    }
  }

  const rateLabel = tipoTasa === 'BCV' ? 'BCV' : 'Personalizada';

  return (
    <Sheet
      open={open}
      title={editing ? 'Editar movimiento' : 'Anotar movimiento'}
      onClose={onClose}
      dismissOnBackdrop={false}
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {!editing && (
          <div className="segmented" role="group" aria-label="Tipo de movimiento">
            <button
              type="button"
              className="seg-btn"
              aria-pressed={tipo === 'GASTO'}
              onClick={() => setTipo('GASTO')}
            >
              Gasto
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={tipo === 'INGRESO'}
              onClick={() => setTipo('INGRESO')}
            >
              Ingreso
            </button>
          </div>
        )}

        <div className="field">
          <label htmlFor="anotar-monto" className="field-label">
            Monto
          </label>
          <div className="row">
            <input
              id="anotar-monto"
              className="input input-lg tabular"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="Ej. 1.250,00"
              value={montoRaw}
              onChange={(e) => setMontoRaw(e.target.value)}
              autoFocus
            />
            <div className="segmented" role="group" aria-label="Moneda">
              <button
                type="button"
                className="seg-btn"
                aria-pressed={moneda === 'VES'}
                onClick={() => setMoneda('VES')}
              >
                Bs.
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={moneda === 'USD'}
                onClick={() => setMoneda('USD')}
              >
                USD
              </button>
            </div>
          </div>
          {liveEquiv && activeRate && (
            <span className="field-hint tabular">
              Equivalente: ≈ {liveEquiv} (tasa {rateLabel} {formatTasa(activeRate)})
            </span>
          )}
        </div>

        <div className="field">
          <span className="field-label">Tasa a congelar</span>
          <div className="segmented" role="group" aria-label="Tipo de tasa">
            <button
              type="button"
              className="seg-btn"
              aria-pressed={tipoTasa === 'BCV'}
              onClick={() => {
                setTipoTasa('BCV');
                setNeedsRate(false);
              }}
              disabled={editing !== null}
            >
              BCV {tasas.BCV ? formatTasa(tasas.BCV.valor_escala4) : '(sin fijar)'}
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={tipoTasa === 'PERSONALIZADA'}
              onClick={() => {
                setTipoTasa('PERSONALIZADA');
                setNeedsRate(false);
              }}
              disabled={editing !== null}
            >
              Pers.{' '}
              {tasas.PERSONALIZADA ? formatTasa(tasas.PERSONALIZADA.valor_escala4) : '(sin fijar)'}
            </button>
          </div>
        </div>

        {needsRate && (
          <div className="banner banner-warning stack-sm">
            <div className="field">
              <label htmlFor="inline-rate-input" className="field-label">
                Tasa {rateLabel} actual (Bs. por 1 USD)
              </label>
              <div className="row">
                <input
                  id="inline-rate-input"
                  className="input tabular"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ej. 52,45"
                  value={inlineRateRaw}
                  onChange={(e) => setInlineRateRaw(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveInlineRate}
                  disabled={saving}
                >
                  Guardar tasa y continuar
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="field">
          <span className="field-label">Categoría</span>
          <div className="chip-group" role="group" aria-label="Categorías">
            {visibleCategorias.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="chip"
                aria-pressed={categoriaId === cat.id}
                onClick={() => setCategoriaId(cat.id)}
              >
                {cat.nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="anotar-metodo" className="field-label">
              Método de pago
            </label>
            <select
              id="anotar-metodo"
              className="select"
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value as MetodoPago)}
            >
              {METODOS_PAGO.map((m) => (
                <option key={m} value={m}>
                  {METODOS_PAGO_LABELS[m]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="anotar-fecha" className="field-label">
              Fecha
            </label>
            <input
              id="anotar-fecha"
              className="input"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="anotar-nota" className="field-label">
            Nota (opcional)
          </label>
          <input
            id="anotar-nota"
            className="input"
            type="text"
            maxLength={240}
            placeholder="Ej. Harina PAN, queso y plátanos"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
        </div>

        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving
            ? 'Guardando...'
            : editing
              ? 'Guardar cambios'
              : tipo === 'GASTO'
                ? 'Guardar gasto'
                : 'Guardar ingreso'}
        </button>
      </form>
    </Sheet>
  );
}
