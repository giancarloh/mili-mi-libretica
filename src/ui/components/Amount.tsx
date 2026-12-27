import type { Moneda } from '../../domain/models';
import { formatCentavos } from '../../domain/money';

interface AmountProps {
  centavos: number;
  moneda: Moneda;
  modoDiscreto: boolean;
  className?: string;
}

export function Amount({ centavos, moneda, modoDiscreto, className = '' }: AmountProps) {
  if (modoDiscreto) {
    return (
      <span className={`tabular ${className}`}>
        <span aria-hidden="true">••••••</span>
        <span className="sr-only">Monto oculto</span>
      </span>
    );
  }
  return <span className={`tabular ${className}`}>{formatCentavos(centavos, moneda)}</span>;
}
