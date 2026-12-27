import type { Moneda } from '../../domain/models';
import type { TopeResumenItem } from '../../application/resumen';
import { Amount } from './Amount';

interface BudgetProgressProps {
  tope: TopeResumenItem;
  monedaRef: Moneda;
  modoDiscreto: boolean;
}

export function BudgetProgress({ tope, monedaRef, modoDiscreto }: BudgetProgressProps) {
  const statusClass =
    tope.estado === 'EXCEDIDO'
      ? 'status-danger'
      : tope.estado === 'CERCA_LIMITE'
        ? 'status-warning'
        : '';
  const pillClass =
    tope.estado === 'EXCEDIDO'
      ? 'pill-danger'
      : tope.estado === 'CERCA_LIMITE'
        ? 'pill-warning'
        : 'pill-ok';
  const statusText =
    tope.estado === 'EXCEDIDO'
      ? `Excedido`
      : tope.estado === 'CERCA_LIMITE'
        ? `Cerca (${tope.porcentaje.toFixed(0)}%)`
        : `Al día (${tope.porcentaje.toFixed(0)}%)`;

  const clampedValue = Math.min(tope.gastado_centavos, tope.tope_centavos);
  const diff = tope.gastado_centavos - tope.tope_centavos;

  return (
    <div className="stack-sm">
      <div className="between">
        <strong>{tope.nombre}</strong>
        <span className={`status-pill ${pillClass}`}>{statusText}</span>
      </div>
      <progress
        className={`budget-bar ${statusClass}`}
        value={clampedValue}
        max={Math.max(1, tope.tope_centavos)}
        aria-label={`Progreso presupuesto ${tope.nombre}`}
      />
      <div className="between muted">
        <span>
          <Amount centavos={tope.gastado_centavos} moneda={monedaRef} modoDiscreto={modoDiscreto} />{' '}
          de <Amount centavos={tope.tope_centavos} moneda={monedaRef} modoDiscreto={modoDiscreto} />
        </span>
        <span>
          {diff > 0 ? (
            <>
              Pasado por <Amount centavos={diff} moneda={monedaRef} modoDiscreto={modoDiscreto} />
            </>
          ) : (
            <>
              Quedan{' '}
              <Amount centavos={Math.abs(diff)} moneda={monedaRef} modoDiscreto={modoDiscreto} />
            </>
          )}
        </span>
      </div>
    </div>
  );
}
