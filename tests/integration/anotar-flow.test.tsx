import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/App';
import { createDb, type MiliDB } from '../../src/infrastructure/db';

describe('Inicio, Movimientos & Anotar flow (US-01, US-04, US-05, US-16)', () => {
  let db: MiliDB;

  beforeEach(() => {
    db = createDb(`mili-ui-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('shows empty welcome, records a Bs expense via inline rate fallback, updates Inicio and toggles modo discreto', async () => {
    render(
      <App
        database={db}
        rateProvider={{
          fetchOficialBcv: async () => ({
            valor_escala4: 500000,
            fuente_fecha: '2026-12-27T12:00:00Z',
          }),
        }}
      />,
    );

    expect(await screen.findByText(/Bienvenido|Tu libretica est/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Anotar movimiento/i }));
    fireEvent.change(screen.getByLabelText('Monto'), { target: { value: '1.250,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mercado / Alimentos' }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar gasto/i }));

    // Prompts for active rate inline without losing form state!
    expect(await screen.findByText(/Define primero la tasa BCV/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Tasa BCV actual/i), { target: { value: '50,00' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar tasa y continuar/i }));

    await waitFor(() => {
      expect(screen.getByText(/Gasto anotado/i)).toBeInTheDocument();
    });

    // Summary reflects $25.00 spent
    expect((await screen.findAllByText('-$25,00')).length).toBeGreaterThanOrEqual(1);

    // Toggle modo discreto hides numbers
    fireEvent.click(screen.getByRole('button', { name: /Ocultar montos/i }));
    await waitFor(() => {
      expect(screen.queryAllByText('-$25,00')).toHaveLength(0);
    });
    expect(screen.getAllByText('Monto oculto').length).toBeGreaterThan(0);

    // Navigate to Movimientos and verify safe rendering inside movement list
    fireEvent.click(screen.getByRole('button', { name: /Movimientos/i }));
    const list = await screen.findByRole('list', { name: 'Lista de movimientos' });
    expect(list).toHaveTextContent('Mercado / Alimentos');
  });
});
