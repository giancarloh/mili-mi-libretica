import { useMemo, useState } from 'react';
import { formatDateEsVE } from '../../domain/cycles';
import {
  METODOS_PAGO,
  METODOS_PAGO_LABELS,
  type MetodoPago,
  type Moneda,
  type Movimiento,
  type TipoMovimiento,
} from '../../domain/models';
import { formatTasa } from '../../domain/money';
import { deleteMovimiento } from '../../application/movimientos';
import type { MiliDB } from '../../infrastructure/db';
import type { AppSnapshot } from '../hooks/useAppData';
import { Amount } from '../components/Amount';
import { Sheet } from '../components/Sheet';

interface MovimientosScreenProps {
  data: AppSnapshot;
  database: MiliDB;
  onMoveCycle: (delta: -1 | 1) => void;
  onEditMovimiento: (mov: Movimiento) => void;
  onDeleted: (msg: string) => void;
  onDeleteError: (msg: string) => void;
  onOpenAnotar: () => void;
}

const ORIGEN_LABELS: Record<Movimiento['origen_tipo'], string> = {
  MANUAL: '',
  GASTO_FIJO: 'Gasto fijo',
  CUOTA: 'Cuota',
  INICIAL_CUOTA: 'Inicial cuota',
  ABONO_DEUDA: 'Abono deuda',
};

