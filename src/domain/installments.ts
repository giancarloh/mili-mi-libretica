import { addDaysISO } from './cycles';

export interface CuotaPlanItem {
  numero: number;
  fecha_vencimiento: string;
  monto_centavos: number;
}

export interface InstallmentPlanInput {
  monto_total_centavos: number;
  monto_inicial_centavos: number;
  cantidad_cuotas: number;
  frecuencia_dias: number;
  fecha_compra: string;
}

export function buildInstallmentSchedule(params: InstallmentPlanInput): CuotaPlanItem[] {
  const {
    monto_total_centavos,
    monto_inicial_centavos,
    cantidad_cuotas,
    frecuencia_dias,
    fecha_compra,
  } = params;

  if (!Number.isInteger(monto_total_centavos) || monto_total_centavos <= 0) {
    throw new Error('El monto total debe ser mayor a 0.');
  }
  if (!Number.isInteger(monto_inicial_centavos) || monto_inicial_centavos < 0) {
    throw new Error('La inicial no puede ser negativa.');
  }
  if (monto_inicial_centavos >= monto_total_centavos) {
    throw new Error('La inicial debe ser menor al total; si ya se pagó todo, anótalo como gasto.');
  }
  if (!Number.isInteger(cantidad_cuotas) || cantidad_cuotas < 1 || cantidad_cuotas > 24) {
    throw new Error('La cantidad de cuotas debe estar entre 1 y 24.');
  }
  if (!Number.isInteger(frecuencia_dias) || frecuencia_dias < 1 || frecuencia_dias > 90) {
    throw new Error('La frecuencia debe estar entre 1 y 90 días.');
  }

  const saldo = monto_total_centavos - monto_inicial_centavos;
  const base = Math.floor(saldo / cantidad_cuotas);
  const remainder = saldo - base * cantidad_cuotas;

  const items: CuotaPlanItem[] = [];
  for (let i = 1; i <= cantidad_cuotas; i += 1) {
    items.push({
      numero: i,
      fecha_vencimiento: addDaysISO(fecha_compra, frecuencia_dias * i),
      monto_centavos: i === cantidad_cuotas ? base + remainder : base,
    });
  }
  return items;
}
