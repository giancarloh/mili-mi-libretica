import { BookIcon, CalendarIcon, HomeIcon, ListIcon, PlusIcon } from './Icons';

export type TabId = 'inicio' | 'movimientos' | 'pendientes' | 'libreta';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenAnotar: () => void;
  pendingCount: number;
}

export function BottomNav({ activeTab, onSelectTab, onOpenAnotar, pendingCount }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <div className="bottom-nav-inner">
        <button
          type="button"
          className="nav-item"
          aria-current={activeTab === 'inicio' ? 'page' : undefined}
          onClick={() => onSelectTab('inicio')}
        >
          <HomeIcon />
          <span>Inicio</span>
        </button>

        <button
          type="button"
          className="nav-item"
          aria-current={activeTab === 'movimientos' ? 'page' : undefined}
          onClick={() => onSelectTab('movimientos')}
        >
          <ListIcon />
          <span>Movimientos</span>
        </button>

        <button
          type="button"
          className="fab-anotar"
          aria-label="Anotar movimiento"
          onClick={onOpenAnotar}
        >
          <PlusIcon />
        </button>

        <button
          type="button"
          className="nav-item"
          aria-current={activeTab === 'pendientes' ? 'page' : undefined}
          onClick={() => onSelectTab('pendientes')}
        >
          <CalendarIcon />
          <span>Pendientes</span>
          {pendingCount > 0 && (
            <span className="nav-badge" aria-label={`${pendingCount} alertas`}>
              {pendingCount > 9 ? '9+' : pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className="nav-item"
          aria-current={activeTab === 'libreta' ? 'page' : undefined}
          onClick={() => onSelectTab('libreta')}
        >
          <BookIcon />
          <span>Libreta</span>
        </button>
      </div>
    </nav>
  );
}
