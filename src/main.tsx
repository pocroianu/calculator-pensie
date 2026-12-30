import '@pocroianu/ui/styles.css';
import { StrictMode } from 'preact/compat';
import { render } from 'preact';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import './index.css';
import './planner.css';
import './workspace.css';
import './i18n/config';
import { registerServiceWorker } from './utils/serviceWorkerRegistration';

render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
  document.getElementById('root')!,
);

// Register service worker for PWA support
registerServiceWorker({
  onSuccess: () => {
    console.log('[App] Content cached for offline use');
  },
  onUpdate: () => {
    console.log('[App] New content available, please refresh');
  },
  onOffline: () => {
    console.log('[App] App is offline');
  },
  onOnline: () => {
    console.log('[App] App is back online');
  },
});
