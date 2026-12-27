import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('No se encontró el elemento raíz #root');
}

createRoot(rootEl).render(
  <StrictMode>
    <main>
      <h1>Mili — Mi Libretica</h1>
    </main>
  </StrictMode>,
);
