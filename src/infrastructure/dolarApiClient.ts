import { validateDolarApiResponse } from '../domain/validation';
import { logEvent } from './logger';

export interface BcvRateQuote {
  valor_escala4: number;
  fuente_fecha: string;
}

export interface RateProvider {
  fetchOficialBcv(): Promise<BcvRateQuote>;
}

const DEFAULT_ENDPOINT =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_DOLAR_API_URL) ||
  'https://ve.dolarapi.com/v1/dolares/oficial';

export class DolarApiClient implements RateProvider {
  private readonly endpoint: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(opts?: { endpoint?: string; timeoutMs?: number; fetchImpl?: typeof fetch }) {
    this.endpoint = opts?.endpoint ?? DEFAULT_ENDPOINT;
    this.timeoutMs = opts?.timeoutMs ?? 6000;
    this.fetchImpl = opts?.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  async fetchOficialBcv(): Promise<BcvRateQuote> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(this.endpoint, {
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        logEvent('WARN', 'bcv_fetch_http_error', { status: response.status });
        throw new Error(`No se pudo consultar la tasa (HTTP ${response.status}).`);
      }
      const raw: unknown = await response.json();
      const validated = validateDolarApiResponse(raw);
      if (!validated.ok) {
        logEvent('WARN', 'bcv_fetch_invalid_payload', { reason: validated.error });
        throw new Error(validated.error);
      }
      logEvent('INFO', 'bcv_fetch_ok', { tasa_escala4: validated.value.valor_escala4 });
      return validated.value;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        logEvent('WARN', 'bcv_fetch_timeout', { timeoutMs: this.timeoutMs });
        throw new Error(
          'Se agotó el tiempo de espera. Revisa tu conexión o escribe la tasa manualmente.',
        );
      }
      if (err instanceof Error) throw err;
      throw new Error('No se pudo actualizar la tasa en este momento.');
    } finally {
      clearTimeout(timer);
    }
  }
}
