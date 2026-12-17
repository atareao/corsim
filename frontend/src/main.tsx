import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import { App } from './App';
import { ThemeProvider } from './components/Theme/ThemeProvider';
import { registerServiceWorker } from './pwa/registerServiceWorker';
import { colors } from './theme/tokens';
import './index.css';

// Fuente única de color: tokens.ts inyecta la variable que consume index.css.
document.documentElement.style.setProperty('--corsim-screen-background', colors.screenBackground);
document.documentElement.style.setProperty('--corsim-desk-background', colors.deskBackground);

// Instancia única de la app: se crea una vez a nivel de módulo.
const queryClient = new QueryClient();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('No se encontró el elemento #root en index.html');
}

void registerServiceWorker()?.catch(() => undefined);

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
