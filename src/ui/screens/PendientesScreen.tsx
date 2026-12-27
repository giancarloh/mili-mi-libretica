import { useState, type FormEvent } from 'react';
import { formatDateEsVE, todayLocalISO } from '../../domain/cycles';
import { buildReminderIcs } from '../../domain/ics';
import {
  METODOS_PAGO,
  METODOS_PAGO_LABELS,
  type Cuota,
  type DeudaFiado,
  type InstanciaGastoFijo,
  type MetodoPago,
  type Moneda,
  type TipoTasa,
} from '../../domain/models';
import {
  centavosToInputString,
  convertUsdToVesCentavos,
  convertVesToUsdCentavos,
  formatCentavos,
  parseMontoInputEsVE,
} from '../../domain/money';
import {
  confirmarGastoFijo,
  omitirInstanciaGastoFijo,
  pagarCuota,
  reactivarInstanciaGastoFijo,
  registrarAbonoDeuda,
} from '../../application/compromisos';
import type { MiliDB } from '../../infrastructure/db';
import { downloadTextFile } from '../../infrastructure/fileAdapter';
import type { AppSnapshot } from '../hooks/useAppData';
import { Amount } from '../components/Amount';
import { CuotaSheet } from '../components/CuotaSheet';
import { DeudaSheet } from '../components/DeudaSheet';
import { FijoSheet } from '../components/FijoSheet';
import { Sheet } from '../components/Sheet';

type SubTab = 'fijos' | 'cuotas' | 'deudas';

type PayAction =
  | {
      kind: 'FIJO';
      inst: InstanciaGastoFijo;
      title: string;
      defaultMonto: number;
      defaultMoneda: Moneda;
      defaultMetodo: MetodoPago;
    }
  | {
      kind: 'CUOTA';
      cuota: Cuota;
      title: string;
      defaultMonto: number;
      defaultMoneda: Moneda;
      defaultMetodo: MetodoPago;
    }
  | {
      kind: 'DEUDA';
      deuda: DeudaFiado;
      title: string;
      defaultMonto: number;
      defaultMoneda: Moneda;
      defaultMetodo: MetodoPago;
    };

interface PendientesScreenProps {
  data: AppSnapshot;
  database: MiliDB;
  onNotify: (msg: string, tone?: 'ok' | 'error') => void;
  onDataChanged: () => void;
}

