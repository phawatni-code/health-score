import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { registerSW } from 'virtual:pwa-register';

// Reload into the new version as soon as it is downloaded, and check for one each time the app comes to the front.
const update = registerSW({ immediate: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') update(); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
