import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { Verify } from './screens/Verify.tsx';
import './index.css';
import { startGlassLight } from './glassLight.ts';

startGlassLight();

// The landing page loads on its own, so the app at / carries none of it.
const About = lazy(() => import('./screens/About.tsx').then((m) => ({ default: m.About })));
const Benchmark = lazy(() => import('./screens/Benchmark.tsx').then((m) => ({ default: m.Benchmark })));
const path = location.pathname.replace(/\/+$/, '') || '/';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {path === '/verify' ? (
      <Verify />
    ) : path === '/benchmark' ? (
      <Suspense>
        <Benchmark />
      </Suspense>
    ) : path === '/about' ? (
      <Suspense>
        <About />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
