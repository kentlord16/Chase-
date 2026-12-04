import '@fontsource-variable/figtree';
import { Capacitor } from '@capacitor/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadData } from './lib/db';
import { applyTheme } from './lib/settings';
import './styles.css';

applyTheme();
void loadData();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support for the web app (the native apps ship their files in the bundle).
if (import.meta.env.PROD && 'serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
      const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.startsWith(location.origin))];
      reg.active?.postMessage({ type: 'precache', urls });
    }).catch(() => { /* offline support is a bonus */ });
  });
}
