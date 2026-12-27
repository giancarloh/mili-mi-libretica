import type { TasaActiva, TipoTasa } from '../../domain/models';
import { formatTasa } from '../../domain/money';
import { RefreshIcon } from './Icons';

interface RateBarProps {
  tasas: Record<TipoTasa, TasaActiva | null>;
  syncing: boolean;
  onSyncBcv: () => void;
  onOpenRates: () => void;
}

export function RateBar({ tasas, syncing, onSyncBcv, onOpenRates }: RateBarProps) {
  return (
    <div className="rate-bar" aria-label="Tasas de cambio activas">
      <div className="rate-values">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenRates}>
          <span className="rate-chip tabular">
            <span>BCV:</span> {tasas.BCV ? `${formatTasa(tasas.BCV.valor_escala4)}` : 'Sin fijar'}
          </span>
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenRates}>
          <span className="rate-chip tabular">
            <span>Pers.:</span>{' '}
            {tasas.PERSONALIZADA ? `${formatTasa(tasas.PERSONALIZADA.valor_escala4)}` : 'Opcional'}
          </span>
        </button>
      </div>
      <button
        type="button"
        className="icon-btn"
        aria-label="Actualizar tasa BCV"
        onClick={onSyncBcv}
        disabled={syncing}
      >
        <RefreshIcon size={16} />
      </button>
    </div>
  );
}