export function PendientesScreen({
  data,
  database,
  onNotify,
  onDataChanged,
}: PendientesScreenProps) {
  const [tab, setTab] = useState<SubTab>('fijos');
  const [showFijo, setShowFijo] = useState(false);
  const [showCuota, setShowCuota] = useState(false);
  const [showDeuda, setShowDeuda] = useState(false);

  const [payAction, setPayAction] = useState<PayAction | null>(null);
  const [payMontoRaw, setPayMontoRaw] = useState('');
  const [payMoneda, setPayMoneda] = useState<Moneda>('VES');
  const [payTasa, setPayTasa] = useState<TipoTasa>('BCV');
  const [payMetodo, setPayMetodo] = useState<MetodoPago>('PAGO_MOVIL');
  const [payFecha, setPayFecha] = useState(todayLocalISO());
  const [payError, setPayError] = useState<string | null>(null);
  const [paySaving, setPaySaving] = useState(false);

  const { config, ciclo, tasas, gastosFijos, instanciasFijos, comprasCuotas, cuotas, deudas } =
    data;
  if (!config) return null;

  const fijoMap = new Map(gastosFijos.map((f) => [f.id, f]));
  const compraMap = new Map(comprasCuotas.map((c) => [c.id, c]));
  const today = todayLocalISO();

  function openPay(action: PayAction) {
    setPayAction(action);
    setPayMoneda(action.defaultMoneda);
    setPayMontoRaw(centavosToInputString(action.defaultMonto));
    setPayTasa(config?.tipo_tasa_defecto ?? 'BCV');
    setPayMetodo(action.defaultMetodo);
    setPayFecha(todayLocalISO());
    setPayError(null);
    setPaySaving(false);
  }

  function recalcPayAmount(nextMoneda: Moneda, nextTasa: TipoTasa) {
    if (!payAction) return;
    setPayError(null);
    if (nextMoneda === payAction.defaultMoneda) {
      setPayMontoRaw(centavosToInputString(payAction.defaultMonto));
      return;
    }
    const rate = tasas[nextTasa]?.valor_escala4;
    if (!rate) {
      setPayMontoRaw('');
      setPayError(
        `Define primero la tasa ${nextTasa === 'BCV' ? 'BCV' : 'Personalizada'} para convertir el monto.`,
      );
      return;
    }
    const converted =
      nextMoneda === 'VES'
        ? convertUsdToVesCentavos(payAction.defaultMonto, rate)
        : convertVesToUsdCentavos(payAction.defaultMonto, rate);
    setPayMontoRaw(centavosToInputString(converted));
  }

  function switchPayMoneda(next: Moneda) {
    setPayMoneda(next);
    recalcPayAmount(next, payTasa);
  }

  async function submitPay(e: FormEvent) {
    e.preventDefault();
    if (!payAction || paySaving) return;
    const monto = parseMontoInputEsVE(payMontoRaw);
    if (!monto) {
      setPayError('Ingresa un monto válido mayor a 0.');
      return;
    }
    setPaySaving(true);
    try {
      if (payAction.kind === 'FIJO') {
        await confirmarGastoFijo(database, payAction.inst.id, {
          fecha: payFecha,
          monto_original_centavos: monto,
          moneda_original: payMoneda,
          tipo_tasa: payTasa,
          metodo_pago: payMetodo,
        });
        onNotify('Gasto fijo confirmado y anotado.');
      } else if (payAction.kind === 'CUOTA') {
        await pagarCuota(database, payAction.cuota.id, {
          fecha: payFecha,
          moneda_pagada: payMoneda,
          monto_pagado_centavos: monto,
          tipo_tasa: payTasa,
          metodo_pago: payMetodo,
        });
        onNotify('Cuota pagada y registrada como gasto.');
      } else {
        const res = await registrarAbonoDeuda(database, payAction.deuda.id, {
          fecha: payFecha,
          monto_pagado_centavos: monto,
          moneda_pagada: payMoneda,
          tipo_tasa: payTasa,
          metodo_pago: payMetodo,
        });
        onNotify(
          res.deuda.estado === 'SALDADA'
            ? 'Deuda saldada por completo.'
            : 'Abono registrado en tu libretica.',
        );
      }
      setPayAction(null);
      onDataChanged();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'No se pudo completar el pago.');
    } finally {
      setPaySaving(false);
    }
  }

  function downloadIcs(uid: string, title: string, monto: number, moneda: Moneda, dateISO: string) {
    const ics = buildReminderIcs({
      uid,
      title,
      description: `Recordatorio Mili — Monto estimado: ${formatCentavos(monto, moneda)}`,
      dateISO,
      alarmHoursBefore: 24,
    });
    downloadTextFile(`mili-${uid}.ics`, ics, 'text/calendar;charset=utf-8');
    onNotify('Recordatorio .ics descargado para tu calendario.');
  }

  return (
    <div className="stack-md">
      <div className="segmented" role="group" aria-label="Secciones de pendientes">
        <button
          type="button"
          className="seg-btn"
          aria-pressed={tab === 'fijos'}
          onClick={() => setTab('fijos')}
        >
          Fijos
        </button>
        <button
          type="button"
          className="seg-btn"
          aria-pressed={tab === 'cuotas'}
          onClick={() => setTab('cuotas')}
        >
          Cuotas
        </button>
        <button
          type="button"
          className="seg-btn"
          aria-pressed={tab === 'deudas'}
          onClick={() => setTab('deudas')}
        >
          Deudas
        </button>
      </div>

      {tab === 'fijos' && (
        <section className="stack-md" aria-label="Gastos fijos recurrentes">
          <div className="between">
            <div>
              <h2 className="section-title">Gastos fijos del ciclo</h2>
              {ciclo && <p className="muted">{ciclo.etiqueta}</p>}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowFijo(true)}
            >
              + Nuevo fijo
            </button>
          </div>
          {instanciasFijos.length === 0 ? (
            <div className="card empty-state">
              <p className="muted">
                Agrega luz, internet, condominio o colegio para confirmarlos cada ciclo.
              </p>
            </div>
          ) : (
            <ul className="list">
              {instanciasFijos.map((inst) => {
                const fijo = fijoMap.get(inst.gasto_fijo_id);
                if (!fijo) return null;
                const overdue = inst.estado === 'POR_CONFIRMAR' && inst.fecha_vencimiento < today;
                return (
                  <li key={inst.id} className="list-item">
                    <div className="list-main stack-sm">
                      <div>
                        <p className="list-title">{fijo.concepto}</p>
                        <p className="list-meta">
                          Vence: {formatDateEsVE(inst.fecha_vencimiento)} ·{' '}
                          <span
                            className={`status-pill ${
                              inst.estado === 'PAGADO'
                                ? 'pill-ok'
                                : overdue
                                  ? 'pill-danger'
                                  : 'pill-warning'
                            }`}
                          >
                            {inst.estado === 'PAGADO'
                              ? 'Pagado'
                              : inst.estado === 'OMITIDO'
                                ? 'Omitido'
                                : overdue
                                  ? 'Vencido'
                                  : 'Por confirmar'}
                          </span>
                        </p>
                      </div>
                      <div className="row-wrap">
                        {inst.estado === 'POR_CONFIRMAR' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() =>
                                openPay({
                                  kind: 'FIJO',
                                  inst,
                                  title: `Confirmar: ${fijo.concepto}`,
                                  defaultMonto: fijo.monto_estimado_centavos,
                                  defaultMoneda: fijo.moneda_estimada,
                                  defaultMetodo: fijo.metodo_pago_sugerido,
                                })
                              }
                            >
                              Confirmar y pagar
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={async () => {
                                try {
                                  await omitirInstanciaGastoFijo(database, inst.id);
                                  onDataChanged();
                                  onNotify('Gasto fijo omitido en este ciclo.');
                                } catch (err) {
                                  onNotify(
                                    err instanceof Error ? err.message : 'No se pudo omitir.',
                                    'error',
                                  );
                                }
                              }}
                            >
                              Omitir
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() =>
                                downloadIcs(
                                  `fijo-${inst.id}`,
                                  fijo.concepto,
                                  fijo.monto_estimado_centavos,
                                  fijo.moneda_estimada,
                                  inst.fecha_vencimiento,
                                )
                              }
                            >
                              .ics
                            </button>
                          </>
                        )}
                        {inst.estado === 'OMITIDO' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              try {
                                await reactivarInstanciaGastoFijo(database, inst.id);
                                onDataChanged();
                              } catch (err) {
                                onNotify(
                                  err instanceof Error ? err.message : 'No se pudo reactivar.',
                                  'error',
                                );
                              }
                            }}
                          >
                            Reactivar
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="list-amount">
                      <Amount
                        centavos={fijo.monto_estimado_centavos}
                        moneda={fijo.moneda_estimada}
                        modoDiscreto={config.modo_discreto}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'cuotas' && (
        <section className="stack-md" aria-label="Compras en cuotas">
          <div className="between">
            <h2 className="section-title">Compras en cuotas</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCuota(true)}
            >
              + Nueva compra
            </button>
          </div>
          {comprasCuotas.length === 0 ? (
            <div className="card empty-state">
              <p className="muted">
                Registra compras en cuotas tipo Cashea y Mili agendará cada fecha de pago.
              </p>
            </div>
          ) : (
            comprasCuotas.map((compra) => {
              const planCuotas = cuotas
                .filter((c) => c.compra_cuotas_id === compra.id)
                .sort((a, b) => a.numero - b.numero);
              return (
                <article key={compra.id} className="card stack-sm">
                  <div className="between">
                    <strong>{compra.concepto}</strong>
                    <Amount
                      centavos={compra.monto_total_centavos}
                      moneda={compra.moneda_anclaje}
                      modoDiscreto={config.modo_discreto}
                    />
                  </div>
                  <p className="muted">
                    Compra: {formatDateEsVE(compra.fecha_compra)} · Inicial:{' '}
                    <Amount
                      centavos={compra.monto_inicial_centavos}
                      moneda={compra.moneda_anclaje}
                      modoDiscreto={config.modo_discreto}
                    />
                  </p>
                  <ul className="list">
                    {planCuotas.map((c) => {
                      const overdue = c.estado === 'PENDIENTE' && c.fecha_vencimiento < today;
                      return (
                        <li key={c.id} className="list-item">
                          <div className="list-main">
                            <p className="list-title">
                              Cuota {c.numero}/{compra.cantidad_cuotas}
                            </p>
                            <p className="list-meta">
                              {formatDateEsVE(c.fecha_vencimiento)} ·{' '}
                              <span
                                className={`status-pill ${
                                  c.estado === 'PAGADA'
                                    ? 'pill-ok'
                                    : overdue
                                      ? 'pill-danger'
                                      : 'pill-warning'
                                }`}
                              >
                                {c.estado === 'PAGADA'
                                  ? 'Pagada'
                                  : overdue
                                    ? 'Vencida'
                                    : 'Pendiente'}
                              </span>
                            </p>
                            {c.estado === 'PENDIENTE' && (
                              <div className="row-wrap">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() =>
                                    openPay({
                                      kind: 'CUOTA',
                                      cuota: c,
                                      title: `Pagar cuota ${c.numero} · ${compraMap.get(c.compra_cuotas_id)?.concepto ?? ''}`,
                                      defaultMonto: c.monto_centavos,
                                      defaultMoneda: c.moneda_anclaje,
                                      defaultMetodo: 'PAGO_MOVIL',
                                    })
                                  }
                                >
                                  Marcar pagada
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() =>
                                    downloadIcs(
                                      `cuota-${c.id}`,
                                      `Cuota ${c.numero} - ${compra.concepto}`,
                                      c.monto_centavos,
                                      c.moneda_anclaje,
                                      c.fecha_vencimiento,
                                    )
                                  }
                                >
                                  .ics
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="list-amount">
                            <Amount
                              centavos={c.monto_centavos}
                              moneda={c.moneda_anclaje}
                              modoDiscreto={config.modo_discreto}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })
          )}
        </section>
      )}

      {tab === 'deudas' && (
        <section className="stack-md" aria-label="Deudas y fiado">
          <div className="between">
            <h2 className="section-title">Deudas y fiado</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowDeuda(true)}
            >
              + Nueva deuda
            </button>
          </div>
          {deudas.length === 0 ? (
            <div className="card empty-state">
              <p className="muted">
                Lleva lo que debes en la bodega o préstamos familiares, y lo que te deben.
              </p>
            </div>
          ) : (
            <ul className="list">
              {deudas.map((d) => (
                <li key={d.id} className="list-item">
                  <div className="list-main stack-sm">
                    <div>
                      <p className="list-title">
                        {d.direccion === 'DEBO' ? 'Debo a' : 'Me debe'} {d.contraparte}
                      </p>
                      <p className="list-meta">
                        {d.concepto}
                        {d.fecha_objetivo
                          ? ` · Meta: ${formatDateEsVE(d.fecha_objetivo)}`
                          : ''} ·{' '}
                        <span
                          className={`status-pill ${
                            d.estado === 'SALDADA'
                              ? 'pill-ok'
                              : d.estado === 'PARCIAL'
                                ? 'pill-warning'
                                : 'pill-danger'
                          }`}
                        >
                          {d.estado === 'SALDADA'
                            ? 'Saldada'
                            : d.estado === 'PARCIAL'
                              ? 'Parcial'
                              : 'Pendiente'}
                        </span>
                      </p>
                    </div>
                    <div className="row-wrap">
                      {d.estado !== 'SALDADA' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            openPay({
                              kind: 'DEUDA',
                              deuda: d,
                              title:
                                d.direccion === 'DEBO'
                                  ? `Abonar a ${d.contraparte}`
                                  : `Registrar cobro de ${d.contraparte}`,
                              defaultMonto: d.saldo_pendiente_centavos,
                              defaultMoneda: d.moneda_anclaje,
                              defaultMetodo: 'PAGO_MOVIL',
                            })
                          }
                        >
                          {d.direccion === 'DEBO' ? 'Registrar abono' : 'Registrar cobro'}
                        </button>
                      )}
                      {d.fecha_objetivo && d.estado !== 'SALDADA' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            downloadIcs(
                              `deuda-${d.id}`,
                              `${d.direccion === 'DEBO' ? 'Pagar' : 'Cobrar'}: ${d.contraparte}`,
                              d.saldo_pendiente_centavos,
                              d.moneda_anclaje,
                              d.fecha_objetivo!,
                            )
                          }
                        >
                          .ics
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="list-amount">
                    <strong>
                      <Amount
                        centavos={d.saldo_pendiente_centavos}
                        moneda={d.moneda_anclaje}
                        modoDiscreto={config.modo_discreto}
                      />
                    </strong>
                    <div className="list-meta">
                      de{' '}
                      <Amount
                        centavos={d.monto_original_centavos}
                        moneda={d.moneda_anclaje}
                        modoDiscreto={config.modo_discreto}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <FijoSheet
        open={showFijo}
        database={database}
        categorias={data.categorias}
        onClose={() => setShowFijo(false)}
        onSaved={(m) => {
          onDataChanged();
          onNotify(m);
        }}
      />

      <CuotaSheet
        open={showCuota}
        database={database}
        categorias={data.categorias}
        defaultTipoTasa={config.tipo_tasa_defecto}
        onClose={() => setShowCuota(false)}
        onSaved={(m) => {
          onDataChanged();
          onNotify(m);
        }}
      />

      <DeudaSheet
        open={showDeuda}
        database={database}
        onClose={() => setShowDeuda(false)}
        onSaved={(m) => {
          onDataChanged();
          onNotify(m);
        }}
      />

      <Sheet
        open={payAction !== null}
        title={payAction?.title ?? 'Registrar pago'}
        onClose={() => setPayAction(null)}
        dismissOnBackdrop={false}
      >
        {payAction && (
          <form className="form-stack" onSubmit={submitPay} noValidate>
            <div className="row">
              <div className="field">
                <label htmlFor="pay-monto" className="field-label">
                  Monto real
                </label>
                <input
                  id="pay-monto"
                  className="input input-lg tabular"
                  type="text"
                  inputMode="decimal"
                  value={payMontoRaw}
                  onChange={(e) => setPayMontoRaw(e.target.value)}
                  data-autofocus
                />
              </div>
              <div className="segmented" role="group" aria-label="Moneda de pago">
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={payMoneda === 'VES'}
                  onClick={() => switchPayMoneda('VES')}
                >
                  Bs.
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={payMoneda === 'USD'}
                  onClick={() => switchPayMoneda('USD')}
                >
                  USD
                </button>
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="pay-tasa" className="field-label">
                  Tasa a congelar
                </label>
                <select
                  id="pay-tasa"
                  className="select"
                  value={payTasa}
                  onChange={(e) => {
                    const nextTasa = e.target.value as TipoTasa;
                    setPayTasa(nextTasa);
                    recalcPayAmount(payMoneda, nextTasa);
                  }}
                >
                  <option value="BCV">BCV</option>
                  <option value="PERSONALIZADA">Personalizada</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="pay-fecha" className="field-label">
                  Fecha
                </label>
                <input
                  id="pay-fecha"
                  className="input"
                  type="date"
                  value={payFecha}
                  onChange={(e) => setPayFecha(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="pay-metodo" className="field-label">
                Método de pago
              </label>
              <select
                id="pay-metodo"
                className="select"
                value={payMetodo}
                onChange={(e) => setPayMetodo(e.target.value as MetodoPago)}
              >
                {METODOS_PAGO.map((m) => (
                  <option key={m} value={m}>
                    {METODOS_PAGO_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            {payError && (
              <p className="field-error" role="alert">
                {payError}
              </p>
            )}
            <button type="submit" className="btn btn-primary btn-block" disabled={paySaving}>
              {paySaving ? 'Guardando...' : 'Confirmar'}
            </button>
          </form>
        )}
      </Sheet>
    </div>
  );
}
