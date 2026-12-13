/**
 * Moves the glass sheen a few pixels with the pointer (desktop) or with device tilt (phones that allow it without
 * asking). Decorative only: off with reduced motion. Writes two custom properties on <html>, at most once a frame.
 */
export function startGlassLight() {
  if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement.style;
  let x = 0;
  let y = 0;
  let raf = 0;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const set = (nx: number, ny: number) => {
    nx = clamp(nx);
    ny = clamp(ny);
    if (Math.abs(nx - x) + Math.abs(ny - y) < 0.04) return;
    x = nx;
    y = ny;
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      root.setProperty('--lx', x.toFixed(2));
      root.setProperty('--ly', y.toFixed(2));
    });
  };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches)
    addEventListener('pointermove', (e) => set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
  else
    addEventListener('deviceorientation', (e) => e.gamma != null && e.beta != null && set(e.gamma / 30, (e.beta - 45) / 30), { passive: true });
}
