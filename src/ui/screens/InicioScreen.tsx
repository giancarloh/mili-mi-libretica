import { METODOS_PAGO_LABELS } from '../../domain/models';
import { convertUsdToVesCentavos, convertVesToUsdCentavos } from '../../domain/money';
import type { AppSnapshot } from '../hooks/useAppData';
import { Amount } from '../components/Amount';
import { BudgetProgress } from '../components/BudgetProgress';

interface InicioScreenProps {
  data: AppSnapshot;
  onMoveCycle: (delta: -1 | 1) => void;
  onOpenAnotar: () => void;
  onOpenPendientes: () => void;
  onOpenRespaldos: () => void;
  onOpenRates: () => void;
}

export function InicioScreen({
  data,
  onMoveCycle,
  onOpenAnotar,
  onOpenPendientes,
  onOpenRespaldos,
  onOpenRates,
}: InicioScreenProps) {
  const { config, ciclo, resumen, alertas, tasas, totalMovimientos, recordarRespaldo } = data;
  if (!config || !ciclo || !resumen) return null;

  const ref = config.moneda_referencia;
  const alt = ref === 'USD' ? 'VES' : 'USD';
  const modoDiscreto = config.modo_discreto;
  const activeRate = tasas.BCV?.valor_escala4 ?? tasas.PERSONALIZADA?.valor_escala4 ?? null;
  const equivDisponible = activeRate
    ? ref === 'USD'
      ? convertUsdToVesCentavos(resumen.disponible_actual_centavos, activeRate)
      : convertVesToUsdCentavos(resumen.disponible_actual_centavos, activeRate)
    : null;

  const totalAlertas = alertas.vencidos.length + alertas.proximos.length;

  return (
    <div className="stack-md">
      {totalAlertas > 0 && (
        <div
          className={`banner ${alertas.vencidos.length > 0 ? 'banner-danger' : 'banner-warning'}`}
          role="status"
        >
          <span>
            <strong>
              {alertas.vencidos.length > 0 ? `${alertas.vencidos.length} vencido(s)` : ''}
              {alertas.vencidos.length > 0 && alertas.proximos.length > 0 ? ' · ' : ''}
              {alertas.proximos.length > 0 ? `${alertas.proximos.length} próximo(s)` : ''}
            </strong>
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenPendientes}>
            Ver
          </button>
        </div>
      )}

      {recordarRespaldo && (
        <div className="banner banner-info" role="status">
          <span>Recuerda guardar una copia de tu libretica (JSON).</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenRespaldos}>
            Respaldar
          </button>
        </div>
      )}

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

      <section className="card hero-card" aria-label="Resumen del ciclo">
        <div className="hero-label">
          <span>Disponible actual ({ref === 'USD' ? 'USD' : 'Bs.'})</span>
          {resumen.presupuesto_global_centavos !== null && (
            <span>
              Meta:{' '}
              <Amount
                centavos={resumen.presupuesto_global_centavos}
                moneda={ref}
                modoDiscreto={modoDiscreto}
              />
            </span>
          )}
        </div>
        <div className="hero-amount">
          <Amount
            centavos={resumen.disponible_actual_centavos}
            moneda={ref}
            modoDiscreto={modoDiscreto}
          />
        </div>
        <p className="hero-equiv">
          {equivDisponible !== null ? (
            <>
              Equivalente aprox.:{' '}
              <Amount centavos={equivDisponible} moneda={alt} modoDiscreto={modoDiscreto} />
            </>
          ) : (
            'Fija la tasa del día para ver el equivalente.'
          )}
        </p>

        <div className="hero-metrics">
          <div>
            <div className="hero-metric-label">Ingresos</div>
            <div className="hero-metric-val">
              <Amount
                centavos={resumen.ingresos_centavos}
                moneda={ref}
                modoDiscreto={modoDiscreto}
              />
            </div>
          </div>
          <div>
            <div className="hero-metric-label">Gastado hasta hoy</div>
            <div className="hero-metric-val">
              <Amount centavos={resumen.gastos_centavos} moneda={ref} modoDiscreto={modoDiscreto} />
            </div>
          </div>
        </div>

        <div className="hero-pending">
          <span>
            Pendiente en ciclo:{' '}
            <strong>
              <Amount
                centavos={resumen.pendientes_ciclo_centavos}
                moneda={ref}
                modoDiscreto={modoDiscreto}
              />
            </strong>
          </span>
          <span>
            Tras pagar:{' '}
            <strong>
              <Amount
                centavos={resumen.disponible_tras_pendientes_centavos}
                moneda={ref}
                modoDiscreto={modoDiscreto}
              />
            </strong>
          </span>
        </div>
      </section>

      {totalMovimientos === 0 && (
        <section className="card empty-state" aria-label="Bienvenida">
          <h2>Tu libretica está lista</h2>
          <p className="muted">
            Fija la tasa del día (BCV o personalizada) y anota tu primer gasto o ingreso. Todo se
            guarda en tu teléfono y funciona sin internet.
          </p>
          <div className="row-wrap">
            <button type="button" className="btn btn-secondary" onClick={onOpenRates}>
              Configurar tasa
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenAnotar}>
              Anotar primer gasto
            </button>
          </div>
        </section>
      )}

      {resumen.topes.length > 0 && (
        <section className="card stack-md" aria-label="Topes por categoría">
          <h2 className="section-title">Topes del ciclo</h2>
          {resumen.topes.map((t) => (
            <BudgetProgress
              key={t.categoria_id}
              tope={t}
              monedaRef={ref}
              modoDiscreto={modoDiscreto}
            />
          ))}
        </section>
      )}

      {resumen.por_categoria.length > 0 && (
        <section className="card" aria-label="Distribución por categoría">
          <h2 className="section-title">A dónde se fue el gasto</h2>
          <ul className="list">
            {resumen.por_categoria.slice(0, 6).map((item) => (
              <li key={item.categoria_id} className="between">
                <span>{item.nombre}</span>
                <strong>
                  <Amount centavos={item.centavos} moneda={ref} modoDiscreto={modoDiscreto} />
                </strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      {resumen.por_metodo_pago.length > 0 && (
        <section className="card" aria-label="Resumen por método de pago">
          <h2 className="section-title">Por método de pago</h2>
          <ul className="list">
            {resumen.por_metodo_pago.map((item) => (
              <li key={item.metodo_pago} className="between">
                <span>{METODOS_PAGO_LABELS[item.metodo_pago]}</span>
                <strong>
                  <Amount centavos={item.centavos} moneda={ref} modoDiscreto={modoDiscreto} />
                </strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
