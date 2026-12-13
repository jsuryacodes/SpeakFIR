import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { Verify } from './screens/Verify.tsx';
import './index.css';
import { startGlassLight } from './glassLight.ts';

startGlassLight();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.pathname === '/verify' ? <Verify /> : <App />}
  </StrictMode>,
);
