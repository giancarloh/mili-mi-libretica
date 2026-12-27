import { useState, type FormEvent } from 'react';
import { todayLocalISO } from '../../domain/cycles';
import type { Categoria, Moneda, TipoTasa } from '../../domain/models';
import { parseMontoCeroOPositivoEsVE, parseMontoInputEsVE } from '../../domain/money';
import { createCompraEnCuotas } from '../../application/compromisos';
import type { MiliDB } from '../../infrastructure/db';
import { Sheet } from './Sheet';

interface CuotaSheetProps {
  open: boolean;
  database: MiliDB;
  categorias: Categoria[];
  defaultTipoTasa: TipoTasa;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export function CuotaSheet({
  open,
  database,
  categorias,
  defaultTipoTasa,
  onClose,
  onSaved,
}: CuotaSheetProps) {
  const gastoCats = categorias.filter((c) => c.tipo === 'GASTO' && !c.archivada);
  const [concepto, setConcepto] = useState('');
  const [totalRaw, setTotalRaw] = useState('');
  const [inicialRaw, setInicialRaw] = useState('0');
  const [moneda, setMoneda] = useState<Moneda>('USD');
  const [cuotas, setCuotas] = useState('3');
  const [frecDias, setFrecDias] = useState('14');
  const [fecha, setFecha] = useState(todayLocalISO());
  const [categoriaId, setCategoriaId] = useState('cat-deudas-cuotas');
  const [tipoTasa, setTipoTasa] = useState<TipoTasa>(defaultTipoTasa);
  const [error, setError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const total = parseMontoInputEsVE(totalRaw);
    const inicial = parseMontoCeroOPositivoEsVE(inicialRaw);
    if (!total) {
      setError('Ingresa un monto total mayor a 0.');
      return;
    }
    if (inicial === null) {
      setError('Ingresa una inicial válida (0 o mayor).');
      return;
    }
    setSaving(true);
    try {
      const validCat = gastoCats.some((c) => c.id === categoriaId)
        ? categoriaId
        : (gastoCats[0]?.id ?? 'cat-deudas-cuotas');
      await createCompraEnCuotas(database, {
        concepto,
        categoria_id: validCat,
        fecha_compra: fecha,
        moneda_anclaje: moneda,
        monto_total_centavos: total,
        monto_inicial_centavos: inicial,
        cantidad_cuotas: Number(cuotas),
        frecuencia_dias: Number(frecDias),
        tipo_tasa_inicial: tipoTasa,
      });
      setConcepto('');
      setTotalRaw('');
      setInicialRaw('0');
      setError(null);
      onSaved('Compra en cuotas registrada.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el plan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} title="Nueva compra en cuotas" onClose={onClose} dismissOnBackdrop={false}>
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="cuota-concepto" className="field-label">
            Concepto / Tienda
          </label>
          <input
            id="cuota-concepto"
            className="input"
            type="text"
            maxLength={80}
            placeholder="Ej. Zapatos Cashea"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            data-autofocus
          />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="cuota-total" className="field-label">
              Monto total
            </label>
            <input
              id="cuota-total"
              className="input tabular"
              type="text"
              inputMode="decimal"
              value={totalRaw}
              onChange={(e) => setTotalRaw(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="cuota-inicial" className="field-label">
              Inicial pagada
            </label>
            <input
              id="cuota-inicial"
              className="input tabular"
              type="text"
              inputMode="decimal"
              value={inicialRaw}
              onChange={(e) => setInicialRaw(e.target.value)}
            />
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="cuota-moneda" className="field-label">
              Moneda de anclaje
            </label>
            <select
              id="cuota-moneda"
              className="select"
              value={moneda}
              onChange={(e) => setMoneda(e.target.value as Moneda)}
            >
              <option value="USD">USD (estándar Cashea)</option>
              <option value="VES">Bs.</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="cuota-tasa" className="field-label">
              Tasa para la inicial
            </label>
            <select
              id="cuota-tasa"
              className="select"
              value={tipoTasa}
              onChange={(e) => setTipoTasa(e.target.value as TipoTasa)}
            >
              <option value="BCV">BCV</option>
              <option value="PERSONALIZADA">Personalizada</option>
            </select>
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="cuota-cant" className="field-label">
              Cantidad de cuotas
            </label>
            <input
              id="cuota-cant"
              className="input tabular"
              type="number"
              min={1}
              max={24}
              value={cuotas}
              onChange={(e) => setCuotas(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="cuota-frec" className="field-label">
              Cada cuántos días
            </label>
            <input
              id="cuota-frec"
              className="input tabular"
              type="number"
              min={1}
              max={90}
              value={frecDias}
              onChange={(e) => setFrecDias(e.target.value)}
            />
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="cuota-fecha" className="field-label">
              Fecha compra
            </label>
            <input
              id="cuota-fecha"
              className="input"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="cuota-cat" className="field-label">
              Categoría
            </label>
            <select
              id="cuota-cat"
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
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving ? 'Creando...' : 'Crear plan de cuotas'}
        </button>
      </form>
    </Sheet>
  );
}
