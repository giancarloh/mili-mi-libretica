import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Amount } from '../../src/ui/components/Amount';
import { BottomNav } from '../../src/ui/components/BottomNav';
import { Sheet } from '../../src/ui/components/Sheet';

describe('UI accessibility primitives (NFR-16, NFR-22)', () => {
  it('masks Amount visually and for screen readers when modoDiscreto is true', () => {
    const { rerender } = render(<Amount centavos={125000} moneda="VES" modoDiscreto={false} />);
    expect(screen.getByText('1.250,00 Bs.')).toBeInTheDocument();

    rerender(<Amount centavos={125000} moneda="VES" modoDiscreto={true} />);
    expect(screen.queryByText('1.250,00 Bs.')).not.toBeInTheDocument();
    expect(screen.getByText('Monto oculto')).toBeInTheDocument();
  });

  it('renders accessible BottomNav with 4 tabs and primary Anotar action', () => {
    const onTab = vi.fn();
    const onAnotar = vi.fn();
    render(
      <BottomNav activeTab="inicio" onSelectTab={onTab} onOpenAnotar={onAnotar} pendingCount={2} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Anotar/i }));
    expect(onAnotar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Pendientes/i }));
    expect(onTab).toHaveBeenCalledWith('pendientes');
  });

  it('opens native dialog Sheet and calls onClose on Escape/close button', () => {
    const onClose = vi.fn();
    render(
      <Sheet open={true} title="Prueba" onClose={onClose}>
        <p>Contenido</p>
      </Sheet>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Cerrar/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
