import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { QrPage } from './components/QrPage';
import './styles.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>{/^\/qr\/?$/.test(window.location.pathname) ? <QrPage /> : <App />}</StrictMode>,
);
