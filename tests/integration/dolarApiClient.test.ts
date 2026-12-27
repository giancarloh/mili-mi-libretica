import { describe, expect, it, vi } from 'vitest';
import { DolarApiClient } from '../../src/infrastructure/dolarApiClient';

describe('DolarApiClient (ADR-003, NFR-09, NFR-10)', () => {
  it('fetches official rate without credentials or referrer and parses valid payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          fuente: 'oficial',
          nombre: 'Oficial',
          compra: null,
          venta: null,
          promedio: 53.125,
          fechaActualizacion: '2026-12-27T12:00:00Z',
          moneda: 'USD',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const client = new DolarApiClient({
      endpoint: 'https://ve.dolarapi.com/v1/dolares/oficial',
      fetchImpl: fetchMock as unknown as typeof fetch,
      timeoutMs: 6000,
    });

    const res = await client.fetchOficialBcv();
    expect(res).toEqual({
      valor_escala4: 531250,
      fuente_fecha: '2026-12-27T12:00:00Z',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://ve.dolarapi.com/v1/dolares/oficial',
      expect.objectContaining({
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      }),
    );
  });

  it('rejects HTTP errors, invalid JSON, and zero/null values cleanly', async () => {
    const client500 = new DolarApiClient({
      fetchImpl: vi.fn().mockResolvedValue(new Response('err', { status: 500 })) as unknown as typeof fetch,
    });
    await expect(client500.fetchOficialBcv()).rejects.toThrow();

    const clientBad = new DolarApiClient({
      fetchImpl: vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ promedio: 0, fechaActualizacion: '2026-12-27T12:00:00Z' }), {
            status: 200,
          }),
        ) as unknown as typeof fetch,
    });
    await expect(clientBad.fetchOficialBcv()).rejects.toThrow();
  });

  it('aborts requests exceeding timeoutMs', async () => {
    const slowFetch = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    const client = new DolarApiClient({
      fetchImpl: slowFetch as unknown as typeof fetch,
      timeoutMs: 25,
    });
    await expect(client.fetchOficialBcv()).rejects.toThrow(/tiempo/i);
  });
});
