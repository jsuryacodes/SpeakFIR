import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { Verify } from './screens/Verify.tsx';
import './index.css';
import { startGlassLight } from './glassLight.ts';
import { bounceBack } from './discreet.ts';
import { TITLE } from './i18n.ts';
import { store } from './store.ts';

// After a quick exit, Back or Forward into this tab's older entries leaves again instead of showing the app.
const navType = () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
const gone = bounceBack(navType());
addEventListener('pageshow', (e) => e.persisted && bounceBack('back_forward'));
if (store.get('speakfir:discreet') === 'on') document.title = TITLE.discreet;

startGlassLight();

// The landing page loads on its own, so the app at / carries none of it.
const About = lazy(() => import('./screens/About.tsx').then((m) => ({ default: m.About })));
const Benchmark = lazy(() => import('./screens/Benchmark.tsx').then((m) => ({ default: m.Benchmark })));
const path = location.pathname.replace(/\/+$/, '') || '/';

if (!gone) createRoot(document.getElementById('root')!).render(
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
