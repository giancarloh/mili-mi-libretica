import { LIMITE_MAX_MONTO_CENTAVOS, LIMITE_MAX_TASA_ESCALA4, type Moneda } from './models';

const RATE_SCALE = 10_000n;

function parseScaledDecimal(raw: string, maxDecimals: number): { value: bigint } | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned || cleaned.startsWith('-')) return null;
  if (!/^[0-9.,]+$/.test(cleaned)) return null;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let intPart = '';
  let fracPart = '';

  if (lastComma !== -1 && lastDot !== -1) {
    const decIdx = Math.max(lastComma, lastDot);
    const decSep = cleaned[decIdx]!;
    const thouSep = decSep === ',' ? '.' : ',';
    const rawInt = cleaned.slice(0, decIdx);
    fracPart = cleaned.slice(decIdx + 1);
    if (!/^\d+$/.test(fracPart)) return null;
    if (rawInt.includes(decSep)) return null;
    const groups = rawInt.split(thouSep);
    if (
      groups.length < 2 ||
      !/^[1-9]\d{0,2}$/.test(groups[0] ?? '') ||
      !groups.slice(1).every((g) => /^\d{3}$/.test(g))
    ) {
      return null;
    }
    intPart = groups.join('');
  } else if (lastComma !== -1 || lastDot !== -1) {
    const sep = lastComma !== -1 ? ',' : '.';
    const parts = cleaned.split(sep);
    if (parts.length > 2) {
      // Multiple identical separators => strict thousands grouping (e.g. 1.234.567)
      if (
        !/^[1-9]\d{0,2}$/.test(parts[0] ?? '') ||
        !parts.slice(1).every((p) => /^\d{3}$/.test(p))
      ) {
        return null;
      }
      intPart = parts.join('');
    } else {
      const left = parts[0] ?? '';
      const right = parts[1] ?? '';
      if (!/^\d+$/.test(left) || !/^\d+$/.test(right)) return null;
      if (sep === '.' && maxDecimals === 2 && right.length === 3 && /^[1-9]\d{0,2}$/.test(left)) {
        // Strict Venezuelan thousands convention for amounts only: "1.250" => 1250
        intPart = left + right;
      } else {
        intPart = left;
        fracPart = right;
      }
    }
  } else {
    if (!/^\d+$/.test(cleaned)) return null;
    intPart = cleaned;
  }

  if (fracPart.length > maxDecimals) return null;
  const paddedFrac = fracPart.padEnd(maxDecimals, '0');
  const combined = `${intPart}${paddedFrac}`;
  if (!/^\d+$/.test(combined)) return null;
  return { value: BigInt(combined) };
}

export function parseMontoCeroOPositivoEsVE(raw: string): number | null {
  const parsed = parseScaledDecimal(raw, 2);
  if (!parsed) return null;
  if (parsed.value < 0n || parsed.value > BigInt(LIMITE_MAX_MONTO_CENTAVOS)) return null;
  return Number(parsed.value);
}

export function parseMontoInputEsVE(raw: string): number | null {
  const cents = parseMontoCeroOPositivoEsVE(raw);
  if (cents === null || cents <= 0) return null;
  return cents;
}

export function parseTasaInputEsVE(raw: string): number | null {
  const parsed = parseScaledDecimal(raw, 4);
  if (!parsed) return null;
  if (parsed.value <= 0n || parsed.value > BigInt(LIMITE_MAX_TASA_ESCALA4)) return null;
  return Number(parsed.value);
}

function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error('Denominador inválido para división monetaria');
  const negative = numerator < 0n;
  const absNum = negative ? -numerator : numerator;
  const q = (absNum + denominator / 2n) / denominator;
  return negative ? -q : q;
}

export function convertUsdToVesCentavos(usdCentavos: number, tasaEscala4: number): number {
  if (!Number.isInteger(tasaEscala4) || tasaEscala4 <= 0) {
    throw new Error('Tasa de cambio inválida');
  }
  const result = divRoundHalfUp(BigInt(usdCentavos) * BigInt(tasaEscala4), RATE_SCALE);
  return Number(result);
}

export function convertVesToUsdCentavos(vesCentavos: number, tasaEscala4: number): number {
  if (!Number.isInteger(tasaEscala4) || tasaEscala4 <= 0) {
    throw new Error('Tasa de cambio inválida');
  }
  const result = divRoundHalfUp(BigInt(vesCentavos) * RATE_SCALE, BigInt(tasaEscala4));
  return Number(result);
}

export function calcularEquivalentes(
  montoCentavos: number,
  moneda: Moneda,
  tasaEscala4: number,
): { monto_ves_centavos: number; monto_usd_centavos: number } {
  if (moneda === 'VES') {
    return {
      monto_ves_centavos: montoCentavos,
      monto_usd_centavos: convertVesToUsdCentavos(montoCentavos, tasaEscala4),
    };
  }
  return {
    monto_ves_centavos: convertUsdToVesCentavos(montoCentavos, tasaEscala4),
    monto_usd_centavos: montoCentavos,
  };
}

function groupThousands(intStr: string): string {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatCentavos(centavos: number, moneda: Moneda): string {
  const negative = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const intPart = Math.floor(abs / 100);
  const fracPart = String(abs % 100).padStart(2, '0');
  const numStr = `${groupThousands(String(intPart))},${fracPart}`;
  const sign = negative ? '-' : '';
  return moneda === 'VES' ? `${sign}${numStr} Bs.` : `${sign}$${numStr}`;
}

export function formatTasa(tasaEscala4: number): string {
  const abs = Math.abs(Math.round(tasaEscala4));
  const intPart = Math.floor(abs / 10_000);
  const fracPart = String(abs % 10_000).padStart(4, '0');
  return `${groupThousands(String(intPart))},${fracPart}`;
}

export function centavosToInputString(centavos: number): string {
  const abs = Math.abs(Math.round(centavos));
  const intPart = Math.floor(abs / 100);
  const fracPart = String(abs % 100).padStart(2, '0');
  return `${intPart},${fracPart}`;
}

export function tasaToInputString(tasaEscala4: number): string {
  const abs = Math.abs(Math.round(tasaEscala4));
  const intPart = Math.floor(abs / 10_000);
  const fracPart = String(abs % 10_000).padStart(4, '0');
  return `${intPart},${fracPart}`;
}

export function calcularVariacionPct(anteriorEscala4: number, nuevaEscala4: number): number {
  if (anteriorEscala4 <= 0) return 0;
  const diff = Math.abs(nuevaEscala4 - anteriorEscala4);
  return (diff / anteriorEscala4) * 100;
}

export function decimalNumberToTasaEscala4(num: number): number | null {
  if (typeof num !== 'number' || !Number.isFinite(num) || num <= 0) return null;
  const scaled = Math.round(num * 10_000);
  if (!Number.isSafeInteger(scaled) || scaled <= 0 || scaled > LIMITE_MAX_TASA_ESCALA4) {
    return null;
  }
  return scaled;
}
