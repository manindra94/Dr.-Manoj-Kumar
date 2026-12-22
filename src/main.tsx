import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './lib/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initThemeFromStorage } from './lib/theme';
import './index.css';

initThemeFromStorage();

function isIgnorableViteWsError(reason: unknown, filename = ''): boolean {
  if (!reason) return false;
  const message = reason instanceof Error ? reason.message : String(reason);
  const stack = reason instanceof Error && typeof reason.stack === 'string' ? reason.stack : '';
  const isViteClient =
    stack.includes('/@vite/client') ||
    filename.includes('/@vite/client') ||
    message.includes('[vite]');
  const isWsClosed = /websocket closed without opened|failed to connect to websocket/i.test(message);
  return isViteClient && isWsClosed;
}

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    if (isIgnorableViteWsError(event.reason)) {
      event.preventDefault();
      return;
    }
    console.error('[Global] Unhandled promise rejection:', event.reason);
  });
  window.addEventListener('error', (event) => {
    if (isIgnorableViteWsError(event.error || event.message, event.filename)) {
      event.preventDefault();
      return;
    }
    if (event.error) {
      console.error('[Global] Unhandled runtime error:', event.error);
    }
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Application mount container (#root) was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>,
);