export function MovimientosScreen({
  data,
  database,
  onMoveCycle,
  onEditMovimiento,
  onDeleted,
  onDeleteError,
  onOpenAnotar,
}: MovimientosScreenProps) {
  const [texto, setTexto] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<TipoMovimiento | ''>('');
  const [filtroCat, setFiltroCat] = useState('');
  const [filtroMetodo, setFiltroMetodo] = useState<MetodoPago | ''>('');
  const [filtroMoneda, setFiltroMoneda] = useState<Moneda | ''>('');
  const [pendingDelete, setPendingDelete] = useState<Movimiento | null>(null);
  const [deleting, setDeleting] = useState(false);

  const catMap = useMemo(
    () => new Map(data.categorias.map((c) => [c.id, c.nombre])),
    [data.categorias],
  );

  const filtered = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return data.movimientos.filter((m) => {
      if (filtroTipo && m.tipo !== filtroTipo) return false;
      if (filtroCat && m.categoria_id !== filtroCat) return false;
      if (filtroMetodo && m.metodo_pago !== filtroMetodo) return false;
      if (filtroMoneda && m.moneda_original !== filtroMoneda) return false;
      if (q) {
        const catName = (catMap.get(m.categoria_id) ?? '').toLowerCase();
        if (!m.nota.toLowerCase().includes(q) && !catName.includes(q)) return false;
      }
      return true;
    });
  }, [data.movimientos, texto, filtroTipo, filtroCat, filtroMetodo, filtroMoneda, catMap]);

  const { config, ciclo } = data;
  if (!config || !ciclo) return null;

  const ref = config.moneda_referencia;
  const subtotalRef = filtered.reduce((acc, m) => {
    const v = ref === 'USD' ? m.monto_usd_centavos : m.monto_ves_centavos;
    return m.tipo === 'INGRESO' ? acc + v : acc - v;
  }, 0);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteMovimiento(database, pendingDelete.id);
      setPendingDelete(null);
      const extra =
        res.reverted === 'CUOTA'
          ? ' La cuota volvió a quedar pendiente.'
          : res.reverted === 'GASTO_FIJO'
            ? ' El gasto fijo volvió a Por confirmar.'
            : res.reverted === 'ABONO_DEUDA'
              ? ' Se restauró el saldo de la deuda.'
              : '';
      onDeleted(`Movimiento eliminado.${extra}`);
    } catch (err) {
      onDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="stack-md">
      <div className="cycle-switcher" role="group" aria-label="Selector de ciclo">
        <button
          type="button"
          className="icon-btn"
          aria-label="Ciclo anterior"
          onClick={() => onMoveCycle(-1)}
        >
          ‹
        </button>
        <span className="cycle-label">{ciclo.etiqueta}</span>
        <button
          type="button"
          className="icon-btn"
          aria-label="Ciclo siguiente"
          onClick={() => onMoveCycle(1)}
        >
          ›
        </button>
      </div>

      <section className="card stack-sm" aria-label="Filtros">
        <input
          className="input"
          type="search"
          aria-label="Buscar movimiento"
          placeholder="Buscar por nota o categoría..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <div className="grid-2">
          <select
            className="select"
            aria-label="Filtrar por tipo"
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value as TipoMovimiento | '')}
          >
            <option value="">Todos los tipos</option>
            <option value="GASTO">Gastos</option>
            <option value="INGRESO">Ingresos</option>
          </select>
          <select
            className="select"
            aria-label="Filtrar por moneda"
            value={filtroMoneda}
            onChange={(e) => setFiltroMoneda(e.target.value as Moneda | '')}
          >
            <option value="">Bs. y USD</option>
            <option value="VES">Solo Bs.</option>
            <option value="USD">Solo USD</option>
          </select>
          <select
            className="select"
            aria-label="Filtrar por categoría"
            value={filtroCat}
            onChange={(e) => setFiltroCat(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {data.categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <select
            className="select"
            aria-label="Filtrar por método de pago"
            value={filtroMetodo}
            onChange={(e) => setFiltroMetodo(e.target.value as MetodoPago | '')}
          >
            <option value="">Todos los métodos</option>
            {METODOS_PAGO.map((m) => (
              <option key={m} value={m}>
                {METODOS_PAGO_LABELS[m]}
              </option>
            ))}
          </select>
        </div>
        <div className="between muted">
          <span>{filtered.length} movimiento(s)</span>
          <span>
            Balance filtrado:{' '}
            <strong>
              <Amount centavos={subtotalRef} moneda={ref} modoDiscreto={config.modo_discreto} />
            </strong>
          </span>
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="card empty-state">
          <h2>Sin movimientos aquí</h2>
          <p className="muted">No hay registros que coincidan con este ciclo o filtro.</p>
          <button type="button" className="btn btn-primary" onClick={onOpenAnotar}>
            Anotar movimiento
          </button>
        </section>
      ) : (
        <ul className="list" aria-label="Lista de movimientos">
          {filtered.map((m) => (
            <li key={m.id} className="list-item">
              <div className="list-main">
                <p className="list-title">
                  {catMap.get(m.categoria_id) ?? 'Sin categoría'}{' '}
                  {ORIGEN_LABELS[m.origen_tipo] && (
                    <span className="status-pill pill-ok">{ORIGEN_LABELS[m.origen_tipo]}</span>
                  )}
                </p>
                {m.nota && <p className="list-meta">{m.nota}</p>}
                <p className="list-meta">
                  {formatDateEsVE(m.fecha)} · {METODOS_PAGO_LABELS[m.metodo_pago]} · {m.tipo_tasa}{' '}
                  {formatTasa(m.tasa_aplicada_escala4)}
                </p>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onEditMovimiento(m)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPendingDelete(m)}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
              <div className="list-amount">
                <div className={m.tipo === 'INGRESO' ? 'amount-income' : 'amount-expense'}>
                  {m.tipo === 'INGRESO' ? '+' : '-'}
                  <Amount
                    centavos={m.monto_original_centavos}
                    moneda={m.moneda_original}
                    modoDiscreto={config.modo_discreto}
                  />
                </div>
                <div className="list-meta">
                  <Amount
                    centavos={ref === 'USD' ? m.monto_usd_centavos : m.monto_ves_centavos}
                    moneda={ref}
                    modoDiscreto={config.modo_discreto}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={pendingDelete !== null}
        title="Confirmar eliminación"
        onClose={() => setPendingDelete(null)}
      >
        <div className="stack-md">
          <p>
            ¿Seguro que quieres eliminar este movimiento?
            {pendingDelete?.origen_tipo === 'CUOTA' &&
              ' La cuota vinculada volverá a quedar pendiente.'}
            {pendingDelete?.origen_tipo === 'GASTO_FIJO' &&
              ' El gasto fijo volverá a estado Por confirmar.'}
            {pendingDelete?.origen_tipo === 'ABONO_DEUDA' &&
              ' Se revertirá el abono y el saldo de la deuda volverá a subir usando la tasa congelada de ese día.'}
          </p>
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => setPendingDelete(null)}
              autoFocus
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger btn-block"
              onClick={confirmDelete}
              disabled={deleting}
            >
              {deleting ? 'Eliminando...' : 'Sí, eliminar'}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
