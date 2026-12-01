import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { unlockAudioContext } from './services/soundService';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Failed to find root element');
}

// Unlock Web Audio on first user interaction so scheduled alarms can ring reliably
if (typeof window !== 'undefined') {
  const unlockOnce = () => {
    unlockAudioContext();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('/sw.js').catch(() => {
        // Service worker registration may fail in restricted contexts
      });
    });
  }
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
