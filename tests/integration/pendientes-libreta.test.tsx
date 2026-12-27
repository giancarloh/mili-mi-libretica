import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/App';
import { createDb, type MiliDB } from '../../src/infrastructure/db';
import { saveTasaManual } from '../../src/application/tasas';
import { ensureInitialSeed } from '../../src/infrastructure/seed';

describe('Pendientes & Libreta flows (US-02, US-10..US-13, US-17)', () => {
  let db: MiliDB;

  beforeEach(async () => {
    db = createDb(`mili-pend-${crypto.randomUUID()}`);
    await ensureInitialSeed(db);
    await saveTasaManual(db, 'BCV', 500000);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('creates a Cashea installment plan and rejects invalid JSON backup without wiping data', async () => {
    render(
      <App
        database={db}
        rateProvider={{
          fetchOficialBcv: async () => ({
            valor_escala4: 550000,
            fuente_fecha: '2026-12-27T12:00:00Z',
          }),
        }}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Pendientes/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Cuotas/i }));
    fireEvent.click(screen.getByRole('button', { name: /Nueva compra/i }));
    fireEvent.change(screen.getByLabelText(/Concepto/i), { target: { value: 'Zapatos Cashea' } });
    fireEvent.change(screen.getByLabelText(/Monto total/i), { target: { value: '100,00' } });
    fireEvent.change(screen.getByLabelText(/Inicial pagada/i), { target: { value: '40,00' } });
    fireEvent.click(screen.getByRole('button', { name: /Crear plan/i }));

    expect(await screen.findByText(/Zapatos Cashea/i)).toBeInTheDocument();
    expect((await db.cuotas.toArray()).length).toBe(3);

    // Go to Libreta -> update BCV rate preview & reject corrupted JSON
    fireEvent.click(screen.getByRole('button', { name: /Libreta/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Actualizar tasa' }));
    expect(await screen.findByText(/55,0000/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Aplicar tasa/i }));
    await waitFor(() => {
      expect(screen.getByText(/Tasa BCV actualizada/i)).toBeInTheDocument();
    });

    const fileInput = screen.getByLabelText(/Importar respaldo JSON/i);
    const badFile = new File(['{not json'], 'malo.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByText(/no tiene un formato JSON válido/i)).toBeInTheDocument();
    expect((await db.cuotas.toArray()).length).toBe(3);
  });
});
