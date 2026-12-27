import { describe, expect, it } from 'vitest';
import {
  calcularEquivalentes,
  calcularVariacionPct,
  centavosToInputString,
  convertUsdToVesCentavos,
  convertVesToUsdCentavos,
  formatCentavos,
  formatTasa,
  parseMontoCeroOPositivoEsVE,
  parseMontoInputEsVE,
  parseTasaInputEsVE,
  tasaToInputString,
} from '../../src/domain/money';

describe('money arithmetic and es-VE parsing (RD-02, RD-09)', () => {
  it('parses Venezuelan and international decimal formats', () => {
    expect(parseMontoInputEsVE('1.234,56')).toBe(123456);
    expect(parseMontoInputEsVE('1,234.56')).toBe(123456);
    expect(parseMontoInputEsVE('45,5')).toBe(4550);
    expect(parseMontoInputEsVE('45.50')).toBe(4550);
    expect(parseMontoInputEsVE('1.250')).toBe(125000);
    expect(parseMontoInputEsVE('25')).toBe(2500);
    expect(parseMontoInputEsVE('  99,99  ')).toBe(9999);
    expect(parseMontoCeroOPositivoEsVE('0')).toBe(0);
    expect(parseMontoCeroOPositivoEsVE('0,00')).toBe(0);
  });

  it('rejects ambiguous 3-decimal comma, malformed grouping, empty, zero, negative and non-finite inputs', () => {
    for (const bad of [
      '',
      '   ',
      '0',
      '0,00',
      '-10',
      'abc',
      'NaN',
      'Infinity',
      '12,3456',
      '1,250',
      '1234,567',
      '1234.567',
      '00.250',
      '1..23,45',
      '1.2,34',
      '.123.456',
    ]) {
      expect(parseMontoInputEsVE(bad)).toBeNull();
    }
    expect(parseMontoCeroOPositivoEsVE('-0,01')).toBeNull();
    expect(parseMontoInputEsVE('99999999999999')).toBeNull();
  });

  it('parses exchange rates with up to 4 decimals and enforces bounds', () => {
    expect(parseTasaInputEsVE('52,45')).toBe(524500);
    expect(parseTasaInputEsVE('60.5')).toBe(605000);
    expect(parseTasaInputEsVE('53,1250')).toBe(531250);
    expect(parseTasaInputEsVE('1.234,5678')).toBe(12345678);
    expect(parseTasaInputEsVE('0')).toBeNull();
    expect(parseTasaInputEsVE('-45')).toBeNull();
    expect(parseTasaInputEsVE('abc')).toBeNull();
    expect(parseTasaInputEsVE('1000000001')).toBeNull();
  });

  it('converts USD <-> VES with exact BigInt half-up rounding', () => {
    expect(convertUsdToVesCentavos(2500, 500000)).toBe(125000);
    expect(convertVesToUsdCentavos(125000, 500000)).toBe(2500);
    // 10.05 USD * 50.0050 = 502.55025 -> 502.55 VES
    expect(convertUsdToVesCentavos(1005, 500050)).toBe(50255);
    // 1.00 USD * 1.0050 = 1.005 -> half-up = 1.01 VES
    expect(convertUsdToVesCentavos(100, 10050)).toBe(101);
    // 1000 VES / 30.0000 = 33.3333... -> 33.33 USD
    expect(convertVesToUsdCentavos(100000, 300000)).toBe(3333);
    // 2000 VES / 30.0000 = 66.6666... -> 66.67 USD
    expect(convertVesToUsdCentavos(200000, 300000)).toBe(6667);
    expect(calcularEquivalentes(125000, 'VES', 500000)).toEqual({
      monto_ves_centavos: 125000,
      monto_usd_centavos: 2500,
    });
    expect(calcularEquivalentes(1000, 'USD', 600000)).toEqual({
      monto_ves_centavos: 60000,
      monto_usd_centavos: 1000,
    });
  });

  it('formats amounts, rates, input strings and variation percentage', () => {
    expect(formatCentavos(123456, 'VES')).toBe('1.234,56 Bs.');
    expect(formatCentavos(123456, 'USD')).toBe('$1.234,56');
    expect(formatCentavos(-2500, 'USD')).toBe('-$25,00');
    expect(formatTasa(524500)).toBe('52,4500');
    expect(centavosToInputString(125050)).toBe('1250,50');
    expect(tasaToInputString(524500)).toBe('52,4500');
    expect(calcularVariacionPct(500000, 600000)).toBeCloseTo(20, 4);
    expect(calcularVariacionPct(500000, 950000)).toBeCloseTo(90, 4);
    expect(calcularVariacionPct(500000, 400000)).toBeCloseTo(20, 4);
  });
});
